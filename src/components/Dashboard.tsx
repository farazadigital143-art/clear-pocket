import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Coins,
  CreditCard,
  EyeOff,
  FilterX,
  Globe2,
  PiggyBank,
  Plus,
  Receipt,
  ShieldCheck,
  Sparkles,
  Tag,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  formatCurrency,
  getCurrencyMeta,
  type AssetHoldingRecord,
  type AssistantMessageRecord,
  type BankAccountType,
  type BillFrequency,
  type Currency,
  type CustomTrackerRecord,
  type DebtLedgerRecord,
  type FeatureKey,
  type IncomeSourceRecord,
  type LedgerSummary,
  type PaymentSource,
  type RecurringBillRecord,
  type TransactionRecord,
  type UserProfileRecord,
  type UserSettings,
} from '../lib/ledger';
import { buildSampleCsv } from '../lib/csv';
import { AssistantPanel } from './AssistantPanel';
import { InvestmentSection } from './InvestmentSection';
import { SubscriptionPanel } from './SubscriptionPanel';
import {
  AdminPanel,
  BankAccountsPanel,
  BillsPanel,
  CreditCardsPanel,
  IncomeSourcesPanel,
  PayablesReceivablesPanel,
} from './FinanceModules';

export type NavView =
  | 'dashboard'
  | 'expenses'
  | 'income'
  | 'investments'
  | 'modes'
  | 'bills'
  | 'payables'
  | 'goals'
  | 'subscription'
  | 'admin'
  | 'nora';

interface DashboardProps {
  activeView: NavView;
  showAllCurrencies: boolean;
  enabledCurrencies: string[];
  onOpenAddCurrency: () => void;
  searchQuery: string;
  settings: UserSettings;
  summary: LedgerSummary;
  transactions: TransactionRecord[];
  incomes: IncomeSourceRecord[];
  assets: AssetHoldingRecord[];
  bills: RecurringBillRecord[];
  debts: DebtLedgerRecord[];
  trackers: CustomTrackerRecord[];
  messages: AssistantMessageRecord[];
  isSendingNora: boolean;
  existingTransactionIds: Set<string>;
  incomeCategories: string[];
  assetCategories: string[];
  selectedCategory: string | null;
  selectedPaymentSource: PaymentSource | null;
  currentProfile: UserProfileRecord | null;
  currentUserEmail: string | null;
  isAdmin: boolean;
  viewRoleMode: 'admin' | 'user';
  onChangeViewRoleMode: (mode: 'admin' | 'user') => void;
  allUsers: UserProfileRecord[];
  onOpenAuth: (tab: 'signin' | 'signup' | 'forgot') => void;
  onSignOut: () => Promise<void>;
  onUpdateProfileDetails: (updates: {
    displayName: string;
    phone: string;
    preferredCurrency: Currency;
    proWaitlist: boolean;
  }) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  onToggleUserStatus: (profile: UserProfileRecord) => Promise<void>;
  onSelectCategory: (cat: string | null) => void;
  onSelectPaymentSource: (src: PaymentSource | null) => void;
  onNavigateView: (view: NavView) => void;
  onOpenAddModal: () => void;
  onDeleteTransaction: (txId: string) => Promise<void>;
  onAddIncomeCategory: (name: string) => Promise<void>;
  onAddIncomeSource: (data: {
    name: string;
    incomeType: string;
    amount: number;
    currency: Currency;
  }) => Promise<void>;
  onUpdateIncomeSource: (
    id: string,
    updates: { name: string; incomeType: string; amount: number; currency: Currency }
  ) => Promise<void>;
  onDeleteIncomeSource: (id: string) => Promise<void>;
  onAddAssetCategory: (name: string) => Promise<void>;
  onAddAsset: (data: {
    name: string;
    assetType: string;
    quantity: string;
    weightGrams: number;
    karat: string;
    value: number;
    purchasePrice: number;
    purchaseDate: string;
    monthlyRevenue: number;
    monthlyExpense: number;
    shareRatio: number;
    currency: Currency;
    note: string;
  }) => Promise<void>;
  onUpdateAsset: (
    id: string,
    updates: Partial<Omit<AssetHoldingRecord, 'id' | 'ownerId' | 'createdAtMs'>>
  ) => Promise<void>;
  onDeleteAsset: (id: string) => Promise<void>;
  onAddBank: (data: {
    bankName: string;
    accountType: BankAccountType;
    openingBalance: number;
    currency: Currency;
  }) => Promise<string | null>;
  onUpdateBank: (
    id: string,
    updates: {
      bankName: string;
      accountType: BankAccountType;
      openingBalance: number;
      currency: Currency;
    }
  ) => Promise<void>;
  onDeleteBank: (id: string) => Promise<void>;
  onAddCard: (data: {
    name: string;
    creditLimit: number;
    openingBalance: number;
    dueDay: number;
    currency: Currency;
  }) => Promise<string | null>;
  onUpdateCard: (
    id: string,
    updates: {
      name: string;
      creditLimit: number;
      openingBalance: number;
      dueDay: number;
      currency: Currency;
    }
  ) => Promise<void>;
  onDeleteCard: (id: string) => Promise<void>;
  onAddBill: (data: {
    name: string;
    billType: string;
    amount: number;
    currency: Currency;
    frequency: BillFrequency;
    nextDueDate: string;
    paymentSource: PaymentSource;
  }) => Promise<void>;
  onRecordBillPaid: (bill: RecurringBillRecord) => Promise<void>;
  onDeleteBill: (id: string) => Promise<void>;
  onAddDebt: (data: {
    kind: 'receivable' | 'payable';
    personName: string;
    amount: number;
    currency: Currency;
    dueDate: string;
    note: string;
  }) => Promise<void>;
  onToggleDebtStatus: (debt: DebtLedgerRecord) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
  onDeleteTracker: (id: string) => Promise<void>;
  onToggleFeature: (key: FeatureKey) => Promise<void>;
  onOpenCustomize: () => void;
  onUpdateSavingsTarget: (target: number) => Promise<void>;
  onImportCsvText: (csvText: string) => Promise<void>;
  onSendNoraMessage: (text: string) => Promise<void>;
  onAskNoraSavingsPlan: () => Promise<void>;
}

const CHART_PALETTE = [
  '#525CEB',
  '#F59E0B',
  '#16A34A',
  '#9333EA',
  '#06B6D4',
  '#F97316',
  '#EC4899',
  '#14B8A6',
];

const SOURCE_BADGE_STYLES: Record<PaymentSource, string> = {
  Bank: 'bg-[#EEF0FF] text-[#434CD8]',
  Cash: 'bg-emerald-50 text-emerald-700',
  'Credit Card': 'bg-rose-50 text-rose-700',
  Savings: 'bg-cyan-50 text-cyan-800',
  Loan: 'bg-amber-50 text-amber-800',
};

function formatCompactAxis(val: number, currency: Currency): string {
  if (val >= 100000) return `${currency === 'INR' ? '₹' : ''}${(val / 1000).toFixed(0)}k`;
  if (val >= 1000) return `${(val / 1000).toFixed(val >= 10000 ? 0 : 1)}k`;
  return String(Math.round(val));
}

export function Dashboard({
  activeView,
  showAllCurrencies,
  enabledCurrencies,
  onOpenAddCurrency,
  searchQuery,
  settings,
  summary,
  transactions,
  incomes,
  assets,
  bills,
  debts,
  trackers,
  messages,
  isSendingNora,
  existingTransactionIds,
  incomeCategories,
  assetCategories,
  selectedCategory,
  selectedPaymentSource,
  currentProfile,
  currentUserEmail,
  isAdmin,
  viewRoleMode,
  onChangeViewRoleMode,
  allUsers,
  onOpenAuth,
  onSignOut,
  onUpdateProfileDetails,
  onSendPasswordReset,
  onToggleUserStatus,
  onSelectCategory,
  onSelectPaymentSource,
  onNavigateView,
  onOpenAddModal,
  onDeleteTransaction,
  onAddIncomeCategory,
  onAddIncomeSource,
  onUpdateIncomeSource,
  onDeleteIncomeSource,
  onAddAssetCategory,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
  onAddBank,
  onUpdateBank,
  onDeleteBank,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onAddBill,
  onRecordBillPaid,
  onDeleteBill,
  onAddDebt,
  onToggleDebtStatus,
  onDeleteDebt,
  onDeleteTracker,
  onToggleFeature,
  onOpenCustomize,
  onUpdateSavingsTarget,
  onImportCsvText,
  onSendNoraMessage,
  onAskNoraSavingsPlan,
}: DashboardProps) {
  const [csvFeedback, setCsvFeedback] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currency = settings.currency;
  const meta = getCurrencyMeta(currency, settings.currencyRates);
  const vf = settings.visibleFeatures;
  const mc = summary.multiCurrency;

  const scopedTrackers = trackers.filter((t) =>
    showAllCurrencies ? true : t.currency === currency
  );

  const visibleTxBase = showAllCurrencies
    ? transactions
    : transactions.filter((t) => t.currency === currency);

  const scopedTransactions = visibleTxBase
    .filter((t) => (selectedCategory ? t.category === selectedCategory : true))
    .filter((t) =>
      selectedPaymentSource ? (t.paymentSource || 'Bank') === selectedPaymentSource : true
    )
    .filter((t) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (t.merchant || '').toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.paymentSource || 'Bank').toLowerCase().includes(q) ||
        (t.paymentAccountName || '').toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q)
      );
    })
    .sort((a, b) =>
      b.date !== a.date
        ? b.date.localeCompare(a.date)
        : (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );

  // Goal progress ring math
  const goalPct =
    settings.savingsTarget > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round((Math.max(0, summary.projectedSurplus) / settings.savingsTarget) * 100)
          )
        )
      : 100;
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - goalPct / 100);

  // Charts top 6 categories
  const chartCategories = summary.categories.slice(0, 6);
  const maxCategorySpend = Math.max(100, ...chartCategories.map((c) => c.spent));
  const yAxisSteps = [1, 0.75, 0.5, 0.25, 0].map((r) => maxCategorySpend * r);

  const sortedCategories = [...summary.categories]
    .filter((c) => c.spent > 0)
    .sort((a, b) => b.spent - a.spent);
  const donutTotal = sortedCategories.reduce((s, c) => s + c.spent, 0);
  const donutRadius = 60;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningFraction = 0;
  const donutSegments = sortedCategories.map((c, i) => {
    const fraction = donutTotal > 0 ? c.spent / donutTotal : 0;
    const gap = sortedCategories.length > 1 ? 0.015 : 0;
    const arcLen = Math.max(0, (fraction - gap) * donutCircumference);
    const offset = -runningFraction * donutCircumference;
    runningFraction += fraction;
    return {
      ...c,
      color: CHART_PALETTE[i % CHART_PALETTE.length],
      strokeDasharray: `${arcLen} ${donutCircumference}`,
      strokeDashoffset: offset,
    };
  });

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await onImportCsvText(text);
      setCsvFeedback(`Imported expenses from ${file.name}`);
      setTimeout(() => setCsvFeedback(''), 4000);
    } catch (err) {
      setCsvFeedback(err instanceof Error ? err.message : 'Could not import CSV.');
    } finally {
      e.target.value = '';
    }
  }

  function handleDownloadSampleCsv() {
    const csv = buildSampleCsv(currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clear-pocket-sample-${currency.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const isDashboard = activeView === 'dashboard';
  const showKpis = isDashboard;
  const showCharts = isDashboard && vf.budgetHealth;
  const showRecentTable = isDashboard || activeView === 'expenses';
  const showIncomeSection = (isDashboard && vf.incomeSources) || activeView === 'income';
  const showPaymentSection =
    (isDashboard && vf.spendSources) || activeView === 'modes' || activeView === 'expenses';
  const showAssetsSection = (isDashboard && vf.assets) || activeView === 'investments';
  const showBillsSection = (isDashboard && vf.bills) || activeView === 'bills';
  const showPayablesSection = (isDashboard && vf.payables) || activeView === 'payables';
  const showGoalsSection =
    (isDashboard && (vf.savingsSimulator || vf.csvImport || scopedTrackers.length > 0)) ||
    activeView === 'goals';

  const topSpendCategory = sortedCategories[0];
  const topPaymentMode = [...summary.paymentSources].sort((a, b) => b.spent - a.spent)[0];

  return (
    <div className="space-y-5">
      {/* ==================== MULTI-CURRENCY GLOBAL SNAPSHOT ==================== */}
      {isDashboard && (
        <section className="rounded-2xl border border-[#DCE1F9] bg-gradient-to-r from-[#EEF0FF] via-white to-[#F4EDFF] px-4 py-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#525CEB] text-white">
                <Globe2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  Combined Multi-Currency Snapshot ({enabledCurrencies.join(' · ')})
                </p>
                <p className="text-[10px] text-slate-500">
                  All currencies converted to {currency} · Includes banks, assets &amp; operating profits
                </p>
              </div>
            </div>

            <div className="tabular-nums flex flex-wrap items-center gap-4 text-xs">
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  Combined Net Worth
                </p>
                <p className="font-extrabold text-[#434CD8]">
                  ≈ {formatCurrency(mc.combinedNetWorthInActive, currency)}
                </p>
              </div>
              <div className="hidden h-7 w-px bg-slate-200 sm:block" />
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  Combined Monthly Income
                </p>
                <p className="font-extrabold text-emerald-700">
                  ≈ {formatCurrency(mc.combinedIncomeInActive, currency)}
                </p>
              </div>
              <div className="hidden h-7 w-px bg-slate-200 sm:block" />
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  Combined Investments
                </p>
                <p className="font-extrabold text-purple-700">
                  ≈ {formatCurrency(mc.combinedAssetsInActive, currency)}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddCurrency}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#525CEB] ring-1 ring-indigo-200 hover:bg-[#EEF0FF]"
              >
                <Plus className="h-3 w-3" />
                Add Currency
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ==================== 4-PILLAR FINANCIAL CLARITY HUB ==================== */}
      {isDashboard && (
        <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {/* Pillar 1: Where All Your Money Is */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE1F9] bg-white p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[#434CD8]">
                  <Wallet className="h-3.5 w-3.5" />
                  1. Where Your Money Is
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateView('modes')}
                  className="text-[10px] font-bold text-[#525CEB] hover:underline"
                >
                  Details
                </button>
              </div>
              <p className="tabular-nums mt-2 text-lg font-black text-slate-900">
                {formatCurrency(summary.totalNetWorth, currency)}{' '}
                <span className="text-[10px] font-semibold text-slate-400">Net Worth</span>
              </p>
              <div className="tabular-nums mt-2 space-y-1 text-[11px] text-slate-600">
                <div className="flex justify-between">
                  <span>Banks ({summary.bankSummaries.length})</span>
                  <span className="font-bold text-emerald-700">
                    {formatCurrency(summary.totalBankBalances, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Assets &amp; Gold</span>
                  <span className="font-bold text-purple-700">
                    {formatCurrency(summary.totalAssetsValue, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Card Dues + Payables</span>
                  <span className="font-bold text-rose-600">
                    -{formatCurrency(summary.totalCardBalances + summary.totalPayablesOpen, currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Pillar 2: Where You Spend */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#F3E6EA] bg-white p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-rose-600">
                  <Receipt className="h-3.5 w-3.5" />
                  2. Where You Spend
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateView('expenses')}
                  className="text-[10px] font-bold text-rose-600 hover:underline"
                >
                  All Spends
                </button>
              </div>
              <p className="tabular-nums mt-2 text-lg font-black text-slate-900">
                {formatCurrency(summary.totalSpent, currency)}{' '}
                <span className="text-[10px] font-semibold text-slate-400">This Month</span>
              </p>
              <div className="tabular-nums mt-2 space-y-1 text-[11px] text-slate-600">
                <div className="flex justify-between">
                  <span>Top Category</span>
                  <span className="font-bold text-slate-900">
                    {topSpendCategory
                      ? `${topSpendCategory.category} (${formatCurrency(topSpendCategory.spent, currency)})`
                      : 'No spends yet'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Main Payment Mode</span>
                  <span className="font-bold text-slate-800">
                    {topPaymentMode && topPaymentMode.spent > 0
                      ? `${topPaymentMode.source} (${Math.round(topPaymentMode.percentOfSpend)}%)`
                      : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Recurring Bills</span>
                  <span className="font-bold text-amber-700">
                    {formatCurrency(summary.totalMonthlyBills, currency)}/mo
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Pillar 3: How to Control It */}
          <div className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  3. How to Control
                </span>
              </div>
              <div className="mt-2 space-y-1.5">
                {summary.controlAlerts.slice(0, 2).map((alert, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] ${
                      alert.severity === 'high'
                        ? 'bg-rose-50 text-rose-800'
                        : alert.severity === 'medium'
                        ? 'bg-amber-50 text-amber-900'
                        : 'bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    <p className="flex items-center gap-1 font-bold">
                      {alert.severity === 'good' ? (
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                      )}
                      {alert.title}
                    </p>
                    <p className="mt-0.5 text-[10px] opacity-90">{alert.detail}</p>
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onSendNoraMessage(
                  `Where am I overspending in ${currency} and how can I control it step by step?`
                )
              }
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-50 py-1.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
            >
              <Sparkles className="h-3 w-3" />
              Ask Nora How to Control
            </button>
          </div>

          {/* Pillar 4: Aims & Goals to Achieve */}
          <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-emerald-700">
                  <Target className="h-3.5 w-3.5" />
                  4. Aims &amp; Goals
                </span>
                <button
                  type="button"
                  onClick={onOpenCustomize}
                  className="text-[10px] font-bold text-emerald-700 hover:underline"
                >
                  + Add Aim
                </button>
              </div>
              <p className="tabular-nums mt-2 text-lg font-black text-slate-900">
                {goalPct}%{' '}
                <span className="text-[10px] font-semibold text-slate-400">
                  of {formatCurrency(settings.savingsTarget, currency)} monthly aim
                </span>
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
              <p className="tabular-nums mt-1.5 text-[11px] text-slate-600">
                {summary.savingsGap > 0
                  ? `${formatCurrency(summary.savingsGap, currency)} left to reach monthly target · ${scopedTrackers.length} custom aims`
                  : `On track to beat your aim by ${formatCurrency(Math.max(0, summary.projectedSurplus - settings.savingsTarget), currency)}!`}
              </p>
            </div>
            <button
              type="button"
              onClick={onAskNoraSavingsPlan}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-1.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
            >
              <Sparkles className="h-3 w-3" />
              Ask Nora Goal Plan
            </button>
          </div>
        </section>
      )}

      {/* ==================== TOP 4 PASTEL GRADIENT KPI CARDS ==================== */}
      {showKpis && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* KPI 1: Account Balance */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E6E9F5] bg-gradient-to-b from-white via-white to-[#EEF0FF] p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF0FF] text-[#525CEB]">
                  <Wallet className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold text-slate-600">Account Balance</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateView('income')}
                className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold text-[#525CEB] ring-1 ring-indigo-100 hover:bg-white"
              >
                Edit Income
              </button>
            </div>
            <p
              className={`tabular-nums mt-3 text-2xl font-extrabold tracking-tight ${
                summary.safeToSpend >= 0 ? 'text-slate-900' : 'text-rose-600'
              }`}
            >
              {formatCurrency(summary.safeToSpend, currency)}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                <TrendingUp className="h-3.5 w-3.5" />
                Income {formatCurrency(summary.monthlyIncome, currency)}
              </span>
              <span className="rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200/80">
                {currency}
              </span>
            </div>
          </div>

          {/* KPI 2: Monthly Expenses */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#F3E6EA] bg-gradient-to-b from-white via-white to-[#FFF0F2] p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-500">
                  <Receipt className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold text-slate-600">Monthly Expenses</span>
              </div>
              <button
                type="button"
                onClick={onOpenAddModal}
                className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold text-rose-600 ring-1 ring-rose-100 hover:bg-white"
              >
                + Add
              </button>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
              {formatCurrency(summary.totalSpent, currency)}
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold">
              <span className="text-rose-600">
                {summary.monthlyIncome > 0
                  ? `${Math.round((summary.totalSpent / summary.monthlyIncome) * 100)}% of income`
                  : 'Log an expense'}
              </span>
              <span className="text-slate-400">
                Bills: {formatCurrency(summary.totalMonthlyBills, currency)}/mo
              </span>
            </div>
          </div>

          {/* KPI 3: Total Investment */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#EDE6F8] bg-gradient-to-b from-white via-white to-[#F4EDFF] p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
                  <Coins className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold text-slate-600">Total Investment</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateView('investments')}
                className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold text-purple-700 ring-1 ring-purple-100 hover:bg-white"
              >
                {summary.totalGoldGrams > 0 ? `${summary.totalGoldGrams}g Gold` : 'Manage'}
              </button>
            </div>

            <div className="my-1.5 flex items-center justify-between gap-2">
              <svg viewBox="0 0 120 32" className="h-8 w-24 overflow-visible">
                <path
                  d="M2 24 C 14 28, 18 14, 30 18 C 42 22, 48 12, 62 14 C 76 16, 84 6, 98 8 C 106 9, 112 3, 118 5"
                  fill="none"
                  stroke="#525CEB"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="62" cy="14" r="3" fill="#525CEB" stroke="#FFFFFF" strokeWidth="1.5" />
              </svg>
              <div className="text-right">
                <p className="text-[10px] font-medium text-slate-400">Profit Share</p>
                <p className="tabular-nums text-[11px] font-bold text-emerald-700">
                  +{formatCurrency(summary.assetProfitShareIncome, currency)}/mo
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-700">
                Gold/Silv: {formatCurrency(summary.goldAndSilverValue, currency)}
              </span>
              <p className="tabular-nums text-base font-extrabold tracking-tight text-slate-900">
                {formatCurrency(summary.totalAssetsValue, currency)}
              </p>
            </div>
          </div>

          {/* KPI 4: Savings Goal + Payables/Receivables Peek */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#F5EEDB] bg-gradient-to-b from-white via-white to-[#FFF9E6] p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100/80 text-amber-600">
                  <Target className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold text-slate-600">Monthly Goal</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateView('payables')}
                className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/70 hover:bg-white"
              >
                Net Recv/Pay
              </button>
            </div>

            <div className="mt-2 flex items-center gap-3">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r={ringRadius} fill="none" stroke="#FDE68A" strokeWidth="6" />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
                <span className="tabular-nums absolute text-xs font-extrabold text-amber-900">
                  {goalPct}%
                </span>
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  Target: {formatCurrency(settings.savingsTarget, currency)}
                </p>
                <p className="tabular-nums mt-0.5 text-[11px] text-emerald-700">
                  Recv: {formatCurrency(summary.totalReceivablesOpen, currency)}
                </p>
                <p className="tabular-nums text-[11px] text-rose-600">
                  Payable: {formatCurrency(summary.totalPayablesOpen, currency)}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== ALWAYS-VISIBLE NORA AI + CHARTS ROW (#5 FIX!) ==================== */}
      {isDashboard && (showCharts || vf.noraAssistant) && (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Left: Bar Chart + Donut Chart */}
          {showCharts && (
            <div
              className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${
                vf.noraAssistant ? 'xl:col-span-8' : 'xl:col-span-12'
              }`}
            >
              {/* Monthly Expenses Capsule Bar Chart */}
              <div className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-500">
                      <Receipt className="h-4 w-4" />
                    </div>
                    <h2 className="text-sm font-bold text-slate-900">Monthly Expenses</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFeature('budgetHealth')}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                    title="Hide Charts"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-end gap-2.5 pt-1">
                  <div className="tabular-nums hidden h-48 flex-col justify-between pb-6 text-right text-[10px] font-medium text-slate-400 sm:flex">
                    {yAxisSteps.map((step, idx) => (
                      <span key={idx}>{formatCompactAxis(step, currency)}</span>
                    ))}
                  </div>
                  <div className="grid flex-1 grid-cols-6 gap-2">
                    {chartCategories.map((cat) => {
                      const pctHeight = Math.max(
                        cat.spent > 0 ? 12 : 4,
                        Math.round((cat.spent / maxCategorySpend) * 100)
                      );
                      const isSelected = selectedCategory === cat.category;
                      const shortLabel =
                        cat.category.length > 6 ? `${cat.category.slice(0, 5)}…` : cat.category;
                      return (
                        <button
                          key={cat.category}
                          type="button"
                          onClick={() => onSelectCategory(isSelected ? null : cat.category)}
                          className="group flex flex-col items-center gap-2 focus:outline-none"
                          title={`${cat.category}: ${formatCurrency(cat.spent, currency)}`}
                        >
                          <div className="relative flex h-40 w-full max-w-[34px] items-end overflow-hidden rounded-xl bg-[#EEF0FF] p-0.5">
                            <div
                              className={`w-full rounded-xl transition-all duration-300 ${
                                isSelected ? 'bg-[#3641D6]' : 'bg-[#525CEB]'
                              }`}
                              style={{ height: `${pctHeight}%` }}
                            />
                          </div>
                          <span
                            className={`text-[10px] font-semibold ${
                              isSelected ? 'text-[#525CEB]' : 'text-slate-500'
                            }`}
                          >
                            {shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Top Category Multi-Color Donut */}
              <div className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                      <Tag className="h-4 w-4" />
                    </div>
                    <h2 className="text-sm font-bold text-slate-900">Top Category</h2>
                  </div>
                  <span className="rounded-lg border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                    {currency}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-3 sm:flex-row">
                  <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                    <svg className="h-36 w-36 -rotate-90" viewBox="0 0 160 160">
                      <circle cx="80" cy="80" r={donutRadius} fill="none" stroke="#EEF0F7" strokeWidth="20" />
                      {donutSegments.map((seg) => (
                        <circle
                          key={seg.category}
                          cx="80"
                          cy="80"
                          r={donutRadius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={selectedCategory === seg.category ? '24' : '20'}
                          strokeLinecap="round"
                          strokeDasharray={seg.strokeDasharray}
                          strokeDashoffset={seg.strokeDashoffset}
                          className="cursor-pointer transition-all"
                          onClick={() =>
                            onSelectCategory(selectedCategory === seg.category ? null : seg.category)
                          }
                        />
                      ))}
                    </svg>
                    <div className="pointer-events-none absolute text-center">
                      <p className="text-[9px] font-bold uppercase text-slate-400">Total</p>
                      <p className="tabular-nums text-[11px] font-extrabold text-slate-900">
                        {formatCurrency(donutTotal, currency)}
                      </p>
                    </div>
                  </div>
                  <div className="w-full flex-1 space-y-1.5">
                    {summary.categories.slice(0, 6).map((cat, i) => (
                      <button
                        key={cat.category}
                        type="button"
                        onClick={() =>
                          onSelectCategory(selectedCategory === cat.category ? null : cat.category)
                        }
                        className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-left ${
                          selectedCategory === cat.category ? 'bg-[#EEF0FF]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-3.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: CHART_PALETTE[i % CHART_PALETTE.length] }}
                          />
                          <span className="truncate text-xs font-semibold text-slate-700">
                            {cat.category}
                          </span>
                        </div>
                        <span className="tabular-nums text-xs font-bold text-slate-900">
                          {formatCurrency(cat.spent, currency)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Right: Always-Visible Live Nora AI Assistant Panel (#5!) */}
          {vf.noraAssistant && (
            <div className={showCharts ? 'xl:col-span-4' : 'xl:col-span-12'}>
              <div className="h-[360px] xl:h-[310px]">
                <AssistantPanel
                  currency={currency}
                  messages={messages}
                  isSending={isSendingNora}
                  onSendMessage={onSendNoraMessage}
                  onUndoTransaction={onDeleteTransaction}
                  existingTransactionIds={existingTransactionIds}
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* ==================== RECENT EXPENSES + BILLS & SUBSCRIPTIONS (#6) ==================== */}
      {showRecentTable && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div
            className={`rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)] ${
              isDashboard && showBillsSection ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF0FF] text-[#525CEB]">
                  <Receipt className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">
                  {activeView === 'expenses' ? 'All Expenses' : 'Recent Expenses'}{' '}
                  <span className="text-xs font-medium text-slate-400">
                    ({scopedTransactions.length})
                  </span>
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedCategory && (
                  <button
                    type="button"
                    onClick={() => onSelectCategory(null)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#EEF0FF] px-2.5 py-1 text-[11px] font-semibold text-[#525CEB]"
                  >
                    <FilterX className="h-3 w-3" />
                    {selectedCategory}
                  </button>
                )}
                {selectedPaymentSource && (
                  <button
                    type="button"
                    onClick={() => onSelectPaymentSource(null)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700"
                  >
                    <FilterX className="h-3 w-3" />
                    {selectedPaymentSource}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#525CEB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#434CD8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Expense
                </button>
              </div>
            </div>

            {scopedTransactions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                No expenses match this view. Click &ldquo;Add Expense&rdquo; or tell Nora.
              </p>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-500">
                        <th className="pb-2.5 pr-2">S.N</th>
                        <th className="pb-2.5 pr-3">Amount</th>
                        <th className="pb-2.5 pr-3">Category</th>
                        <th className="pb-2.5 pr-3">Merchant</th>
                        <th className="pb-2.5 pr-3">Date</th>
                        <th className="pb-2.5 pr-3">Mode / Card</th>
                        <th className="pb-2.5 text-right">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(isDashboard ? scopedTransactions.slice(0, 8) : scopedTransactions).map(
                        (tx, idx) => (
                          <tr key={tx.id} className="hover:bg-[#F8F9FD]">
                            <td className="tabular-nums py-3 pr-2 text-slate-500">{idx + 1}.</td>
                            <td className="tabular-nums py-3 pr-3 font-bold text-slate-900">
                              {formatCurrency(tx.amount, tx.currency)}
                            </td>
                            <td className="py-3 pr-3 font-semibold text-slate-700">{tx.category}</td>
                            <td className="py-3 pr-3 text-slate-600">
                              {tx.merchant || <span className="italic text-slate-400">—</span>}
                            </td>
                            <td className="tabular-nums py-3 pr-3 text-slate-500">{tx.date}</td>
                            <td className="py-3 pr-3">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${SOURCE_BADGE_STYLES[tx.paymentSource || 'Bank']}`}
                              >
                                {tx.paymentAccountName || tx.paymentSource || 'Bank'}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => onDeleteTransaction(tx.id)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                aria-label="Delete expense"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile 2-line cards */}
                <div className="space-y-2.5 md:hidden">
                  {scopedTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E9F4] bg-[#F8F9FD] p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {tx.merchant || tx.category}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200">
                            {tx.category}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${SOURCE_BADGE_STYLES[tx.paymentSource || 'Bank']}`}
                          >
                            {tx.paymentAccountName || tx.paymentSource || 'Bank'}
                          </span>
                          <span className="tabular-nums text-[10px] text-slate-400">{tx.date}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="tabular-nums text-sm font-extrabold text-slate-900">
                          {formatCurrency(tx.amount, tx.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                          aria-label="Delete expense"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {isDashboard && showBillsSection && (
            <div className="lg:col-span-5">
              <BillsPanel
                currency={currency}
                enabledCurrencies={enabledCurrencies}
                bills={bills}
                compact
                canHide
                onHide={() => onToggleFeature('bills')}
                onAddBill={onAddBill}
                onRecordBillPaid={onRecordBillPaid}
                onDeleteBill={onDeleteBill}
              />
            </div>
          )}
        </section>
      )}

      {/* Standalone Bills view */}
      {activeView === 'bills' && (
        <BillsPanel
          currency={currency}
          enabledCurrencies={enabledCurrencies}
          bills={bills}
          onAddBill={onAddBill}
          onRecordBillPaid={onRecordBillPaid}
          onDeleteBill={onDeleteBill}
        />
      )}

      {/* ==================== MULTIPLE EDITABLE INCOME SOURCES (#7 & #8) ==================== */}
      {showIncomeSection && (
        <IncomeSourcesPanel
          currency={currency}
          enabledCurrencies={enabledCurrencies}
          showAllCurrencies={showAllCurrencies}
          incomes={incomes}
          incomeCategories={incomeCategories}
          multiCurrency={mc}
          canHide={isDashboard}
          onHide={() => onToggleFeature('incomeSources')}
          onAddCategory={onAddIncomeCategory}
          onAddIncome={onAddIncomeSource}
          onUpdateIncome={onUpdateIncomeSource}
          onDeleteIncome={onDeleteIncomeSource}
        />
      )}

      {/* ==================== SPEND MODES + MULTIPLE BANKS & CREDIT CARDS (#3) ==================== */}
      {showPaymentSection && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <CreditCard className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Spend by Payment Mode</h2>
                  <p className="text-xs text-slate-500">
                    Bank, Cash, Credit Card, Savings &amp; Loans. Click to filter expenses.
                  </p>
                </div>
              </div>
              {isDashboard && (
                <button
                  type="button"
                  onClick={() => onToggleFeature('spendSources')}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                  aria-label="Hide Payment Modes"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {summary.paymentSources.map((ps) => {
                const active = selectedPaymentSource === ps.source;
                return (
                  <button
                    key={ps.source}
                    type="button"
                    onClick={() => onSelectPaymentSource(active ? null : ps.source)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[#525CEB] bg-[#EEF0FF]/70 ring-2 ring-[#525CEB]/15'
                        : 'border-[#E6E9F4] bg-[#F8F9FD] hover:border-indigo-200 hover:bg-white'
                    }`}
                  >
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${SOURCE_BADGE_STYLES[ps.source]}`}
                    >
                      {ps.source}
                    </span>
                    <p className="tabular-nums mt-2 text-sm font-extrabold text-slate-900">
                      {formatCurrency(ps.spent, currency)}
                    </p>
                    <p className="tabular-nums mt-0.5 text-[11px] text-slate-500">
                      {ps.count} tx · {Math.round(ps.percentOfSpend)}%
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <BankAccountsPanel
            currency={currency}
            enabledCurrencies={enabledCurrencies}
            bankSummaries={summary.bankSummaries}
            onAddBank={onAddBank}
            onUpdateBank={onUpdateBank}
            onDeleteBank={onDeleteBank}
          />

          <CreditCardsPanel
            currency={currency}
            enabledCurrencies={enabledCurrencies}
            cardSummaries={summary.cardSummaries}
            onAddCard={onAddCard}
            onUpdateCard={onUpdateCard}
            onDeleteCard={onDeleteCard}
          />
        </div>
      )}

      {/* ==================== SUBSCRIPTION & ACCOUNT DETAILS ==================== */}
      {activeView === 'subscription' && (
        <SubscriptionPanel
          currency={currency}
          currentProfile={currentProfile}
          currentUserEmail={currentUserEmail}
          isAdmin={isAdmin}
          onOpenAuth={onOpenAuth}
          onSignOut={onSignOut}
          onUpdateProfileDetails={onUpdateProfileDetails}
          onSendPasswordReset={onSendPasswordReset}
        />
      )}

      {/* ==================== ADMIN & USER ACCOUNT ROLES (#4) ==================== */}
      {activeView === 'admin' && isAdmin && (
        <AdminPanel
          currentUserEmail={currentUserEmail}
          isAdmin={isAdmin}
          viewRoleMode={viewRoleMode}
          onChangeViewRoleMode={onChangeViewRoleMode}
          users={allUsers}
          onSignIn={async () => onOpenAuth('signin')}
          onToggleUserStatus={onToggleUserStatus}
        />
      )}

      {/* ==================== PERSONAL ACCOUNTS PAYABLE & RECEIVABLES (#3) ==================== */}
      {showPayablesSection && (
        <PayablesReceivablesPanel
          currency={currency}
          enabledCurrencies={enabledCurrencies}
          debts={debts}
          totalReceivables={summary.totalReceivablesOpen}
          totalPayables={summary.totalPayablesOpen}
          canHide={isDashboard}
          onHide={() => onToggleFeature('payables')}
          onAddDebt={onAddDebt}
          onToggleDebtStatus={onToggleDebtStatus}
          onDeleteDebt={onDeleteDebt}
        />
      )}

      {/* ==================== ASSET INVESTMENTS (GOLD TOP-UP, LAND, HOTELS & SHARE RATIO) (#9 & #10) ==================== */}
      {showAssetsSection && (
        <InvestmentSection
          currency={currency}
          enabledCurrencies={enabledCurrencies}
          showAllCurrencies={showAllCurrencies}
          assets={assets}
          assetCategories={assetCategories}
          multiCurrency={mc}
          canHide={isDashboard}
          onHide={() => onToggleFeature('assets')}
          onAddCategory={onAddAssetCategory}
          onAddAsset={onAddAsset}
          onUpdateAsset={onUpdateAsset}
          onDeleteAsset={onDeleteAsset}
        />
      )}

      {/* ==================== GOALS, CUSTOM TRACKERS & CSV ==================== */}
      {showGoalsSection && (
        <div className="space-y-4">
          {scopedTrackers.length > 0 && (
            <section className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-[#525CEB]" />
                  <h2 className="text-sm font-bold text-slate-900">Your Custom Trackers</h2>
                </div>
                <button
                  type="button"
                  onClick={onOpenCustomize}
                  className="text-xs font-semibold text-[#525CEB] hover:underline"
                >
                  + Add Custom Tracker
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {scopedTrackers.map((tr) => {
                  const pct =
                    tr.targetAmount > 0
                      ? Math.min(100, Math.round((tr.currentAmount / tr.targetAmount) * 100))
                      : 0;
                  return (
                    <div key={tr.id} className="rounded-xl border border-[#E6E9F4] bg-[#F8F9FD] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">{tr.title}</span>
                        <button
                          type="button"
                          onClick={() => onDeleteTracker(tr.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${tr.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E4E7F5]">
                        <div className="h-full rounded-full bg-[#525CEB]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="tabular-nums mt-2 flex justify-between text-xs text-slate-600">
                        <span className="font-semibold">
                          {formatCurrency(tr.currentAmount, tr.currency)} /{' '}
                          {formatCurrency(tr.targetAmount, tr.currency)}
                        </span>
                        <span className="font-bold text-[#525CEB]">{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {(vf.savingsSimulator || vf.csvImport || activeView === 'goals') && (
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {(vf.savingsSimulator || activeView === 'goals') && (
                <div className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#525CEB]">
                        <PiggyBank className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">Savings Goal Simulator</h2>
                        <p className="text-xs text-slate-500">Drag to adjust your monthly {currency} target</p>
                      </div>
                    </div>
                    {isDashboard && (
                      <button
                        type="button"
                        onClick={() => onToggleFeature('savingsSimulator')}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                        aria-label="Hide Savings Simulator"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="mt-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-medium text-slate-500">Monthly target</span>
                      <span className="tabular-nums text-xl font-extrabold text-[#525CEB]">
                        {formatCurrency(settings.savingsTarget, currency)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={meta.sliderMin}
                      max={meta.sliderMax}
                      step={meta.sliderStep}
                      value={Math.min(meta.sliderMax, Math.max(meta.sliderMin, settings.savingsTarget))}
                      onChange={(e) => onUpdateSavingsTarget(Number(e.target.value))}
                      className="budget-slider mt-3 w-full"
                    />
                    <div className="tabular-nums mt-1 flex justify-between text-[11px] text-slate-400">
                      <span>{formatCurrency(meta.sliderMin, currency)}</span>
                      <span>{formatCurrency(meta.sliderMax, currency)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onAskNoraSavingsPlan}
                    className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-[#EEF0FF] px-3.5 py-2 text-xs font-semibold text-[#525CEB] hover:bg-indigo-100"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Ask Nora for a savings plan
                  </button>
                </div>
              )}

              {(vf.csvImport || activeView === 'goals') && (
                <div className="flex flex-col justify-between rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                          <Upload className="h-4 w-4" />
                        </div>
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">Quick CSV Import</h2>
                          <p className="text-xs text-slate-500">
                            <code>date, merchant, category, amount, paymentSource</code>
                          </p>
                        </div>
                      </div>
                      {isDashboard && (
                        <button
                          type="button"
                          onClick={() => onToggleFeature('csvImport')}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                          aria-label="Hide CSV Import"
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {csvFeedback && (
                      <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                        {csvFeedback}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-[#525CEB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#434CD8]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import {currency} CSV File
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSampleCsv}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowDownToLine className="h-3.5 w-3.5" />
                      Download Sample {currency} CSV
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
