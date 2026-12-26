import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const app = express();
app.use(express.json({ limit: '1mb' }));

const ALLOWED_PAYMENT_SOURCES = [
  'Bank',
  'Cash',
  'Credit Card',
  'Savings',
  'Loan',
];

function formatMoney(amount, currency) {
  const num = Number(amount || 0);
  if (currency === 'INR') {
    return `₹${num.toLocaleString('en-IN', {
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `AED ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function guessPaymentSource(text) {
  const lower = text.toLowerCase();
  if (/(credit card|credit|card|visa|mastercard|amex|regalia|titanium)/.test(lower)) return 'Credit Card';
  if (/(cash|wallet|notes|coins)/.test(lower)) return 'Cash';
  if (/(from savings|savings account|savings|emergency fund)/.test(lower)) return 'Savings';
  if (/(loan|emi|installment|financing|borrowed)/.test(lower)) return 'Loan';
  return 'Bank';
}

function guessCategory(text) {
  const lower = text.toLowerCase();
  if (/(rent|mortgage|dewa|electricity|water|maintenance|lease|housing|flat|apartment)/.test(lower)) {
    return 'Housing';
  }
  if (/(grocer|supermarket|carrefour|spinneys|lulu|waitrose|blinkit|zepto|bigbasket|dmart|vegetables|fruits|milk|market)/.test(lower)) {
    return 'Groceries';
  }
  if (/(lunch|dinner|breakfast|coffee|cafe|starbucks|costa|chai|restaurant|burger|pizza|biryani|swiggy|zomato|talabat|deliveroo|sweetgreen|al baik|jones|food|snack|bakery|drink|tea|meal)/.test(lower)) {
    return 'Dining';
  }
  if (/(uber|careem|taxi|cab|metro|nol|salik|petrol|fuel|gas|bus|train|flight|parking|rapido|ola|auto|rickshaw|transport|commute|emi|car loan)/.test(lower)) {
    return 'Transport';
  }
  if (/(netflix|spotify|icloud|apple|youtube|prime|gym|cult|gymnation|internet|wifi|fiber|du |etisalat|jio|airtel|subscription|telephone|phone bill)/.test(lower)) {
    return 'Subscriptions';
  }
  return 'Other';
}

function extractMerchant(text) {
  const atMatch = text.match(/\b(?:at|from|to|via)\s+([A-Za-z0-9][A-Za-z0-9 '&.-]{1,36})/i);
  if (atMatch) {
    const cleaned = atMatch[1]
      .replace(/\b(today|yesterday|tonight|this morning|for|with|on credit card|credit card|cash|savings|bank|loan|aed|inr|rs|rupees|dirhams|dhs)\b.*$/i, '')
      .trim();
    if (cleaned.length >= 2 && !/^(savings|bank|cash|loan|credit card)$/i.test(cleaned)) {
      return cleaned
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
        .slice(0, 60);
    }
  }
  const keywordMap = [
    [/carrefour/i, 'Carrefour'],
    [/spinneys/i, 'Spinneys'],
    [/talabat/i, 'Talabat'],
    [/careem/i, 'Careem'],
    [/uber/i, 'Uber'],
    [/swiggy/i, 'Swiggy'],
    [/zomato/i, 'Zomato'],
    [/blinkit/i, 'Blinkit'],
    [/bigbasket/i, 'BigBasket'],
    [/jones/i, 'Jones the Grocer'],
    [/netflix/i, 'Netflix'],
    [/spotify/i, 'Spotify'],
  ];
  for (const [regex, label] of keywordMap) {
    if (regex.test(text)) return label;
  }
  return '';
}

function parseAmount(rawNumber, suffix) {
  const clean = Number(String(rawNumber).replace(/,/g, ''));
  if (!Number.isFinite(clean) || clean <= 0) return null;
  if (suffix && /^k$/i.test(suffix)) return clean * 1000;
  return Math.round(clean * 100) / 100;
}

function localNoraEngine(message, snapshot) {
  const currency = snapshot.currency === 'INR' ? 'INR' : 'AED';
  const todayIso = snapshot.today || new Date().toISOString().slice(0, 10);
  const text = String(message || '').trim();
  const lower = text.toLowerCase();

  const totalIncome = Number(snapshot.monthlyIncome || 0);
  const totalSpent = Number(snapshot.totalSpent || 0);
  const safeToSpend = Number(snapshot.safeToSpend || 0);
  const savingsTarget = Number(snapshot.savingsTarget || 0);
  const totalAssetsValue = Number(snapshot.totalAssetsValue || 0);
  const goldAndSilverValue = Number(snapshot.goldAndSilverValue || 0);
  const totalGoldGrams = Number(snapshot.totalGoldGrams || 0);
  const totalReceivablesOpen = Number(snapshot.totalReceivablesOpen || 0);
  const totalPayablesOpen = Number(snapshot.totalPayablesOpen || 0);
  const totalMonthlyBills = Number(snapshot.totalMonthlyBills || 0);
  const categories = Array.isArray(snapshot.categories) ? snapshot.categories : [];
  const paymentSources = Array.isArray(snapshot.paymentSources) ? snapshot.paymentSources : [];
  const cardSummaries = Array.isArray(snapshot.cardSummaries) ? snapshot.cardSummaries : [];
  const bankSummaries = Array.isArray(snapshot.bankSummaries) ? snapshot.bankSummaries : [];
  const debts = Array.isArray(snapshot.debts) ? snapshot.debts : [];
  const assets = Array.isArray(snapshot.assets) ? snapshot.assets : [];
  const bills = Array.isArray(snapshot.bills) ? snapshot.bills : [];
  const mc = snapshot.multiCurrency || null;

  // 1. Combined AED + INR summary
  if (/(both|combined|aed and inr|inr and aed|multi.?currency|all currencies)/.test(lower) && mc) {
    return {
      reply: `Combined AED + INR totals — Monthly Income: ${formatMoney(mc.aedIncome, 'AED')} + ${formatMoney(mc.inrIncome, 'INR')} (≈ ${formatMoney(mc.combinedIncomeInAed, 'AED')} / ${formatMoney(mc.combinedIncomeInInr, 'INR')}). Total Assets: ${formatMoney(mc.aedAssets, 'AED')} + ${formatMoney(mc.inrAssets, 'INR')} (≈ ${formatMoney(mc.combinedAssetsInAed, 'AED')}). Monthly Spends: ${formatMoney(mc.aedSpent, 'AED')} + ${formatMoney(mc.inrSpent, 'INR')}.`,
      action: null,
    };
  }

  // 2. Credit cards balance & statement due dates
  if (/(credit card|each card|card balance|due date|statement|titanium|regalia|visa)/.test(lower) && /\?$|how much|show|list|due|balance|spend|summary/i.test(lower)) {
    if (cardSummaries.length === 0) {
      return {
        reply: `No ${currency} credit cards are set up yet. Open Banks & Cards to add your credit cards with limits and statement due dates.`,
        action: null,
      };
    }
    const cardLines = cardSummaries
      .map(
        (c) =>
          `${c.name}: spent ${formatMoney(c.monthlySpend, currency)} this month, balance ${formatMoney(c.totalUsed, currency)} / ${formatMoney(c.creditLimit, currency)} (avail ${formatMoney(c.availableCredit, currency)}), due day ${c.dueDay}`
      )
      .join(' · ');
    return {
      reply: `Your ${currency} credit cards: ${cardLines}.`,
      action: null,
    };
  }

  // 2b. Bank accounts balances
  if (/(bank account|bank balance|my banks|enbd|adcb|hdfc|icici|sbi|savings account)/.test(lower) && /\?$|how much|show|list|balance|summary/i.test(lower)) {
    if (bankSummaries.length === 0) {
      return {
        reply: `No ${currency} bank accounts are set up yet. Open Banks & Cards to add your multiple bank accounts.`,
        action: null,
      };
    }
    const bankLines = bankSummaries
      .map(
        (b) =>
          `${b.bankName} (${b.accountType}): balance ${formatMoney(b.currentBalance, currency)}, spent ${formatMoney(b.monthlySpend, currency)}`
      )
      .join(' · ');
    return {
      reply: `Your ${currency} bank accounts: ${bankLines}.`,
      action: null,
    };
  }

  // 3. Payables, receivables, deadlines & upcoming bills
  if (/(payable|receivable|owe|owed|debt|deadline|pending days|overdue|upcoming bill|subscription|telephone|loan emi)/.test(lower)) {
    const openDebts = debts
      .filter((d) => d.status === 'open')
      .slice(0, 3)
      .map((d) => `${d.personName} (${d.kind === 'receivable' ? 'receive' : 'pay'} ${formatMoney(d.amount, currency)}, ${d.deadlineLabel || d.dueDate || 'no deadline'})`)
      .join(' · ');
    const billList = bills
      .slice(0, 3)
      .map((b) => `${b.name} (${formatMoney(b.amount, currency)}, due ${b.nextDueDate})`)
      .join(', ');
    return {
      reply: `In ${currency}, open receivables total ${formatMoney(totalReceivablesOpen, currency)} and open payables total ${formatMoney(totalPayablesOpen, currency)} (net ${formatMoney(totalReceivablesOpen - totalPayablesOpen, currency)}).${openDebts ? ` Deadlines: ${openDebts}.` : ''} Recurring bills average ${formatMoney(totalMonthlyBills, currency)}/mo${billList ? `: ${billList}` : ''}.`,
      action: null,
    };
  }

  // 4. Gold, Silver, Hotel, Land & Profit Share
  if (/(gold|silver|gram|karat|carat|hotel|land|profit|share ratio|asset|investment|portfolio)/.test(lower) && !/^(spent|paid|bought)\b/.test(lower)) {
    const hotelOrBiz = assets.filter((a) => Number(a.monthlyRevenue || 0) > 0 || Number(a.monthlyExpense || 0) > 0);
    const bizSummary = hotelOrBiz
      .map((a) => {
        const net = Number(a.monthlyRevenue || 0) - Number(a.monthlyExpense || 0);
        const share = Math.round(net * (Number(a.shareRatio ?? 100) / 100) * 100) / 100;
        return `${a.name}: rev ${formatMoney(a.monthlyRevenue, a.currency)} - exp ${formatMoney(a.monthlyExpense, a.currency)} = net ${formatMoney(net, a.currency)}, your ${a.shareRatio ?? 100}% share is ${formatMoney(share, a.currency)}/mo`;
      })
      .join(' · ');
    return {
      reply: `Tracked ${currency} assets total ${formatMoney(totalAssetsValue, currency)} (Gold & Silver: ${formatMoney(goldAndSilverValue, currency)}, ${totalGoldGrams}g Gold).${bizSummary ? ` Operating returns: ${bizSummary}.` : ''}${mc ? ` Across AED + INR combined, total investments are ${formatMoney(mc.aedAssets, 'AED')} + ${formatMoney(mc.inrAssets, 'INR')}.` : ''}`,
      action: null,
    };
  }

  // 5. Expense logging intent (merchant optional + card/bank matching!)
  const isQuestion = /\?$/.test(text) || /^(how much|what|which|show|list|spot|analyze|compare|summary|summarize|where|can i|should i|give me|build a)/i.test(lower);
  const logCue = /(spent|paid|bought|ordered|logged|add expense|log |cost me|grabbed|coffee|lunch|dinner|uber|careem|swiggy|zomato|talabat|blinkit|carrefour|spinneys|taxi|metro|petrol|fuel)/i.test(lower);
  const amountMatch = text.match(/(?:(?:aed|inr|rs\.?|₹|dhs|\$)\s*)?(\d[\d,]*(?:\.\d{1,2})?)(k)?(?:\s*(?:aed|inr|rs\.?|dirhams?|rupees?|dhs))?/i);

  if (!isQuestion && logCue && amountMatch) {
    const amount = parseAmount(amountMatch[1], amountMatch[2]);
    if (amount !== null) {
      const category = guessCategory(text);
      const paymentSource = guessPaymentSource(text);
      const merchant = extractMerchant(text);
      let matchedAccount = null;
      if (paymentSource === 'Credit Card' && cardSummaries.length > 0) {
        const card =
          cardSummaries.find((c) => lower.includes(String(c.name || '').toLowerCase().split(' ')[0])) ||
          cardSummaries[0];
        matchedAccount = { id: card.id, name: card.name };
      } else if ((paymentSource === 'Bank' || paymentSource === 'Savings') && bankSummaries.length > 0) {
        const bank =
          bankSummaries.find((b) => lower.includes(String(b.bankName || '').toLowerCase().split(' ')[0])) ||
          bankSummaries[0];
        matchedAccount = { id: bank.id, name: bank.bankName };
      }
      return {
        reply: `Logged ${formatMoney(amount, currency)}${merchant ? ` at ${merchant}` : ''} under ${category} via ${paymentSource}${matchedAccount ? ` (${matchedAccount.name})` : ''}. Updated Safe-to-Spend: ${formatMoney(safeToSpend - amount, currency)}.`,
        action: {
          type: 'add_transaction',
          merchant,
          amount,
          category,
          paymentSource,
          paymentAccountId: matchedAccount ? matchedAccount.id : '',
          paymentAccountName: matchedAccount ? matchedAccount.name : '',
          date: todayIso,
          note: text.slice(0, 180),
        },
      };
    }
  }

  // 6. Affordability check
  const affordMatch = text.match(/(?:can i afford|afford|buy|spend)\b.*?(?:(?:aed|inr|rs\.?|₹|dhs)\s*)?(\d[\d,]*(?:\.\d{1,2})?)(k)?\b/i);
  if (/(can i afford|afford|still hit|blow my budget)/i.test(lower) && affordMatch) {
    const cost = parseAmount(affordMatch[1], affordMatch[2]);
    if (cost !== null) {
      const afterSavings = totalIncome - (totalSpent + cost) - savingsTarget;
      return {
        reply:
          afterSavings >= 0
            ? `Yes — you can afford ${formatMoney(cost, currency)} and stay ${formatMoney(afterSavings, currency)} ahead of your ${formatMoney(savingsTarget, currency)} savings target.`
            : `You have ${formatMoney(safeToSpend, currency)} Safe-to-Spend; ${formatMoney(cost, currency)} would leave your ${formatMoney(savingsTarget, currency)} savings target short by ${formatMoney(Math.abs(afterSavings), currency)}.`,
        action: null,
      };
    }
  }

  // 7. Payment source summary
  if (/(bank|cash|savings|loan|payment mode|paid from)/i.test(lower)) {
    const active = paymentSources.filter((p) => p.spent > 0).map((p) => `${p.source}: ${formatMoney(p.spent, currency)}`);
    if (active.length) {
      return {
        reply: `Your ${currency} spending by mode: ${active.join(' · ')}.`,
        action: null,
      };
    }
  }

  // 8. Default comprehensive snapshot
  const topCat = [...categories].sort((a, b) => b.spent - a.spent)[0];
  return {
    reply: `${currency} summary — Income: ${formatMoney(totalIncome, currency)}, Spent: ${formatMoney(totalSpent, currency)}, Safe-to-Spend: ${formatMoney(safeToSpend, currency)}, Assets: ${formatMoney(totalAssetsValue, currency)}.${topCat ? ` Top category: ${topCat.category} (${formatMoney(topCat.spent, currency)}).` : ''}${mc ? ` Combined AED + INR income: ${formatMoney(mc.aedIncome, 'AED')} + ${formatMoney(mc.inrIncome, 'INR')}.` : ''}`,
    action: null,
  };
}

async function callGeminiAssistant(message, snapshot) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const currency = snapshot.currency === 'INR' ? 'INR (₹)' : 'AED';
  const systemPrompt = `# Role and Objective
You are Nora, the sharp personal finance assistant inside Clear Pocket. You help users log expenses (merchant is optional, category can be custom, paymentSource can link to a specific credit card) and answer grounded questions on multi-currency AED + INR income, expenses, credit card due dates, payables/receivables, recurring bills, Gold/Silver grams & karats, and land/hotel monthly revenue, expense & profit share ratios.

# Style
Brief, clear, max 3 short sentences. Format in ${currency} (and both AED + INR when asked about combined finances). No emojis.

# Strict Rules
1. Never invent balances, totals, card limits, or holdings not present in the JSON snapshot.
2. Always return valid JSON matching { "reply": string, "action": null | { "type": "add_transaction", "merchant": string, "amount": number, "category": string, "paymentSource": "Bank"|"Cash"|"Credit Card"|"Savings"|"Loan", "paymentAccountId": string, "paymentAccountName": string, "date": "YYYY-MM-DD", "note": string } }.`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [
          {
            role: 'user',
            parts: [{ text: `Ledger snapshot JSON:\n${JSON.stringify(snapshot)}\n\nUser message: ${message}` }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  if (!response.ok) throw new Error(`Gemini API HTTP ${response.status}`);
  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;
  const parsed = JSON.parse(rawText);
  if (typeof parsed.reply !== 'string') return null;

  let validatedAction = null;
  if (parsed.action && parsed.action.type === 'add_transaction' && Number(parsed.action.amount) > 0) {
    const paymentSource = ALLOWED_PAYMENT_SOURCES.includes(parsed.action.paymentSource)
      ? parsed.action.paymentSource
      : guessPaymentSource(message);
    const dateVal =
      typeof parsed.action.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.action.date)
        ? parsed.action.date
        : snapshot.today;
    validatedAction = {
      type: 'add_transaction',
      merchant: String(parsed.action.merchant || '').trim().slice(0, 80),
      amount: Math.round(Number(parsed.action.amount) * 100) / 100,
      category: String(parsed.action.category || 'Other').trim().slice(0, 40) || 'Other',
      paymentSource,
      paymentAccountId: String(parsed.action.paymentAccountId || '').trim().slice(0, 128),
      paymentAccountName: String(parsed.action.paymentAccountName || '').trim().slice(0, 80),
      date: dateVal,
      note: String(parsed.action.note || message).slice(0, 200),
    };
  }

  return { reply: parsed.reply.slice(0, 1800), action: validatedAction };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiMode: process.env.GEMINI_API_KEY ? 'gemini' : 'grounded-local' });
});

app.post('/api/assistant', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const idToken = authHeader.slice(7).trim();
      try {
        await admin.auth().verifyIdToken(idToken);
      } catch {
        return res.status(401).json({ error: 'Invalid authentication token.' });
      }
    }

    const { message, snapshot } = req.body || {};
    if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
      return res.status(400).json({ error: 'Please provide a valid message.' });
    }
    if (!snapshot || typeof snapshot !== 'object') {
      return res.status(400).json({ error: 'Missing ledger snapshot.' });
    }

    let result = null;
    if (process.env.GEMINI_API_KEY) {
      try {
        result = await callGeminiAssistant(message.trim(), snapshot);
      } catch (err) {
        console.warn('Falling back to grounded assistant engine:', err instanceof Error ? err.message : String(err));
      }
    }

    if (!result) {
      result = localNoraEngine(message.trim(), snapshot);
    }

    return res.json(result);
  } catch (err) {
    console.error('Assistant endpoint error:', err);
    return res.status(500).json({ error: 'Nora could not process that request right now.' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`Clear Pocket listening at http://localhost:${PORT}`);
});
