const ALLOWED_PAYMENT_SOURCES = [
  'Bank',
  'Cash',
  'Credit Card',
  'Savings',
  'Loan',
];

const CURRENCY_SYMBOLS = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'CA$',
  AUD: 'A$',
  SGD: 'S$',
  PHP: '₱',
};

function normalizeCurrency(raw, fallback = 'AED') {
  const clean = String(raw || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (clean.length === 3) return clean;
  return fallback;
}

function formatMoney(amount, currency) {
  const code = normalizeCurrency(currency, 'AED');
  const num = Number(amount || 0);
  if (code === 'INR') {
    return `₹${num.toLocaleString('en-IN', {
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
  const symbol = CURRENCY_SYMBOLS[code];
  if (symbol) {
    return `${symbol}${num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${code} ${num.toLocaleString('en-US', {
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
  if (/(rent|mortgage|dewa|electricity|water|maintenance|lease|housing|flat|apartment)/.test(lower)) return 'Housing';
  if (/(grocer|supermarket|carrefour|spinneys|lulu|waitrose|blinkit|zepto|bigbasket|dmart|vegetables|fruits|milk|market)/.test(lower)) return 'Groceries';
  if (/(lunch|dinner|breakfast|coffee|cafe|starbucks|costa|chai|restaurant|burger|pizza|biryani|swiggy|zomato|talabat|deliveroo|sweetgreen|al baik|jones|food|snack|bakery|drink|tea|meal)/.test(lower)) return 'Dining';
  if (/(uber|careem|taxi|cab|metro|nol|salik|petrol|fuel|gas|bus|train|flight|parking|rapido|ola|auto|rickshaw|transport|commute|emi|car loan)/.test(lower)) return 'Transport';
  if (/(netflix|spotify|icloud|apple|youtube|prime|gym|cult|gymnation|internet|wifi|fiber|du |etisalat|jio|airtel|subscription|telephone|phone bill)/.test(lower)) return 'Subscriptions';
  return 'Other';
}

function extractMerchant(text) {
  const atMatch = text.match(/\b(?:at|from|to|via)\s+([A-Za-z0-9][A-Za-z0-9 '&.-]{1,36})/i);
  if (atMatch) {
    const cleaned = atMatch[1]
      .replace(/\b(today|yesterday|tonight|this morning|for|with|on credit card|credit card|cash|savings|bank|loan|aed|inr|usd|eur|gbp|sar|qar|rs|rupees|dirhams|dhs|dollars|euros|pounds)\b.*$/i, '')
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

function getDaysRemainingInMonth(todayIso) {
  const parts = String(todayIso || '').split('-').map(Number);
  const now = parts.length === 3 && parts[0] && parts[1] && parts[2]
    ? new Date(parts[0], parts[1] - 1, parts[2])
    : new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.max(1, lastDay - now.getDate() + 1);
}

export function localNoraEngine(message, snapshot) {
  const currency = normalizeCurrency(snapshot.currency, 'AED');
  const todayIso = snapshot.today || new Date().toISOString().slice(0, 10);
  const text = String(message || '').trim();
  const lower = text.toLowerCase();

  const totalIncome = Number(snapshot.monthlyIncome || 0);
  const totalSpent = Number(snapshot.totalSpent || 0);
  const safeToSpend = Number(snapshot.safeToSpend || 0);
  const savingsTarget = Number(snapshot.savingsTarget || 0);
  const totalBankBalances = Number(snapshot.totalBankBalances || 0);
  const totalCardBalances = Number(snapshot.totalCardBalances || 0);
  const totalAssetsValue = Number(snapshot.totalAssetsValue || 0);
  const totalReceivablesOpen = Number(snapshot.totalReceivablesOpen || 0);
  const totalPayablesOpen = Number(snapshot.totalPayablesOpen || 0);
  const totalMonthlyBills = Number(snapshot.totalMonthlyBills || 0);
  const totalNetWorth =
    snapshot.totalNetWorth !== undefined
      ? Number(snapshot.totalNetWorth)
      : totalBankBalances + totalAssetsValue + totalReceivablesOpen - totalCardBalances - totalPayablesOpen;
  const categories = Array.isArray(snapshot.categories) ? snapshot.categories : [];
  const paymentSources = Array.isArray(snapshot.paymentSources) ? snapshot.paymentSources : [];
  const cardSummaries = Array.isArray(snapshot.cardSummaries) ? snapshot.cardSummaries : [];
  const bankSummaries = Array.isArray(snapshot.bankSummaries) ? snapshot.bankSummaries : [];
  const debts = Array.isArray(snapshot.debts) ? snapshot.debts : [];
  const assets = Array.isArray(snapshot.assets) ? snapshot.assets : [];
  const mc = snapshot.multiCurrency || null;

  const sortedCats = [...categories]
    .filter((c) => Number(c.spent || 0) > 0)
    .sort((a, b) => Number(b.spent || 0) - Number(a.spent || 0));
  const overBudgetCats = categories.filter((c) => {
    const lim = Number(c.limit ?? c.budget ?? 0);
    return lim > 0 && Number(c.spent || 0) > lim;
  });

  // 1. Multi-currency combined totals (short)
  if (/(both|combined|aed and inr|inr and aed|multi.?currency|all currencies|currency summary|across currencies)/.test(lower) && mc) {
    return {
      reply: `Combined Net Worth ≈ ${formatMoney(mc.combinedNetWorthInActive ?? totalNetWorth, currency)} · Income ≈ ${formatMoney(mc.combinedIncomeInActive ?? mc.combinedIncomeInAed, currency)} · Assets ≈ ${formatMoney(mc.combinedAssetsInActive ?? mc.combinedAssetsInAed, currency)}.`,
      action: null,
    };
  }

  // 2. Where is all my money / Net Worth (short)
  if (/(where.*all.*money|where.*my money|net worth|total money|how much.*do i have|all my balances|where.*money.*is|full financial picture)/.test(lower)) {
    return {
      reply: `${currency} Net Worth: ${formatMoney(totalNetWorth, currency)} (Banks ${formatMoney(totalBankBalances, currency)} + Assets ${formatMoney(totalAssetsValue, currency)} + Recv ${formatMoney(totalReceivablesOpen, currency)} − Dues ${formatMoney(totalCardBalances + totalPayablesOpen, currency)}).`,
      action: null,
    };
  }

  // 3. How to control spending / Cut leaks (short)
  if (/(control|overspend|cut|leak|reduce spend|spending leak|budget health|how can i save more|give me advice|suggest|improve my finance)/.test(lower)) {
    const daysLeft = getDaysRemainingInMonth(todayIso);
    const dailyCap = Math.max(0, Math.round((safeToSpend / daysLeft) * 100) / 100);
    if (overBudgetCats.length > 0) {
      const top = overBudgetCats[0];
      const lim = Number(top.limit ?? top.budget ?? 0);
      return {
        reply: `${top.category} is over budget by ${formatMoney(Number(top.spent) - lim, currency)}. Cap daily spend at ${formatMoney(dailyCap, currency)}/day for the next ${daysLeft} days.`,
        action: null,
      };
    }
    const top = sortedCats[0];
    return {
      reply: top
        ? `Trim ${top.category} (${formatMoney(top.spent, currency)}) by 20% and stay under ${formatMoney(dailyCap, currency)}/day for ${daysLeft} days.`
        : `Spending is on track. Keep daily spend under ${formatMoney(dailyCap, currency)}/day for ${daysLeft} days.`,
      action: null,
    };
  }

  // 4. Goals & Aims plan (short)
  if (/(goal|aim|target|achieve|savings plan|how.*save|tracker|reach my)/.test(lower)) {
    const surplus = totalIncome - totalSpent;
    const gap = savingsTarget - surplus;
    const daysLeft = getDaysRemainingInMonth(todayIso);
    if (gap <= 0) {
      return {
        reply: `On track! Surplus is ${formatMoney(surplus, currency)} (${formatMoney(Math.abs(gap), currency)} ahead of your ${formatMoney(savingsTarget, currency)} goal).`,
        action: null,
      };
    }
    return {
      reply: `You need ${formatMoney(gap, currency)} more to hit your ${formatMoney(savingsTarget, currency)} goal. Pause optional spends for the remaining ${daysLeft} days.`,
      action: null,
    };
  }

  // 5. 50/30/20 & Emergency Fund (short)
  if (/(50.?30.?20|emergency fund|rainy day|how much.*emergency|financial rule|savings ratio|savings rate)/.test(lower)) {
    const ef3 = Math.round(Math.max(totalSpent, totalMonthlyBills, 1) * 3 * 100) / 100;
    const rate = totalIncome > 0 ? Math.round(((totalIncome - totalSpent) / totalIncome) * 100) : 0;
    return {
      reply: `50/30/20 on ${formatMoney(totalIncome, currency)}: Save ${formatMoney(totalIncome * 0.2, currency)}/mo (current: ${rate}%). 3-month emergency target: ${formatMoney(ef3, currency)} (bank cash: ${formatMoney(totalBankBalances, currency)}).`,
      action: null,
    };
  }

  // 6. Debt vs Invest (short)
  if (/(pay off.*debt|debt vs invest|should i invest|pay card or invest|clear.*card|clear.*loan)/.test(lower)) {
    const dues = totalCardBalances + totalPayablesOpen;
    return {
      reply: dues > 0
        ? `Clear ${formatMoney(dues, currency)} in card/payable dues first to avoid high interest, then invest surplus.`
        : `Zero open card or payable dues — keep 3 months cash liquid and invest your ${formatMoney(Math.max(0, totalIncome - totalSpent), currency)} monthly surplus.`,
      action: null,
    };
  }

  // 7. Credit cards (short)
  if (/(credit card|each card|card balance|due date|statement|titanium|regalia|visa)/.test(lower) && /\?$|how much|show|list|due|balance|spend|summary/i.test(lower)) {
    if (cardSummaries.length === 0) {
      return { reply: `No ${currency} credit cards added yet.`, action: null };
    }
    const line = cardSummaries
      .slice(0, 3)
      .map((c) => `${c.name}: ${formatMoney(c.totalUsed, currency)} due day ${c.dueDay}`)
      .join(' · ');
    return { reply: `${currency} cards: ${line}.`, action: null };
  }

  // 8. Banks (short)
  if (/(bank account|bank balance|my banks|enbd|adcb|hdfc|icici|sbi|savings account)/.test(lower) && /\?$|how much|show|list|balance|summary/i.test(lower)) {
    if (bankSummaries.length === 0) {
      return { reply: `No ${currency} bank accounts added yet.`, action: null };
    }
    const line = bankSummaries
      .slice(0, 3)
      .map((b) => `${b.bankName}: ${formatMoney(b.currentBalance, currency)}`)
      .join(' · ');
    return { reply: `${currency} banks: ${line}.`, action: null };
  }

  // 9. Payables, receivables & bills (short)
  if (/(payable|receivable|owe|owed|debt|deadline|pending days|overdue|upcoming bill|subscription|telephone|loan emi)/.test(lower)) {
    const openCount = debts.filter((d) => d.status === 'open').length;
    return {
      reply: `${currency} open dues: Payables ${formatMoney(totalPayablesOpen, currency)}, Receivables ${formatMoney(totalReceivablesOpen, currency)} (${openCount} open), Bills ${formatMoney(totalMonthlyBills, currency)}/mo.`,
      action: null,
    };
  }

  // 10. Gold & Investments (short)
  if (/(gold|silver|gram|karat|carat|hotel|land|profit|share ratio|asset|investment|portfolio)/.test(lower) && !/^(spent|paid|bought)\b/.test(lower)) {
    const topAsset = assets[0];
    return {
      reply: `${currency} investments total ${formatMoney(totalAssetsValue, currency)}${topAsset ? ` (top: ${topAsset.name}, ${formatMoney(topAsset.value, topAsset.currency)})` : ''}.`,
      action: null,
    };
  }

  // 11. Expense logging intent
  const isQuestion = /\?$/.test(text) || /^(how much|what|which|show|list|spot|analyze|compare|summary|summarize|where|can i|should i|give me|build a|how do i|help me)/i.test(lower);
  const logCue = /(spent|paid|bought|ordered|logged|add expense|log |cost me|grabbed|coffee|lunch|dinner|uber|careem|swiggy|zomato|talabat|blinkit|carrefour|spinneys|taxi|metro|petrol|fuel)/i.test(lower);
  const amountMatch = text.match(/(?:(?:aed|inr|usd|eur|gbp|sar|qar|rs\.?|₹|dhs|\$|€|£)\s*)?(\d[\d,]*(?:\.\d{1,2})?)(k)?(?:\s*(?:aed|inr|usd|eur|gbp|sar|qar|rs\.?|dirhams?|rupees?|dhs|dollars?|euros?|pounds?))?/i);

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
        reply: `Logged ${formatMoney(amount, currency)}${merchant ? ` at ${merchant}` : ''} (${category}, ${matchedAccount ? matchedAccount.name : paymentSource}). Safe-to-Spend: ${formatMoney(safeToSpend - amount, currency)}.`,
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

  // 12. Affordability check (short)
  const affordMatch = text.match(/(?:can i afford|afford|buy|spend)\b.*?(?:(?:aed|inr|usd|eur|gbp|sar|rs\.?|₹|dhs|\$|€|£)\s*)?(\d[\d,]*(?:\.\d{1,2})?)(k)?\b/i);
  if (/(can i afford|afford|still hit|blow my budget)/i.test(lower) && affordMatch) {
    const cost = parseAmount(affordMatch[1], affordMatch[2]);
    if (cost !== null) {
      const afterSavings = totalIncome - (totalSpent + cost) - savingsTarget;
      return {
        reply: afterSavings >= 0
          ? `Yes — ${formatMoney(cost, currency)} leaves you ${formatMoney(afterSavings, currency)} ahead of your savings goal.`
          : `No — ${formatMoney(cost, currency)} puts your savings goal short by ${formatMoney(Math.abs(afterSavings), currency)}.`,
        action: null,
      };
    }
  }

  // 13. Payment source breakdown (short)
  if (/(bank|cash|savings|loan|payment mode|paid from|where.*spend)/i.test(lower)) {
    const active = paymentSources.filter((p) => p.spent > 0).map((p) => `${p.source}: ${formatMoney(p.spent, currency)}`);
    if (active.length) {
      return { reply: `${currency} spend by mode: ${active.join(' · ')}.`, action: null };
    }
  }

  // 14. Short default summary
  const topCat = sortedCats[0];
  return {
    reply: `${currency} — Net Worth: ${formatMoney(totalNetWorth, currency)} · Income: ${formatMoney(totalIncome, currency)} · Spent: ${formatMoney(totalSpent, currency)}${topCat ? ` (top: ${topCat.category})` : ''}.`,
    action: null,
  };
}

export async function runNoraAssistant(message, snapshot) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const currency = normalizeCurrency(snapshot.currency, 'AED');
      const systemPrompt = `# Role
You are Nora, the concise personal finance advisor in Clear Pocket.

# Style (STRICT)
- Reply in 1 to 2 short sentences maximum (under 35 words).
- Direct numbers and one clear takeaway only. No fluff, no bullet walls, no emojis.
- Format amounts cleanly in ${currency}.

# Strict Rules
1. Never invent balances, limits, or totals not present in the JSON snapshot.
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
            generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
          }),
        }
      );
      if (response.ok) {
        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText);
          if (typeof parsed.reply === 'string') {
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
            return { reply: parsed.reply.slice(0, 500), action: validatedAction };
          }
        }
      }
    } catch {
      // Fallback to grounded local engine
    }
  }
  return localNoraEngine(message, snapshot);
}
