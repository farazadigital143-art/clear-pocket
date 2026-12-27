export type Currency = string;
export type CurrencyViewMode = string; // 3-letter currency code or 'ALL'

export interface CurrencyCatalogItem {
  code: string;
  name: string;
  symbol: string;
  ratePerAed: number; // How many units equal 1 AED
  sliderMin: number;
  sliderMax: number;
  sliderStep: number;
}

export const BUILT_IN_CURRENCIES: Record<string, CurrencyCatalogItem> = {
  AED: { code: 'AED', name: 'UAE Dirham', symbol: 'AED', ratePerAed: 1, sliderMin: 500, sliderMax: 15000, sliderStep: 250 },
  INR: { code: 'INR', name: 'Indian Rupee', symbol: '₹', ratePerAed: 23.0, sliderMin: 5000, sliderMax: 150000, sliderStep: 2500 },
  USD: { code: 'USD', name: 'US Dollar', symbol: '$', ratePerAed: 0.2723, sliderMin: 200, sliderMax: 10000, sliderStep: 100 },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', ratePerAed: 0.251, sliderMin: 200, sliderMax: 10000, sliderStep: 100 },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£', ratePerAed: 0.215, sliderMin: 200, sliderMax: 8000, sliderStep: 100 },
  SAR: { code: 'SAR', name: 'Saudi Riyal', symbol: 'SAR', ratePerAed: 1.02, sliderMin: 500, sliderMax: 15000, sliderStep: 250 },
  QAR: { code: 'QAR', name: 'Qatari Riyal', symbol: 'QAR', ratePerAed: 0.99, sliderMin: 500, sliderMax: 15000, sliderStep: 250 },
  KWD: { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KWD', ratePerAed: 0.0835, sliderMin: 50, sliderMax: 2000, sliderStep: 25 },
  OMR: { code: 'OMR', name: 'Omani Rial', symbol: 'OMR', ratePerAed: 0.1048, sliderMin: 50, sliderMax: 2500, sliderStep: 25 },
  BHD: { code: 'BHD', name: 'Bahraini Dinar', symbol: 'BHD', ratePerAed: 0.1026, sliderMin: 50, sliderMax: 2500, sliderStep: 25 },
  CAD: { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', ratePerAed: 0.38, sliderMin: 200, sliderMax: 10000, sliderStep: 100 },
  AUD: { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', ratePerAed: 0.42, sliderMin: 200, sliderMax: 10000, sliderStep: 100 },
  SGD: { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', ratePerAed: 0.365, sliderMin: 200, sliderMax: 10000, sliderStep: 100 },
  PKR: { code: 'PKR', name: 'Pakistani Rupee', symbol: 'Rs', ratePerAed: 76.0, sliderMin: 10000, sliderMax: 300000, sliderStep: 5000 },
  PHP: { code: 'PHP', name: 'Philippine Peso', symbol: '₱', ratePerAed: 15.8, sliderMin: 3000, sliderMax: 100000, sliderStep: 1000 },
};

export const DEFAULT_ENABLED_CURRENCIES: string[] = ['AED', 'INR'];

export function normalizeCurrencyCode(raw: string | undefined | null, fallback = 'AED'): string {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3);
  return cleaned.length === 3 ? cleaned : fallback;
}

export function detectRegionCurrency(): { code: string; regionLabel: string } {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = (typeof navigator !== 'undefined' && navigator.language) || '';
    if (/Asia\/Dubai|Asia\/Muscat/i.test(tz) || /-AE$/i.test(lang)) {
      return { code: 'AED', regionLabel: 'UAE (AED)' };
    }
    if (/Asia\/Kolkata|Asia\/Calcutta/i.test(tz) || /-IN$/i.test(lang)) {
      return { code: 'INR', regionLabel: 'India (INR)' };
    }
    if (/Asia\/Riyadh/i.test(tz) || /-SA$/i.test(lang)) {
      return { code: 'SAR', regionLabel: 'Saudi Arabia (SAR)' };
    }
    if (/Asia\/Qatar/i.test(tz)) return { code: 'QAR', regionLabel: 'Qatar (QAR)' };
    if (/Asia\/Kuwait/i.test(tz)) return { code: 'KWD', regionLabel: 'Kuwait (KWD)' };
    if (/Asia\/Bahrain/i.test(tz)) return { code: 'BHD', regionLabel: 'Bahrain (BHD)' };
    if (/Europe\/London/i.test(tz) || /-GB$/i.test(lang)) {
      return { code: 'GBP', regionLabel: 'United Kingdom (GBP)' };
    }
    if (/^Europe\//i.test(tz)) return { code: 'EUR', regionLabel: 'Europe (EUR)' };
    if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix)/i.test(tz) || /-US$/i.test(lang)) {
      return { code: 'USD', regionLabel: 'United States (USD)' };
    }
    if (/^America\/Toronto|^America\/Vancouver/i.test(tz) || /-CA$/i.test(lang)) {
      return { code: 'CAD', regionLabel: 'Canada (CAD)' };
    }
    if (/^Australia\//i.test(tz)) return { code: 'AUD', regionLabel: 'Australia (AUD)' };
    if (/Asia\/Singapore/i.test(tz)) return { code: 'SGD', regionLabel: 'Singapore (SGD)' };
  } catch {
    // Fallback to AED
  }
  return { code: 'AED', regionLabel: 'Default (AED)' };
}

export function getCurrencyMeta(
  code: string,
  customRates?: Record<string, number>
): CurrencyCatalogItem & { label: string } {
  const norm = normalizeCurrencyCode(code, 'AED');
  const preset = BUILT_IN_CURRENCIES[norm];
  const customRate = customRates && Number(customRates[norm]) > 0 ? Number(customRates[norm]) : undefined;
  if (preset) {
    return {
      ...preset,
      ratePerAed: customRate ?? preset.ratePerAed,
      label: `${preset.code} · ${preset.name}`,
    };
  }
  const rate = customRate ?? 1;
  return {
    code: norm,
    name: norm,
    symbol: norm,
    ratePerAed: rate,
    sliderMin: Math.max(10, Math.round(500 * rate)),
    sliderMax: Math.max(1000, Math.round(15000 * rate)),
    sliderStep: Math.max(5, Math.round(250 * rate)),
    label: `${norm} · Custom Currency`,
  };
}

export const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  'Housing',
  'Groceries',
  'Dining',
  'Transport',
  'Subscriptions',
  'Other',
];

export type PaymentSource = 'Bank' | 'Cash' | 'Credit Card' | 'Savings' | 'Loan';

export const PAYMENT_SOURCES: PaymentSource[] = [
  'Bank',
  'Cash',
  'Credit Card',
  'Savings',
  'Loan',
];

export const DEFAULT_INCOME_CATEGORIES: string[] = [
  'Salary',
  'Investment',
  'Rental',
  'Hotel / Business',
  'Freelance',
  'Other',
];

export const DEFAULT_ASSET_CATEGORIES: string[] = [
  'Gold',
  'Silver',
  'Land',
  'Hotel / Property',
  'Stocks',
  'Fixed Deposit',
  'Other',
];

export const GOLD_KARATS: string[] = ['24K', '22K', '21K', '18K', '999 Silver'];

export const BILL_TYPES: string[] = [
  'Subscription',
  'Telephone',
  'Loan EMI',
  'Utility',
  'Internet',
  'Insurance',
  'Other',
];

export type BillFrequency = 'Monthly' | 'Quarterly' | 'Yearly' | 'Weekly';
export const BILL_FREQUENCIES: BillFrequency[] = ['Monthly', 'Quarterly', 'Yearly', 'Weekly'];

export type FeatureKey =
  | 'incomeSources'
  | 'budgetHealth'
  | 'spendSources'
  | 'assets'
  | 'bills'
  | 'payables'
  | 'savingsSimulator'
  | 'csvImport'
  | 'noraAssistant';

export type VisibleFeaturesMap = Record<FeatureKey, boolean>;

export const DEFAULT_VISIBLE_FEATURES: VisibleFeaturesMap = {
  incomeSources: true,
  budgetHealth: true,
  spendSources: true,
  assets: true,
  bills: true,
  payables: true,
  savingsSimulator: true,
  csvImport: true,
  noraAssistant: true,
};

export const FEATURE_CATALOG: {
  key: FeatureKey;
  label: string;
  description: string;
}[] = [
  {
    key: 'noraAssistant',
    label: 'Nora AI Assistant',
    description: 'Always-visible AI assistant for logging spends & analyzing finances',
  },
  {
    key: 'incomeSources',
    label: 'Multiple Income Sources',
    description: 'Editable salary, rental, investments & custom income categories',
  },
  {
    key: 'spendSources',
    label: 'Payment Modes & Credit Cards',
    description: 'Bank, Cash, Savings, Loans & per-card balances with due dates',
  },
  {
    key: 'bills',
    label: 'Bills & Subscriptions',
    description: 'Periodical telephone, loans, Netflix, internet & recurring bills',
  },
  {
    key: 'payables',
    label: 'Accounts Payable & Receivable',
    description: 'Track money you owe and money owed to you',
  },
  {
    key: 'assets',
    label: 'Asset Investments (Gold, Land, Hotels)',
    description: 'Gold grams/karats top-ups, land buy price & hotel profit share',
  },
  {
    key: 'budgetHealth',
    label: 'Charts & Category Analytics',
    description: 'Monthly expense bars and top category donut breakdown',
  },
  {
    key: 'savingsSimulator',
    label: 'Savings Goal Simulator',
    description: 'Interactive monthly savings target slider',
  },
  {
    key: 'csvImport',
    label: 'Quick CSV Import',
    description: 'Bulk import expense spreadsheets',
  },
];

export type TransactionSource = 'manual' | 'nora' | 'csv' | 'sample' | 'bill';

export interface TransactionRecord {
  id: string;
  ownerId: string;
  merchant: string; // Optional: may be empty string
  amount: number;
  currency: Currency;
  category: string;
  paymentSource: PaymentSource;
  paymentAccountId?: string;
  paymentAccountName?: string;
  date: string;
  note: string;
  source: TransactionSource;
  createdAtMs?: number;
}

export const DEFAULT_ASSET_SUBCATEGORIES: Record<string, string[]> = {
  Gold: ['24K Gold', '22K Gold', '21K Gold', '18K Gold', 'Gold Coin', 'Gold Bar'],
  Silver: ['999 Silver Bar', 'Silver Coin', 'Silver Jewellery'],
  Land: ['Residential Plot', 'Commercial Land', 'Agricultural Land'],
  'Hotel / Property': ['Hotel', 'Apartment', 'Villa', 'Commercial Space', 'Resort'],
  Stocks: ['Index Fund', 'ETF', 'Dividend Stock', 'Growth Stock'],
  'Fixed Deposit': ['Bank FD', 'Recurring Deposit', 'Treasury Bond'],
  Other: ['Private Equity', 'Business Stake', 'Collectible'],
};

export const DEFAULT_INCOME_SUBCATEGORIES: Record<string, string[]> = {
  Salary: ['Primary Salary', 'Bonus', 'Commission', 'Allowance'],
  'Rental Income': ['Apartment Rental', 'Villa Rental', 'Commercial Shop', 'Parking'],
  Investment: ['Hotel Dividend', 'Stock Dividend', 'ETF / Mutual Fund', 'Fixed Deposit Interest'],
  'Business Profit': ['Business A', 'Business B', 'Consulting', 'Partnership Share'],
  Freelance: ['Client Retainer', 'Project Milestone', 'Advisory'],
  Dividends: ['Hotel A Dividend', 'Hotel B Dividend', 'Equity Dividend', 'REIT Payout'],
  Interest: ['Bank Interest', 'Fixed Deposit', 'Bond Coupon'],
  Other: ['Gift', 'Refund', 'Royalty'],
};

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getDaysUntilDueDay(dueDay: number): {
  daysDiff: number;
  label: string;
  urgency: 'today' | 'soon' | 'normal';
} {
  const safeDay = Math.max(1, Math.min(31, Math.round(Number(dueDay) || 1)));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), now.getMonth(), safeDay);
  if (target.getTime() < today.getTime()) {
    target = new Date(now.getFullYear(), now.getMonth() + 1, safeDay);
  }
  const daysDiff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (daysDiff === 0) return { daysDiff: 0, label: 'Due today', urgency: 'today' };
  if (daysDiff <= 7) return { daysDiff, label: `${daysDiff}d left`, urgency: 'soon' };
  return { daysDiff, label: `${daysDiff}d left`, urgency: 'normal' };
}

export interface IncomeSourceRecord {
  id: string;
  ownerId: string;
  name: string;
  incomeType: string;
  subCategory?: string;
  amount: number;
  currency: Currency;
  depositAccountType?: PaymentSource;
  depositAccountId?: string;
  depositAccountName?: string;
  expectedDay?: number;
  reminderEnabled?: boolean;
  lastReceivedMonth?: string;
  createdAtMs?: number;
}

export interface AssetHoldingRecord {
  id: string;
  ownerId: string;
  name: string;
  assetType: string;
  subCategory?: string;
  quantity: string;
  weightGrams?: number;
  karat?: string;
  value: number;
  purchasePrice?: number;
  purchaseDate?: string;
  monthlyRevenue?: number;
  monthlyExpense?: number;
  shareRatio?: number;
  dividendDueDate?: string;
  dividendBooked?: boolean;
  profitBooked?: boolean;
  currency: Currency;
  note: string;
  createdAtMs?: number;
}

export const ADMIN_EMAIL = 'farazadigital143@gmail.com';

export type UserRole = 'admin' | 'user';
export type BankAccountType = string;
export const BANK_ACCOUNT_TYPES: string[] = [
  'Salary',
  'Current',
  'Savings',
  'Debit Card',
  'Credit Card',
  'Business',
  'Fixed Deposit',
  'Wallet',
];

export type SubscriptionPlan = 'free' | 'pro';
export type SubscriptionStatus = 'active' | 'trial' | 'canceled';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  phone?: string;
  preferredCurrency?: Currency;
  authProvider?: 'google' | 'password';
  role: UserRole;
  status: 'active' | 'suspended';
  plan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  proWaitlist?: boolean;
  createdAtMs?: number;
  lastLoginAtMs?: number;
}

export interface CreditCardRecord {
  id: string;
  ownerId: string;
  name: string;
  creditLimit: number;
  openingBalance: number;
  dueDay: number;
  currency: Currency;
  createdAtMs?: number;
}

export interface BankAccountRecord {
  id: string;
  ownerId: string;
  bankName: string;
  accountType: BankAccountType;
  openingBalance: number;
  currency: Currency;
  createdAtMs?: number;
}

export interface BankSummary {
  bank: BankAccountRecord;
  monthlyIncome?: number;
  monthlySpend: number;
  currentBalance: number;
}

export interface RecurringBillRecord {
  id: string;
  ownerId: string;
  name: string;
  billType: string;
  amount: number;
  currency: Currency;
  frequency: BillFrequency;
  nextDueDate: string;
  paymentSource: PaymentSource;
  paymentAccountId?: string;
  paymentAccountName?: string;
  active: boolean;
  createdAtMs?: number;
}

export interface DebtLedgerRecord {
  id: string;
  ownerId: string;
  kind: 'receivable' | 'payable';
  personName: string;
  amount: number;
  currency: Currency;
  dueDate: string;
  status: 'open' | 'settled';
  note: string;
  settledPaymentSource?: PaymentSource;
  settledAccountId?: string;
  settledAccountName?: string;
  createdAtMs?: number;
}

export interface CustomTrackerRecord {
  id: string;
  ownerId: string;
  title: string;
  currentAmount: number;
  targetAmount: number;
  currency: Currency;
  createdAtMs?: number;
}

export type BudgetMap = Record<string, number>;

export interface UserSettings {
  currency: Currency;
  monthlyIncome: number;
  savingsTarget: number;
  fxAedToInr: number;
  budgets: BudgetMap;
  visibleFeatures: VisibleFeaturesMap;
  customExpenseCategories: string[];
  customIncomeCategories: string[];
  customIncomeSubCategories?: string[];
  customAssetCategories: string[];
  customAssetSubCategories?: string[];
  customBankAccountTypes?: string[];
  customBillTypes?: string[];
  customCurrencies?: string[];
  currencyRates?: Record<string, number>;
}

export interface AssistantMessageRecord {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  currency: Currency;
  actionTransactionId?: string;
  actionSummary?: string;
  createdAtMs?: number;
}

export interface CategoryHealth {
  category: string;
  spent: number;
  limit: number;
  remaining: number;
  percentUsed: number;
  status: 'healthy' | 'warning' | 'over';
}

export interface PaymentSourceBreakdown {
  source: PaymentSource;
  spent: number;
  count: number;
  percentOfSpend: number;
}

export interface CardSummary {
  card: CreditCardRecord;
  monthlySpend: number;
  totalUsed: number;
  availableCredit: number;
  utilizationPct: number;
}

export interface CurrencyTotalsEntry {
  code: string;
  income: number;
  spent: number;
  assets: number;
  banks: number;
  cards: number;
  receivables: number;
  payables: number;
  netWorth: number;
}

export interface ControlAlertItem {
  severity: 'high' | 'medium' | 'good';
  title: string;
  detail: string;
}

export interface MultiCurrencyTotals {
  aedIncome: number;
  inrIncome: number;
  aedSpent: number;
  inrSpent: number;
  aedAssets: number;
  inrAssets: number;
  aedAssetMonthlyProfit: number;
  inrAssetMonthlyProfit: number;
  combinedIncomeInAed: number;
  combinedIncomeInInr: number;
  combinedAssetsInAed: number;
  combinedAssetsInInr: number;
  byCurrency: CurrencyTotalsEntry[];
  combinedIncomeInActive: number;
  combinedSpentInActive: number;
  combinedAssetsInActive: number;
  combinedNetWorthInActive: number;
}

export interface LedgerSummary {
  currency: Currency;
  monthlyIncome: number;
  assetProfitShareIncome: number;
  totalSpent: number;
  safeToSpend: number;
  savingsTarget: number;
  projectedSurplus: number;
  savingsGap: number;
  totalBankBalances: number;
  totalCardBalances: number;
  totalNetWorth: number;
  totalAssetsValue: number;
  goldAndSilverValue: number;
  totalGoldGrams: number;
  totalReceivablesOpen: number;
  totalPayablesOpen: number;
  totalMonthlyBills: number;
  categories: CategoryHealth[];
  topDiscretionary: CategoryHealth[];
  paymentSources: PaymentSourceBreakdown[];
  cardSummaries: CardSummary[];
  bankSummaries: BankSummary[];
  controlAlerts: ControlAlertItem[];
  multiCurrency: MultiCurrencyTotals;
}

export const CURRENCY_META: Record<
  string,
  {
    code: Currency;
    label: string;
    symbol: string;
    sliderMin: number;
    sliderMax: number;
    sliderStep: number;
  }
> = {
  AED: {
    code: 'AED',
    label: 'AED · UAE Dirham',
    symbol: 'AED',
    sliderMin: 500,
    sliderMax: 15000,
    sliderStep: 250,
  },
  INR: {
    code: 'INR',
    label: 'INR · Indian Rupee',
    symbol: '₹',
    sliderMin: 5000,
    sliderMax: 150000,
    sliderStep: 2500,
  },
};

export const DEFAULT_SETTINGS_BY_CURRENCY: Record<string, UserSettings> = {
  AED: {
    currency: 'AED',
    monthlyIncome: 18500,
    savingsTarget: 4500,
    fxAedToInr: 23.0,
    budgets: {
      Housing: 6500,
      Groceries: 1800,
      Dining: 1400,
      Transport: 900,
      Subscriptions: 550,
      Other: 850,
    },
    visibleFeatures: { ...DEFAULT_VISIBLE_FEATURES },
    customExpenseCategories: [],
    customIncomeCategories: [],
    customAssetCategories: [],
    customCurrencies: ['AED', 'INR'],
    currencyRates: {},
  },
  INR: {
    currency: 'INR',
    monthlyIncome: 150000,
    savingsTarget: 35000,
    fxAedToInr: 23.0,
    budgets: {
      Housing: 35000,
      Groceries: 15000,
      Dining: 12000,
      Transport: 8000,
      Subscriptions: 4500,
      Other: 10500,
    },
    visibleFeatures: { ...DEFAULT_VISIBLE_FEATURES },
    customExpenseCategories: [],
    customIncomeCategories: [],
    customAssetCategories: [],
    customCurrencies: ['AED', 'INR'],
    currencyRates: {},
  },
};

export function getDefaultSettingsForCurrency(
  code: string,
  customRates?: Record<string, number>
): UserSettings {
  const norm = normalizeCurrencyCode(code, 'AED');
  if (DEFAULT_SETTINGS_BY_CURRENCY[norm]) {
    return {
      ...DEFAULT_SETTINGS_BY_CURRENCY[norm],
      budgets: { ...DEFAULT_SETTINGS_BY_CURRENCY[norm].budgets },
      visibleFeatures: { ...DEFAULT_VISIBLE_FEATURES },
    };
  }
  const meta = getCurrencyMeta(norm, customRates);
  const scale = meta.ratePerAed > 0 ? meta.ratePerAed : 1;
  const roundAmt = (aedVal: number) => Math.max(10, Math.round(aedVal * scale));
  return {
    currency: norm,
    monthlyIncome: roundAmt(18500),
    savingsTarget: roundAmt(4500),
    fxAedToInr: 23.0,
    budgets: {
      Housing: roundAmt(6500),
      Groceries: roundAmt(1800),
      Dining: roundAmt(1400),
      Transport: roundAmt(900),
      Subscriptions: roundAmt(550),
      Other: roundAmt(850),
    },
    visibleFeatures: { ...DEFAULT_VISIBLE_FEATURES },
    customExpenseCategories: [],
    customIncomeCategories: [],
    customAssetCategories: [],
    customCurrencies: Array.from(new Set(['AED', 'INR', norm])),
    currencyRates: customRates ? { ...customRates } : {},
  };
}

export function formatCurrency(amount: number, currency: Currency): string {
  const num = Number.isFinite(amount) ? amount : 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const code = normalizeCurrencyCode(currency, 'AED');
  if (code === 'INR') {
    const formatted = abs.toLocaleString('en-IN', {
      minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    });
    return `${sign}₹${formatted}`;
  }
  const meta = BUILT_IN_CURRENCIES[code];
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (meta && ['$', '€', '£', 'C$', 'A$', 'S$', '₱'].includes(meta.symbol)) {
    return `${sign}${meta.symbol}${formatted}`;
  }
  return `${sign}${code} ${formatted}`;
}

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysOffsetIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function computeAssetMonthlyProfitShare(asset: AssetHoldingRecord): {
  netProfit: number;
  userShareProfit: number;
} {
  const rev = Number(asset.monthlyRevenue || 0);
  const exp = Number(asset.monthlyExpense || 0);
  const ratio = Number(asset.shareRatio ?? 100);
  const netProfit = Math.round((rev - exp) * 100) / 100;
  const userShareProfit = Math.round(netProfit * (ratio / 100) * 100) / 100;
  return { netProfit, userShareProfit };
}

export function getSampleCards(ownerId = 'preview'): CreditCardRecord[] {
  return [
    {
      id: 'sample-card-aed-1',
      ownerId,
      name: 'Emirates NBD Titanium',
      creditLimit: 25000,
      openingBalance: 1200,
      dueDay: 15,
      currency: 'AED',
      createdAtMs: Date.now() - 300000,
    },
    {
      id: 'sample-card-aed-2',
      ownerId,
      name: 'FAB Cashback Visa',
      creditLimit: 15000,
      openingBalance: 450,
      dueDay: 24,
      currency: 'AED',
      createdAtMs: Date.now() - 200000,
    },
    {
      id: 'sample-card-inr-1',
      ownerId,
      name: 'HDFC Regalia Gold',
      creditLimit: 300000,
      openingBalance: 14500,
      dueDay: 18,
      currency: 'INR',
      createdAtMs: Date.now() - 300000,
    },
    {
      id: 'sample-card-inr-2',
      ownerId,
      name: 'ICICI Amazon Pay',
      creditLimit: 150000,
      openingBalance: 4200,
      dueDay: 25,
      currency: 'INR',
      createdAtMs: Date.now() - 200000,
    },
  ];
}

export function getSampleBills(ownerId = 'preview'): RecurringBillRecord[] {
  return [
    {
      id: 'sample-bill-aed-1',
      ownerId,
      name: 'du Home Fiber & Mobile',
      billType: 'Telephone',
      amount: 420,
      currency: 'AED',
      frequency: 'Monthly',
      nextDueDate: daysOffsetIso(5),
      paymentSource: 'Credit Card',
      active: true,
    },
    {
      id: 'sample-bill-aed-2',
      ownerId,
      name: 'Auto Loan EMI',
      billType: 'Loan EMI',
      amount: 1450,
      currency: 'AED',
      frequency: 'Monthly',
      nextDueDate: daysOffsetIso(9),
      paymentSource: 'Bank',
      active: true,
    },
    {
      id: 'sample-bill-aed-3',
      ownerId,
      name: 'Netflix + Spotify',
      billType: 'Subscription',
      amount: 85,
      currency: 'AED',
      frequency: 'Monthly',
      nextDueDate: daysOffsetIso(12),
      paymentSource: 'Credit Card',
      active: true,
    },
    {
      id: 'sample-bill-inr-1',
      ownerId,
      name: 'JioFiber & Postpaid',
      billType: 'Telephone',
      amount: 1499,
      currency: 'INR',
      frequency: 'Monthly',
      nextDueDate: daysOffsetIso(4),
      paymentSource: 'Bank',
      active: true,
    },
    {
      id: 'sample-bill-inr-2',
      ownerId,
      name: 'Car Loan EMI',
      billType: 'Loan EMI',
      amount: 16500,
      currency: 'INR',
      frequency: 'Monthly',
      nextDueDate: daysOffsetIso(8),
      paymentSource: 'Bank',
      active: true,
    },
    {
      id: 'sample-bill-inr-3',
      ownerId,
      name: 'Netflix + YouTube Premium',
      billType: 'Subscription',
      amount: 948,
      currency: 'INR',
      frequency: 'Monthly',
      nextDueDate: daysOffsetIso(14),
      paymentSource: 'Credit Card',
      active: true,
    },
  ];
}

export function getSampleDebts(ownerId = 'preview'): DebtLedgerRecord[] {
  return [
    {
      id: 'sample-debt-aed-1',
      ownerId,
      kind: 'receivable',
      personName: 'Tariq (Shared Trip)',
      amount: 1250,
      currency: 'AED',
      dueDate: daysOffsetIso(10),
      status: 'open',
      note: 'Hotel split from Oman trip',
    },
    {
      id: 'sample-debt-aed-2',
      ownerId,
      kind: 'payable',
      personName: 'Building Maintenance Deposit',
      amount: 800,
      currency: 'AED',
      dueDate: daysOffsetIso(6),
      status: 'open',
      note: 'Annual AC servicing balance',
    },
    {
      id: 'sample-debt-inr-1',
      ownerId,
      kind: 'receivable',
      personName: 'Rohan (Consulting Split)',
      amount: 22000,
      currency: 'INR',
      dueDate: daysOffsetIso(7),
      status: 'open',
      note: 'Shared project invoice balance',
    },
    {
      id: 'sample-debt-inr-2',
      ownerId,
      kind: 'payable',
      personName: 'Interior Contractor',
      amount: 15000,
      currency: 'INR',
      dueDate: daysOffsetIso(12),
      status: 'open',
      note: 'Final paint touch-up balance',
    },
  ];
}

export function getSampleIncomes(ownerId = 'preview'): IncomeSourceRecord[] {
  return [
    {
      id: 'sample-inc-aed-1',
      ownerId,
      name: 'Primary Salary (UAE)',
      incomeType: 'Salary',
      amount: 15000,
      currency: 'AED',
      createdAtMs: Date.now() - 300000,
    },
    {
      id: 'sample-inc-aed-2',
      ownerId,
      name: 'Marina Studio Rental',
      incomeType: 'Rental',
      amount: 2500,
      currency: 'AED',
      createdAtMs: Date.now() - 200000,
    },
    {
      id: 'sample-inc-aed-3',
      ownerId,
      name: 'ETF Dividends',
      incomeType: 'Investment',
      amount: 1000,
      currency: 'AED',
      createdAtMs: Date.now() - 100000,
    },
    {
      id: 'sample-inc-inr-1',
      ownerId,
      name: 'India Consulting Retainer',
      incomeType: 'Freelance',
      amount: 65000,
      currency: 'INR',
      createdAtMs: Date.now() - 300000,
    },
    {
      id: 'sample-inc-inr-2',
      ownerId,
      name: '2BHK Rental (Kochi)',
      incomeType: 'Rental',
      amount: 24000,
      currency: 'INR',
      createdAtMs: Date.now() - 200000,
    },
  ];
}

export function getSampleAssets(ownerId = 'preview'): AssetHoldingRecord[] {
  return [
    {
      id: 'sample-asset-aed-1',
      ownerId,
      name: '24K Gold Bullion',
      assetType: 'Gold',
      quantity: '25g · 24K',
      weightGrams: 25,
      karat: '24K',
      value: 8750,
      purchasePrice: 7400,
      purchaseDate: '2025-04-12',
      currency: 'AED',
      note: 'Dubai Gold Souk 24K bars',
      createdAtMs: Date.now() - 300000,
    },
    {
      id: 'sample-asset-aed-2',
      ownerId,
      name: 'Fine Silver Coins',
      assetType: 'Silver',
      quantity: '300g · 999 Silver',
      weightGrams: 300,
      karat: '999 Silver',
      value: 1180,
      purchasePrice: 980,
      purchaseDate: '2025-08-20',
      currency: 'AED',
      note: '999 silver bullion coins',
      createdAtMs: Date.now() - 200000,
    },
    {
      id: 'sample-asset-inr-1',
      ownerId,
      name: 'Boutique Highway Hotel (40% Share)',
      assetType: 'Hotel / Property',
      quantity: '40% Equity',
      value: 4500000,
      purchasePrice: 3600000,
      purchaseDate: '2023-06-15',
      monthlyRevenue: 420000,
      monthlyExpense: 245000,
      shareRatio: 40,
      currency: 'INR',
      note: 'Land bought 2023 + hotel operations',
      createdAtMs: Date.now() - 250000,
    },
    {
      id: 'sample-asset-inr-2',
      ownerId,
      name: '22K Gold Sovereign Coins',
      assetType: 'Gold',
      quantity: '32g · 22K',
      weightGrams: 32,
      karat: '22K',
      value: 238000,
      purchasePrice: 195000,
      purchaseDate: '2024-11-01',
      currency: 'INR',
      note: 'Family gold reserve',
      createdAtMs: Date.now() - 150000,
    },
  ];
}

export function getSampleTransactions(ownerId = 'preview'): TransactionRecord[] {
  return [
    {
      id: 'sample-aed-1',
      ownerId,
      merchant: 'Marina Studio Rent',
      amount: 6500,
      currency: 'AED',
      category: 'Housing',
      paymentSource: 'Bank',
      date: daysOffsetIso(-14),
      note: 'Monthly rent transfer',
      source: 'sample',
      createdAtMs: Date.now() - 180000,
    },
    {
      id: 'sample-aed-2',
      ownerId,
      merchant: 'Carrefour Market',
      amount: 645.5,
      currency: 'AED',
      category: 'Groceries',
      paymentSource: 'Credit Card',
      paymentAccountId: 'sample-card-aed-1',
      paymentAccountName: 'Emirates NBD Titanium',
      date: daysOffsetIso(-10),
      note: 'Weekly groceries',
      source: 'sample',
      createdAtMs: Date.now() - 130000,
    },
    {
      id: 'sample-aed-3',
      ownerId,
      merchant: 'Jones the Grocer',
      amount: 215,
      currency: 'AED',
      category: 'Dining',
      paymentSource: 'Credit Card',
      paymentAccountId: 'sample-card-aed-2',
      paymentAccountName: 'FAB Cashback Visa',
      date: daysOffsetIso(-5),
      note: 'Client lunch',
      source: 'sample',
      createdAtMs: Date.now() - 90000,
    },
    {
      id: 'sample-aed-4',
      ownerId,
      merchant: '',
      amount: 140,
      currency: 'AED',
      category: 'Transport',
      paymentSource: 'Cash',
      date: daysOffsetIso(-2),
      note: 'Taxi & parking (category only)',
      source: 'sample',
      createdAtMs: Date.now() - 40000,
    },
    {
      id: 'sample-aed-5',
      ownerId,
      merchant: 'du Home Fiber',
      amount: 420,
      currency: 'AED',
      category: 'Subscriptions',
      paymentSource: 'Credit Card',
      paymentAccountId: 'sample-card-aed-1',
      paymentAccountName: 'Emirates NBD Titanium',
      date: daysOffsetIso(-8),
      note: 'Monthly telecom bill',
      source: 'sample',
      createdAtMs: Date.now() - 110000,
    },
    {
      id: 'sample-inr-1',
      ownerId,
      merchant: 'Property Tax & Caretaker',
      amount: 12000,
      currency: 'INR',
      category: 'Housing',
      paymentSource: 'Bank',
      date: daysOffsetIso(-12),
      note: 'India property upkeep',
      source: 'sample',
      createdAtMs: Date.now() - 160000,
    },
    {
      id: 'sample-inr-2',
      ownerId,
      merchant: 'BigBasket Family Order',
      amount: 5400,
      currency: 'INR',
      category: 'Groceries',
      paymentSource: 'Credit Card',
      paymentAccountId: 'sample-card-inr-1',
      paymentAccountName: 'HDFC Regalia Gold',
      date: daysOffsetIso(-6),
      note: 'Monthly groceries',
      source: 'sample',
      createdAtMs: Date.now() - 80000,
    },
    {
      id: 'sample-inr-3',
      ownerId,
      merchant: 'Swiggy Dinner',
      amount: 1850,
      currency: 'INR',
      category: 'Dining',
      paymentSource: 'Credit Card',
      paymentAccountId: 'sample-card-inr-2',
      paymentAccountName: 'ICICI Amazon Pay',
      date: daysOffsetIso(-3),
      note: 'Weekend dinner',
      source: 'sample',
      createdAtMs: Date.now() - 50000,
    },
  ];
}

export const STARTER_PROMPTS_BY_CURRENCY: Record<string, string[]> = {
  AED: [
    'Where is all my money right now across banks, cards & investments?',
    'Where am I overspending and how can I control it?',
    'Build a plan to achieve my monthly savings goal & aims',
    'How does the 50/30/20 rule & emergency fund apply to me?',
    'Spent 65 AED on credit card at Jones the Grocer today',
  ],
  INR: [
    'Where is all my money right now across banks, cards & investments?',
    'Where am I overspending and how can I control it?',
    'Build a plan to achieve my monthly savings goal & aims',
    'How much emergency fund should I keep and check my card due dates?',
    'Spent ₹480 on credit card at Swiggy today',
  ],
};

export function getStarterPromptsForCurrency(code: string): string[] {
  const norm = normalizeCurrencyCode(code, 'AED');
  if (STARTER_PROMPTS_BY_CURRENCY[norm]) return STARTER_PROMPTS_BY_CURRENCY[norm];
  return [
    `Where is all my money right now in ${norm} and across all currencies?`,
    `Where am I overspending in ${norm} and how can I control it?`,
    `Build a step-by-step plan to achieve my ${norm} savings goals`,
    `How much emergency fund should I keep based on my ${norm} spending?`,
    `Spent 50 ${norm} on groceries from bank today`,
  ];
}

export function getDeadlineInfo(dueDate: string): {
  daysDiff: number | null;
  label: string;
  urgency: 'overdue' | 'today' | 'soon' | 'normal' | 'none';
} {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return { daysDiff: null, label: 'No deadline set', urgency: 'none' };
  }
  const today = new Date();
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = dueDate.split('-').map(Number);
  const dueMid = new Date(y, m - 1, d);
  const daysDiff = Math.round((dueMid.getTime() - todayMid.getTime()) / (1000 * 60 * 60 * 24));

  if (daysDiff < 0) {
    const abs = Math.abs(daysDiff);
    return {
      daysDiff,
      label: `Overdue by ${abs} day${abs === 1 ? '' : 's'}`,
      urgency: 'overdue',
    };
  }
  if (daysDiff === 0) {
    return { daysDiff: 0, label: 'Due today', urgency: 'today' };
  }
  if (daysDiff <= 5) {
    return {
      daysDiff,
      label: `${daysDiff} day${daysDiff === 1 ? '' : 's'} left`,
      urgency: 'soon',
    };
  }
  return {
    daysDiff,
    label: `${daysDiff} days left`,
    urgency: 'normal',
  };
}

export function getSampleBanks(ownerId = 'preview'): BankAccountRecord[] {
  return [
    {
      id: 'sample-bank-aed-1',
      ownerId,
      bankName: 'Emirates NBD Salary',
      accountType: 'Salary',
      openingBalance: 42000,
      currency: 'AED',
      createdAtMs: Date.now() - 300000,
    },
    {
      id: 'sample-bank-aed-2',
      ownerId,
      bankName: 'ADCB Everyday Savings',
      accountType: 'Savings',
      openingBalance: 18500,
      currency: 'AED',
      createdAtMs: Date.now() - 200000,
    },
    {
      id: 'sample-bank-inr-1',
      ownerId,
      bankName: 'HDFC Imperia Salary',
      accountType: 'Salary',
      openingBalance: 485000,
      currency: 'INR',
      createdAtMs: Date.now() - 300000,
    },
    {
      id: 'sample-bank-inr-2',
      ownerId,
      bankName: 'ICICI NRE / Savings',
      accountType: 'Savings',
      openingBalance: 240000,
      currency: 'INR',
      createdAtMs: Date.now() - 200000,
    },
  ];
}

export function computeLedgerSummary(
  transactions: TransactionRecord[],
  settings: UserSettings,
  incomes: IncomeSourceRecord[],
  assets: AssetHoldingRecord[],
  cards: CreditCardRecord[],
  bills: RecurringBillRecord[],
  debts: DebtLedgerRecord[],
  banks: BankAccountRecord[] = []
): LedgerSummary {
  const cur = normalizeCurrencyCode(settings.currency, 'AED');
  const fxAedToInr = settings.fxAedToInr > 0 ? settings.fxAedToInr : 23.0;
  const customRates: Record<string, number> = {
    ...(settings.currencyRates || {}),
    AED: 1,
    INR: fxAedToInr,
  };

  const toAed = (amount: number, fromCode: string): number => {
    const rate = getCurrencyMeta(fromCode, customRates).ratePerAed;
    return rate > 0 ? amount / rate : amount;
  };
  const activeRatePerAed = getCurrencyMeta(cur, customRates).ratePerAed || 1;
  const fromAedToActive = (aedVal: number): number => Math.round(aedVal * activeRatePerAed * 100) / 100;

  // Gather every currency present across enabled list + data records
  const allCodes = Array.from(
    new Set<string>([
      'AED',
      'INR',
      cur,
      ...(settings.customCurrencies || []).map((c) => normalizeCurrencyCode(c, 'AED')),
      ...transactions.map((t) => normalizeCurrencyCode(t.currency, 'AED')),
      ...incomes.map((i) => normalizeCurrencyCode(i.currency, 'AED')),
      ...assets.map((a) => normalizeCurrencyCode(a.currency, 'AED')),
      ...banks.map((b) => normalizeCurrencyCode(b.currency, 'AED')),
      ...cards.map((c) => normalizeCurrencyCode(c.currency, 'AED')),
      ...debts.map((d) => normalizeCurrencyCode(d.currency, 'AED')),
    ])
  );

  const byCurrency: CurrencyTotalsEntry[] = allCodes
    .map((code) => {
      const incDirect = incomes
        .filter((i) => normalizeCurrencyCode(i.currency, 'AED') === code)
        .reduce((s, i) => s + Number(i.amount || 0), 0);
      const assetProfit = assets
        .filter((a) => normalizeCurrencyCode(a.currency, 'AED') === code)
        .reduce((s, a) => s + computeAssetMonthlyProfitShare(a).userShareProfit, 0);
      const incTotal = Math.round((incDirect + Math.max(0, assetProfit)) * 100) / 100;

      const cTx = transactions.filter((t) => normalizeCurrencyCode(t.currency, 'AED') === code);
      const spent = Math.round(cTx.reduce((s, t) => s + Number(t.amount || 0), 0) * 100) / 100;

      const assetsVal =
        Math.round(
          assets
            .filter((a) => normalizeCurrencyCode(a.currency, 'AED') === code)
            .reduce((s, a) => s + Number(a.value || 0), 0) * 100
        ) / 100;

      const cIncomes = incomes.filter((i) => normalizeCurrencyCode(i.currency, 'AED') === code);
      const cSettledDebts = debts.filter(
        (d) => normalizeCurrencyCode(d.currency, 'AED') === code && d.status === 'settled'
      );

      const banksVal =
        Math.round(
          banks
            .filter((b) => normalizeCurrencyCode(b.currency, 'AED') === code)
            .reduce((s, b) => {
              const bankSpend = cTx
                .filter(
                  (t) =>
                    (t.paymentSource === 'Bank' || t.paymentSource === 'Savings') &&
                    (t.paymentAccountId === b.id || t.paymentAccountName === b.bankName)
                )
                .reduce((acc, t) => acc + Number(t.amount || 0), 0);
              const bankDeposits = cIncomes
                .filter(
                  (i) => i.depositAccountId === b.id || i.depositAccountName === b.bankName
                )
                .reduce((acc, i) => acc + Number(i.amount || 0), 0);
              const settledRecv = cSettledDebts
                .filter(
                  (d) =>
                    d.kind === 'receivable' &&
                    (d.settledAccountId === b.id || d.settledAccountName === b.bankName)
                )
                .reduce((acc, d) => acc + Number(d.amount || 0), 0);
              const settledPay = cSettledDebts
                .filter(
                  (d) =>
                    d.kind === 'payable' &&
                    (d.settledAccountId === b.id || d.settledAccountName === b.bankName)
                )
                .reduce((acc, d) => acc + Number(d.amount || 0), 0);
              return s + (Number(b.openingBalance || 0) + bankDeposits + settledRecv - bankSpend - settledPay);
            }, 0) * 100
        ) / 100;

      const cardsVal =
        Math.round(
          cards
            .filter((c) => normalizeCurrencyCode(c.currency, 'AED') === code)
            .reduce((s, c) => {
              const cardSpend = cTx
                .filter(
                  (t) =>
                    t.paymentSource === 'Credit Card' &&
                    (t.paymentAccountId === c.id || t.paymentAccountName === c.name)
                )
                .reduce((acc, t) => acc + Number(t.amount || 0), 0);
              return s + (Number(c.openingBalance || 0) + cardSpend);
            }, 0) * 100
        ) / 100;

      const openDebts = debts.filter(
        (d) => normalizeCurrencyCode(d.currency, 'AED') === code && d.status === 'open'
      );
      const recv =
        Math.round(
          openDebts
            .filter((d) => d.kind === 'receivable')
            .reduce((s, d) => s + Number(d.amount || 0), 0) * 100
        ) / 100;
      const pay =
        Math.round(
          openDebts
            .filter((d) => d.kind === 'payable')
            .reduce((s, d) => s + Number(d.amount || 0), 0) * 100
        ) / 100;

      const netWorth = Math.round((banksVal + assetsVal + recv - pay - cardsVal) * 100) / 100;
      return {
        code,
        income: incTotal,
        spent,
        assets: assetsVal,
        banks: banksVal,
        cards: cardsVal,
        receivables: recv,
        payables: pay,
        netWorth,
      };
    })
    .filter(
      (entry) =>
        entry.code === cur ||
        (settings.customCurrencies || []).includes(entry.code) ||
        entry.income > 0 ||
        entry.spent > 0 ||
        entry.assets > 0 ||
        entry.banks !== 0 ||
        entry.cards > 0 ||
        entry.receivables > 0 ||
        entry.payables > 0
    );

  const aedEntry = byCurrency.find((e) => e.code === 'AED');
  const inrEntry = byCurrency.find((e) => e.code === 'INR');
  const aedIncome = aedEntry?.income || 0;
  const inrIncome = inrEntry?.income || 0;
  const aedSpent = aedEntry?.spent || 0;
  const inrSpent = inrEntry?.spent || 0;
  const aedAssets = aedEntry?.assets || 0;
  const inrAssets = inrEntry?.assets || 0;

  const aedAssetMonthlyProfit = assets
    .filter((a) => normalizeCurrencyCode(a.currency, 'AED') === 'AED')
    .reduce((s, a) => s + computeAssetMonthlyProfitShare(a).userShareProfit, 0);
  const inrAssetMonthlyProfit = assets
    .filter((a) => normalizeCurrencyCode(a.currency, 'AED') === 'INR')
    .reduce((s, a) => s + computeAssetMonthlyProfitShare(a).userShareProfit, 0);

  const combinedIncomeInAed =
    Math.round(byCurrency.reduce((s, e) => s + toAed(e.income, e.code), 0) * 100) / 100;
  const combinedSpentInAed =
    Math.round(byCurrency.reduce((s, e) => s + toAed(e.spent, e.code), 0) * 100) / 100;
  const combinedAssetsInAed =
    Math.round(byCurrency.reduce((s, e) => s + toAed(e.assets, e.code), 0) * 100) / 100;
  const combinedNetWorthInAed =
    Math.round(byCurrency.reduce((s, e) => s + toAed(e.netWorth, e.code), 0) * 100) / 100;

  const multiCurrency: MultiCurrencyTotals = {
    aedIncome,
    inrIncome,
    aedSpent,
    inrSpent,
    aedAssets,
    inrAssets,
    aedAssetMonthlyProfit,
    inrAssetMonthlyProfit,
    combinedIncomeInAed,
    combinedIncomeInInr: Math.round(combinedIncomeInAed * fxAedToInr * 100) / 100,
    combinedAssetsInAed,
    combinedAssetsInInr: Math.round(combinedAssetsInAed * fxAedToInr * 100) / 100,
    byCurrency,
    combinedIncomeInActive: fromAedToActive(combinedIncomeInAed),
    combinedSpentInActive: fromAedToActive(combinedSpentInAed),
    combinedAssetsInActive: fromAedToActive(combinedAssetsInAed),
    combinedNetWorthInActive: fromAedToActive(combinedNetWorthInAed),
  };

  // Active-currency scoped calculations
  const scopedTx = transactions.filter((t) => normalizeCurrencyCode(t.currency, 'AED') === cur);
  const scopedIncomes = incomes.filter((i) => normalizeCurrencyCode(i.currency, 'AED') === cur);
  const scopedAssets = assets.filter((a) => normalizeCurrencyCode(a.currency, 'AED') === cur);
  const scopedCards = cards.filter((c) => normalizeCurrencyCode(c.currency, 'AED') === cur);
  const scopedBanks = banks.filter((b) => normalizeCurrencyCode(b.currency, 'AED') === cur);
  const scopedBills = bills.filter((b) => normalizeCurrencyCode(b.currency, 'AED') === cur && b.active);
  const scopedDebts = debts.filter((d) => normalizeCurrencyCode(d.currency, 'AED') === cur && d.status === 'open');

  const assetProfitShareIncome = scopedAssets.reduce(
    (s, a) => s + computeAssetMonthlyProfitShare(a).userShareProfit,
    0
  );
  const incomeFromSources = scopedIncomes.reduce((sum, i) => sum + Number(i.amount || 0), 0);
  const monthlyIncome =
    scopedIncomes.length > 0 || assetProfitShareIncome > 0
      ? Math.round((incomeFromSources + Math.max(0, assetProfitShareIncome)) * 100) / 100
      : settings.monthlyIncome;

  const totalSpent = scopedTx.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const safeToSpend = monthlyIncome - totalSpent;
  const projectedSurplus = safeToSpend;
  const savingsGap = Math.max(0, settings.savingsTarget - projectedSurplus);

  const totalAssetsValue = scopedAssets.reduce((sum, a) => sum + Number(a.value || 0), 0);
  const goldAndSilverValue = scopedAssets
    .filter((a) => /^(gold|silver)$/i.test(a.assetType))
    .reduce((sum, a) => sum + Number(a.value || 0), 0);
  const totalGoldGrams = scopedAssets
    .filter((a) => /^gold$/i.test(a.assetType))
    .reduce((sum, a) => sum + Number(a.weightGrams || 0), 0);

  const totalReceivablesOpen = scopedDebts
    .filter((d) => d.kind === 'receivable')
    .reduce((s, d) => s + Number(d.amount || 0), 0);
  const totalPayablesOpen = scopedDebts
    .filter((d) => d.kind === 'payable')
    .reduce((s, d) => s + Number(d.amount || 0), 0);

  const totalMonthlyBills = scopedBills.reduce((s, b) => {
    const amt = Number(b.amount || 0);
    if (b.frequency === 'Yearly') return s + amt / 12;
    if (b.frequency === 'Quarterly') return s + amt / 3;
    if (b.frequency === 'Weekly') return s + amt * 4.33;
    return s + amt;
  }, 0);

  const activeExpenseCats =
    settings.customExpenseCategories && settings.customExpenseCategories.length > 0
      ? settings.customExpenseCategories
      : DEFAULT_EXPENSE_CATEGORIES;

  const categorySet = new Set<string>([
    ...activeExpenseCats,
    ...scopedTx.map((t) => t.category),
  ]);

  const categories: CategoryHealth[] = Array.from(categorySet).map((category) => {
    const spent = scopedTx
      .filter((t) => t.category === category)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const limit = Number(settings.budgets[category] || 0);
    const remaining = limit - spent;
    const percentUsed = limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0;
    const status: CategoryHealth['status'] =
      limit > 0
        ? percentUsed >= 95
          ? 'over'
          : percentUsed >= 75
          ? 'warning'
          : 'healthy'
        : 'healthy';

    return {
      category,
      spent: Math.round(spent * 100) / 100,
      limit,
      remaining: Math.round(remaining * 100) / 100,
      percentUsed,
      status,
    };
  });

  const paymentSources: PaymentSourceBreakdown[] = PAYMENT_SOURCES.map((source) => {
    const items = scopedTx.filter((t) => (t.paymentSource || 'Bank') === source);
    const spent = items.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    return {
      source,
      spent: Math.round(spent * 100) / 100,
      count: items.length,
      percentOfSpend: totalSpent > 0 ? (spent / totalSpent) * 100 : 0,
    };
  });

  const cardSummaries: CardSummary[] = scopedCards.map((card) => {
    const monthlySpend = scopedTx
      .filter(
        (t) =>
          t.paymentSource === 'Credit Card' &&
          (t.paymentAccountId === card.id || t.paymentAccountName === card.name)
      )
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const totalUsed = Math.round((Number(card.openingBalance || 0) + monthlySpend) * 100) / 100;
    const availableCredit = Math.max(0, Math.round((card.creditLimit - totalUsed) * 100) / 100);
    const utilizationPct = card.creditLimit > 0 ? Math.min(100, (totalUsed / card.creditLimit) * 100) : 0;
    return {
      card,
      monthlySpend: Math.round(monthlySpend * 100) / 100,
      totalUsed,
      availableCredit,
      utilizationPct,
    };
  });

  const scopedSettledDebts = debts.filter(
    (d) => normalizeCurrencyCode(d.currency, 'AED') === cur && d.status === 'settled'
  );

  const bankSummaries: BankSummary[] = scopedBanks.map((bank) => {
    const monthlySpend = scopedTx
      .filter(
        (t) =>
          (t.paymentSource === 'Bank' || t.paymentSource === 'Savings') &&
          (t.paymentAccountId === bank.id || t.paymentAccountName === bank.bankName)
      )
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const monthlyBankIncome = scopedIncomes
      .filter((i) => i.depositAccountId === bank.id || i.depositAccountName === bank.bankName)
      .reduce((s, i) => s + Number(i.amount || 0), 0);
    const settledRecv = scopedSettledDebts
      .filter(
        (d) =>
          d.kind === 'receivable' &&
          (d.settledAccountId === bank.id || d.settledAccountName === bank.bankName)
      )
      .reduce((s, d) => s + Number(d.amount || 0), 0);
    const settledPay = scopedSettledDebts
      .filter(
        (d) =>
          d.kind === 'payable' &&
          (d.settledAccountId === bank.id || d.settledAccountName === bank.bankName)
      )
      .reduce((s, d) => s + Number(d.amount || 0), 0);
    const currentBalance =
      Math.round(
        (Number(bank.openingBalance || 0) +
          monthlyBankIncome +
          settledRecv -
          monthlySpend -
          settledPay) *
          100
      ) / 100;
    return {
      bank,
      monthlyIncome: Math.round(monthlyBankIncome * 100) / 100,
      monthlySpend: Math.round(monthlySpend * 100) / 100,
      currentBalance,
    };
  });

  const totalBankBalances =
    Math.round(bankSummaries.reduce((s, b) => s + b.currentBalance, 0) * 100) / 100;
  const totalCardBalances =
    Math.round(cardSummaries.reduce((s, c) => s + c.totalUsed, 0) * 100) / 100;
  const totalNetWorth =
    Math.round(
      (totalBankBalances +
        totalAssetsValue +
        totalReceivablesOpen -
        totalPayablesOpen -
        totalCardBalances) *
        100
    ) / 100;

  // Smart Spend-Control Alerts ("How to Control")
  const controlAlerts: ControlAlertItem[] = [];
  const overCats = categories.filter((c) => c.status === 'over' && c.limit > 0);
  if (overCats.length > 0) {
    controlAlerts.push({
      severity: 'high',
      title: `${overCats[0].category} over budget`,
      detail: `Spent ${formatCurrency(overCats[0].spent, cur)} vs ${formatCurrency(overCats[0].limit, cur)} limit.`,
    });
  }
  const highCard = cardSummaries.find((c) => c.utilizationPct >= 65);
  if (highCard) {
    controlAlerts.push({
      severity: 'high',
      title: `High card usage on ${highCard.card.name}`,
      detail: `${Math.round(highCard.utilizationPct)}% used · due day ${highCard.card.dueDay}. Keep below 30%.`,
    });
  }
  const overdueDebts = scopedDebts.filter((d) => getDeadlineInfo(d.dueDate).urgency === 'overdue');
  if (overdueDebts.length > 0) {
    controlAlerts.push({
      severity: 'high',
      title: `${overdueDebts.length} overdue ${overdueDebts[0].kind === 'payable' ? 'payment' : 'collection'}`,
      detail: `${overdueDebts[0].personName} (${formatCurrency(overdueDebts[0].amount, cur)})`,
    });
  }
  if (savingsGap > 0) {
    controlAlerts.push({
      severity: 'medium',
      title: `Trim ${formatCurrency(savingsGap, cur)} to hit goal`,
      detail: `Pause discretionary Dining/Other spends to protect your ${formatCurrency(settings.savingsTarget, cur)} aim.`,
    });
  }
  if (controlAlerts.length === 0) {
    const spendPct = monthlyIncome > 0 ? Math.round((totalSpent / monthlyIncome) * 100) : 0;
    controlAlerts.push({
      severity: 'good',
      title: 'Spending is under control',
      detail: `Using ${spendPct}% of monthly income with ${formatCurrency(Math.max(0, projectedSurplus), cur)} surplus toward goals.`,
    });
  }

  const topDiscretionary = categories
    .filter((c) => c.category !== 'Housing' && c.spent > 0)
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 2);

  return {
    currency: cur,
    monthlyIncome,
    assetProfitShareIncome: Math.round(assetProfitShareIncome * 100) / 100,
    totalSpent: Math.round(totalSpent * 100) / 100,
    safeToSpend: Math.round(safeToSpend * 100) / 100,
    savingsTarget: settings.savingsTarget,
    projectedSurplus: Math.round(projectedSurplus * 100) / 100,
    savingsGap: Math.round(savingsGap * 100) / 100,
    totalBankBalances,
    totalCardBalances,
    totalNetWorth,
    totalAssetsValue: Math.round(totalAssetsValue * 100) / 100,
    goldAndSilverValue: Math.round(goldAndSilverValue * 100) / 100,
    totalGoldGrams: Math.round(totalGoldGrams * 100) / 100,
    totalReceivablesOpen: Math.round(totalReceivablesOpen * 100) / 100,
    totalPayablesOpen: Math.round(totalPayablesOpen * 100) / 100,
    totalMonthlyBills: Math.round(totalMonthlyBills * 100) / 100,
    categories,
    topDiscretionary,
    paymentSources,
    cardSummaries,
    bankSummaries,
    controlAlerts,
    multiCurrency,
  };
}
