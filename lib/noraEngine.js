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
  const goldAndSilverValue = Number(snapshot.goldAndSilverValue || 0);
  const totalGoldGrams = Number(snapshot.totalGoldGrams || 0);
  const totalReceivablesOpen = Number(snapshot.totalReceivablesOpen || 0);
  const totalPayablesOpen = Number(snapshot.totalPayablesOpen || 0);
  const totalMonthlyBills = Number(snapshot.totalMonthlyBills || 0);
  const totalNetWorth =
    snapshot.totalNetWorth !== undefined
      ? Number(snapshot.totalNetWorth)
      : totalBankBalances + totalAssetsValue + totalReceivablesOpen - totalCardBalances - totalPayablesOpen;
  const controlAlerts = Array.isArray(snapshot.controlAlerts) ? snapshot.controlAlerts : [];
  const trackers = Array.isArray(snapshot.trackers) ? snapshot.trackers : [];
  const categories = Array.isArray(snapshot.categories) ? snapshot.categories : [];
  const paymentSources = Array.isArray(snapshot.paymentSources) ? snapshot.paymentSources : [];
  const cardSummaries = Array.isArray(snapshot.cardSummaries) ? snapshot.cardSummaries : [];
  const bankSummaries = Array.isArray(snapshot.bankSummaries) ? snapshot.bankSummaries : [];
  const debts = Array.isArray(snapshot.debts) ? snapshot.debts : [];
  const assets = Array.isArray(snapshot.assets) ? snapshot.assets : [];
  const bills = Array.isArray(snapshot.bills) ? snapshot.bills : [];
  const mc = snapshot.multiCurrency || null;

  const sortedCats = [...categories].filter((c) => Number(c.spent || 0) > 0).sort((a, b) => Number(b.spent || 0) - Number(a.spent || 0));
  const overBudgetCats = categories.filter((c) => Number(c.budget || 0) > 0 && Number(c.spent || 0) > Number(c.budget || 0));

  // 1. Multi-currency combined totals across ALL enabled/active currencies
  if (/(both|combined|aed and inr|inr and aed|multi.?currency|all currencies|currency summary|across currencies)/.test(lower) && mc) {
    const byCurrency = mc.byCurrency && typeof mc.byCurrency === 'object' ? mc.byCurrency : null;
    if (byCurrency && Object.keys(byCurrency).length > 0) {
      const parts = Object.entries(byCurrency)
        .filter(([, row]) => row.income > 0 || row.spent > 0 || row.assets > 0 || row.bankBalances > 0 || row.cardBalances > 0)
        .map(([code, row]) => `${code}: Net Worth ${formatMoney(row.netWorth, code)} (Income ${formatMoney(row.income, code)}, Spent ${formatMoney(row.spent, code)}, Assets ${formatMoney(row.assets, code)})`);
      return {
        reply: `Across all your currencies — Combined Net Worth ≈ ${formatMoney(mc.combinedNetWorthInActive ?? totalNetWorth, currency)}, Combined Income ≈ ${formatMoney(mc.combinedIncomeInActive ?? mc.combinedIncomeInAed, currency)}, Combined Investments ≈ ${formatMoney(mc.combinedAssetsInActive ?? mc.combinedAssetsInAed, currency)}.${parts.length ? ` Breakdown: ${parts.join(' · ')}.` : ''}`,
        action: null,
      };
    }
    return {
      reply: `Combined multi-currency totals — Monthly Income: ${formatMoney(mc.aedIncome, 'AED')} + ${formatMoney(mc.inrIncome, 'INR')} (≈ ${formatMoney(mc.combinedIncomeInAed, 'AED')} / ${formatMoney(mc.combinedIncomeInInr, 'INR')}). Total Assets: ${formatMoney(mc.aedAssets, 'AED')} + ${formatMoney(mc.inrAssets, 'INR')}. Monthly Spends: ${formatMoney(mc.aedSpent, 'AED')} + ${formatMoney(mc.inrSpent, 'INR')}.`,
      action: null,
    };
  }

  // 2. "Where is all my money?" / Net Worth breakdown
  if (/(where.*all.*money|where.*my money|net worth|total money|how much.*do i have|all my balances|where.*money.*is|full financial picture)/.test(lower)) {
    const combinedNote =
      mc && mc.combinedNetWorthInActive !== undefined
        ? ` Across all currencies combined, your estimated Net Worth is ≈ ${formatMoney(mc.combinedNetWorthInActive, currency)}.`
        : '';
    return {
      reply: `Here is where your ${currency} money is right now: Bank Accounts ${formatMoney(totalBankBalances, currency)} + Investments & Gold ${formatMoney(totalAssetsValue, currency)} + Money Owed to You ${formatMoney(totalReceivablesOpen, currency)} − Credit Card Dues ${formatMoney(totalCardBalances, currency)} − Payables ${formatMoney(totalPayablesOpen, currency)} = Net Worth of ${formatMoney(totalNetWorth, currency)}.${combinedNote}`,
      action: null,
    };
  }

  // 3. "How to control spending / Cut leaks / Budget health / Financial advice"
  if (/(control|overspend|cut|leak|reduce spend|spending leak|budget health|how can i save more|give me advice|suggest|improve my finance)/.test(lower)) {
    const steps = [];
    if (overBudgetCats.length > 0) {
      const topOver = overBudgetCats[0];
      const excess = Number(topOver.spent) - Number(topOver.budget);
      steps.push(`1) Cap ${topOver.category}: you exceeded its budget by ${formatMoney(excess, currency)} (${formatMoney(topOver.spent, currency)} vs ${formatMoney(topOver.budget, currency)})`);
    } else if (sortedCats.length > 0) {
      const top = sortedCats[0];
      const trim20 = Math.round(Number(top.spent) * 0.2 * 100) / 100;
      steps.push(`1) Trim your #1 category (${top.category}: ${formatMoney(top.spent, currency)}) by 20% to free up ${formatMoney(trim20, currency)}/mo`);
    }
    const highCards = cardSummaries.filter((c) => Number(c.creditLimit) > 0 && (Number(c.totalUsed) / Number(c.creditLimit)) >= 0.7);
    if (highCards.length > 0) {
      steps.push(`2) Lower ${highCards[0].name} utilization (balance ${formatMoney(highCards[0].totalUsed, currency)} / ${formatMoney(highCards[0].creditLimit, currency)}, due day ${highCards[0].dueDay}) to avoid high interest`);
    } else if (totalMonthlyBills > 0) {
      steps.push(`2) Audit your ${formatMoney(totalMonthlyBills, currency)}/mo recurring bills & subscriptions and pause unused ones`);
    } else {
      steps.push(`2) Route discretionary spends through a single tracked account so leaks stay visible`);
    }
    const daysLeft = getDaysRemainingInMonth(todayIso);
    const dailyLimit = Math.max(0, Math.round((safeToSpend / daysLeft) * 100) / 100);
    steps.push(
      safeToSpend >= 0
        ? `3) Stick to a daily safe cap of ${formatMoney(dailyLimit, currency)}/day for the remaining ${daysLeft} days to protect your ${formatMoney(savingsTarget, currency)} savings goal`
        : `3) Freeze non-essential purchases for the remaining ${daysLeft} days — you are ${formatMoney(Math.abs(safeToSpend), currency)} past your savings target`
    );
    const alertNote = controlAlerts.length > 0 ? ` Active alert: ${controlAlerts[0]}.` : '';
    return {
      reply: `Your ${currency} 3-step spending control plan: ${steps.join('. ')}.${alertNote}`,
      action: null,
    };
  }

  // 4. "Goals & Aims Plan" / How to achieve savings target
  if (/(goal|aim|target|achieve|savings plan|how.*save|tracker|reach my)/.test(lower)) {
    const projectedSavings = totalIncome - totalSpent;
    const gap = savingsTarget - projectedSavings;
    const daysLeft = getDaysRemainingInMonth(todayIso);
    const dailyAllowance = Math.max(0, Math.round((safeToSpend / daysLeft) * 100) / 100);
    const trackerNote =
      trackers.length > 0
        ? ` Custom aims: ${trackers.slice(0, 3).map((t) => `${t.title} (${formatMoney(t.currentAmount, currency)} / ${formatMoney(t.targetAmount, currency)})`).join(', ')}.`
        : '';
    if (gap <= 0) {
      return {
        reply: `You are on track to hit your ${formatMoney(savingsTarget, currency)} monthly savings goal — projected surplus is ${formatMoney(projectedSavings, currency)} (${formatMoney(Math.abs(gap), currency)} ahead). You can safely spend up to ${formatMoney(dailyAllowance, currency)}/day over the next ${daysLeft} days and move surplus into your emergency fund or investments.${trackerNote}`,
        action: null,
      };
    }
    const topCat = sortedCats[0];
    return {
      reply: `To hit your ${formatMoney(savingsTarget, currency)} savings goal, you need to close a ${formatMoney(gap, currency)} gap (current surplus: ${formatMoney(projectedSavings, currency)}).${topCat ? ` Start by trimming ${topCat.category} (${formatMoney(topCat.spent, currency)})` : ''} and pause optional purchases for the remaining ${daysLeft} days.${trackerNote}`,
      action: null,
    };
  }

  // 5. 50/30/20 rule & Emergency Fund advisor
  if (/(50.?30.?20|emergency fund|rainy day|how much.*emergency|financial rule|savings ratio|savings rate)/.test(lower)) {
    const needs50 = Math.round(totalIncome * 0.5 * 100) / 100;
    const wants30 = Math.round(totalIncome * 0.3 * 100) / 100;
    const save20 = Math.round(totalIncome * 0.2 * 100) / 100;
    const actualSavePct = totalIncome > 0 ? Math.round(((totalIncome - totalSpent) / totalIncome) * 100) : 0;
    const monthlyBaseline = Math.max(totalSpent, totalMonthlyBills, 1);
    const ef3 = Math.round(monthlyBaseline * 3 * 100) / 100;
    const ef6 = Math.round(monthlyBaseline * 6 * 100) / 100;
    const efStatus =
      totalBankBalances >= ef3
        ? `Your liquid bank cash (${formatMoney(totalBankBalances, currency)}) already covers 3+ months.`
        : `Your bank cash is ${formatMoney(totalBankBalances, currency)}, so aim to build ${formatMoney(ef3 - totalBankBalances, currency)} more to reach a 3-month cushion.`;
    return {
      reply: `On ${formatMoney(totalIncome, currency)} monthly income, the 50/30/20 rule targets ${formatMoney(needs50, currency)} Needs, ${formatMoney(wants30, currency)} Wants, and ${formatMoney(save20, currency)} Savings (your current savings rate is ${actualSavePct}%). For an emergency fund (3–6 months of expenses), aim for ${formatMoney(ef3, currency)}–${formatMoney(ef6, currency)}. ${efStatus}`,
      action: null,
    };
  }

  // 6. Debt / Credit Card payoff vs Investing advice
  if (/(pay off.*debt|debt vs invest|should i invest|pay card or invest|clear.*card|clear.*loan)/.test(lower)) {
    const totalDebt = totalCardBalances + totalPayablesOpen;
    if (totalDebt <= 0) {
      return {
        reply: `You have zero open ${currency} credit card balances or payables right now! With ${formatMoney(totalBankBalances, currency)} in banks and ${formatMoney(Math.max(0, totalIncome - totalSpent), currency)} monthly surplus, you can steadily allocate into Gold, index funds, or income-generating assets while keeping 3–6 months of expenses liquid.`,
        action: null,
      };
    }
    return {
      reply: `Prioritize clearing your ${formatMoney(totalCardBalances, currency)} in credit card dues${totalPayablesOpen > 0 ? ` and ${formatMoney(totalPayablesOpen, currency)} in open payables` : ''} before adding new risky investments — card interest typically costs 24%–42% APR, which beats almost any safe investment return. Keep a starter cash buffer in your bank (${formatMoney(totalBankBalances, currency)}), pay full statement balances before each due date, then invest your surplus.`,
      action: null,
    };
  }

  // 7. Credit cards balance & statement due dates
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
    return { reply: `Your ${currency} credit cards: ${cardLines}.`, action: null };
  }

  // 8. Bank accounts balances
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
    return { reply: `Your ${currency} bank accounts: ${bankLines}.`, action: null };
  }

  // 9. Payables, receivables, deadlines & upcoming bills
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

  // 10. Gold, Silver, Hotel, Land & Profit Share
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
      reply: `Tracked ${currency} assets total ${formatMoney(totalAssetsValue, currency)} (Gold & Silver: ${formatMoney(goldAndSilverValue, currency)}, ${totalGoldGrams}g Gold).${bizSummary ? ` Operating returns: ${bizSummary}.` : ''}`,
      action: null,
    };
  }

  // 11. Expense logging intent (merchant optional + card/bank matching)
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

  // 12. Affordability check
  const affordMatch = text.match(/(?:can i afford|afford|buy|spend)\b.*?(?:(?:aed|inr|usd|eur|gbp|sar|rs\.?|₹|dhs|\$|€|£)\s*)?(\d[\d,]*(?:\.\d{1,2})?)(k)?\b/i);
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

  // 13. Payment source breakdown
  if (/(bank|cash|savings|loan|payment mode|paid from|where.*spend)/i.test(lower)) {
    const active = paymentSources.filter((p) => p.spent > 0).map((p) => `${p.source}: ${formatMoney(p.spent, currency)}`);
    const topCat = sortedCats[0];
    if (active.length) {
      return {
        reply: `Your ${currency} spending totals ${formatMoney(totalSpent, currency)} across ${active.join(' · ')}.${topCat ? ` Biggest category: ${topCat.category} (${formatMoney(topCat.spent, currency)}).` : ''}`,
        action: null,
      };
    }
  }

  // 14. Default comprehensive Personal CFO summary
  const topCat = sortedCats[0];
  return {
    reply: `${currency} Financial Clarity — Net Worth: ${formatMoney(totalNetWorth, currency)} (Banks ${formatMoney(totalBankBalances, currency)} + Assets ${formatMoney(totalAssetsValue, currency)} − Card Dues ${formatMoney(totalCardBalances, currency)}). This month: Income ${formatMoney(totalIncome, currency)}, Spent ${formatMoney(totalSpent, currency)}, Safe-to-Spend ${formatMoney(safeToSpend, currency)}.${topCat ? ` Top category: ${topCat.category} (${formatMoney(topCat.spent, currency)}).` : ''} Ask me "How can I control spending?", "50/30/20 & emergency fund?", or "Build a goal plan" for tailored advice.`,
    action: null,
  };
}

export async function runNoraAssistant(message, snapshot) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const currency = normalizeCurrency(snapshot.currency, 'AED');
      const systemPrompt = `# Role and Objective
You are Nora, the sharp Personal Financial Advisor (CFO) inside Clear Pocket. You help users answer EVERY financial question grounded strictly in their real ledger:
1. Where all their money is (bank accounts, investments, Gold/Silver, receivables minus credit card balances and payables = Net Worth across all currencies).
2. Where they spend (top categories, payment modes, credit card due dates, recurring bills).
3. How to control spending (over-budget alerts, concrete 3-step cutback plans, daily safe spending caps, high card utilization warnings).
4. How to achieve aims & goals (monthly savings plan, custom goal trackers, 50/30/20 rule, 3-6 month emergency fund, debt payoff vs investing).
5. Logging expenses naturally (merchant is optional, category can be custom, paymentSource can link to a specific Bank Account or Credit Card).

# Style
Clear, actionable, encouraging, max 4 short sentences. Format money cleanly in ${currency} (and other currencies when relevant). No emojis.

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
            return { reply: parsed.reply.slice(0, 1800), action: validatedAction };
          }
        }
      }
    } catch {
      // Fallback to grounded local engine
    }
  }
  return localNoraEngine(message, snapshot);
}
