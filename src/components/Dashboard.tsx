import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Coins,
  CreditCard,
  Globe2,
  Plus,
  Receipt,
  Scale,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  formatCurrency,
  getCurrencyMeta,
  getDeadlineInfo,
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

type OverviewTab =
  | 'activity'
  | 'accounts'
  | 'deadlines'
  | 'bills'
  | 'investments'
  | 'income';

interface DashboardProps {
  activeView: NavView;
  showAllCurrencies: boolean;
  enabledCurrencies: string[];
  privacyMasked: boolean;
  onOpenAddCurrency: () => void;
  onOpenToolsDrawer: () => void;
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
  '#4F46E5',
  '#0F766E',
  '#0EA5E9',
  '#D97706',
  '#7C3AED',
  '#64748B',
];

function compactAxis(value: number): string {
  if (value >= 100000) return `${Math.round(value / 1000)}k`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(value));
}

export function Dashboard({
  activeView,
  showAllCurrencies,
  enabledCurrencies,
  privacyMasked,
  onOpenAddCurrency,
  onOpenToolsDrawer,
  searchQuery,
  settings,
  summary,
  transactions,
  incomes,
  assets,
  bills,
  debts,
  trackers,
  isSendingNora,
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
  onSendNoraMessage,
}: DashboardProps) {
  const [overviewTab, setOverviewTab] = useState<OverviewTab>('activity');
  const [noraCommand, setNoraCommand] = useState('');

  const currency = settings.currency;
  const mc = summary.multiCurrency;
  const vf = settings.visibleFeatures;
  // Ensure currency meta is initialized cleanly for custom currencies
  getCurrencyMeta(currency, settings.currencyRates);

  const fmt = (amount: number, cur: Currency = currency) =>
    privacyMasked ? '••••••' : formatCurrency(amount, cur);

  const scopedIncomes = useMemo(
    () => (showAllCurrencies ? incomes : incomes.filter((i) => i.currency === currency)),
    [incomes, showAllCurrencies, currency]
  );

  const scopedBills = useMemo(
    () => (showAllCurrencies ? bills : bills.filter((b) => b.currency === currency)),
    [bills, showAllCurrencies, currency]
  );

  const scopedDebts = useMemo(
    () => (showAllCurrencies ? debts : debts.filter((d) => d.currency === currency)),
    [debts, showAllCurrencies, currency]
  );

  const scopedAssets = useMemo(
    () => (showAllCurrencies ? assets : assets.filter((a) => a.currency === currency)),
    [assets, showAllCurrencies, currency]
  );

  const scopedTrackers = useMemo(
    () => (showAllCurrencies ? trackers : trackers.filter((t) => t.currency === currency)),
    [trackers, showAllCurrencies, currency]
  );

  // Compute Upcoming Due in 7 Days (Payables + Recurring Bills)
  const upcomingDueStats = useMemo(() => {
    let totalDue7d = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;

    for (const d of scopedDebts) {
      if (d.status !== 'open' || d.kind !== 'payable') continue;
      const info = getDeadlineInfo(d.dueDate);
      if (info.daysDiff === null) continue;
      if (info.daysDiff < 0) {
        totalDue7d += d.amount;
        overdueCount += 1;
      } else if (info.daysDiff <= 7) {
        totalDue7d += d.amount;
        dueSoonCount += 1;
      }
    }

    for (const b of scopedBills) {
      if (!b.active) continue;
      const info = getDeadlineInfo(b.nextDueDate);
      if (info.daysDiff === null) continue;
      if (info.daysDiff < 0) {
        totalDue7d += b.amount;
        overdueCount += 1;
      } else if (info.daysDiff <= 7) {
        totalDue7d += b.amount;
        dueSoonCount += 1;
      }
    }

    return {
      totalDue7d: Math.round(totalDue7d * 100) / 100,
      overdueCount,
      dueSoonCount,
      totalUrgentItems: overdueCount + dueSoonCount,
    };
  }, [scopedDebts, scopedBills]);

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

  // Charts data
  const chartCategories = summary.categories.slice(0, 6);
  const maxCategorySpend = Math.max(
    100,
    ...chartCategories.map((c) => Math.max(c.spent, c.limit))
  );
  const yAxisSteps = [1, 0.75, 0.5, 0.25, 0].map((r) => maxCategorySpend * r);

  const sortedCategories = [...summary.categories]
    .filter((c) => c.spent > 0)
    .sort((a, b) => b.spent - a.spent);
  const donutTotal = sortedCategories.reduce((s, c) => s + c.spent, 0);
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningFraction = 0;
  const donutSegments = sortedCategories.map((c, i) => {
    const fraction = donutTotal > 0 ? c.spent / donutTotal : 0;
    const gap = sortedCategories.length > 1 ? 0.014 : 0;
    const arcLen = Math.max(0, (fraction - gap) * donutCircumference);
    const offset = -runningFraction * donutCircumference;
    runningFraction += fraction;
    return {
      ...c,
      pct: donutTotal > 0 ? Math.round(fraction * 100) : 0,
      color: CHART_PALETTE[i % CHART_PALETTE.length],
      strokeDasharray: `${arcLen} ${donutCircumference}`,
      strokeDashoffset: offset,
    };
  });

  const savingsRatePct =
    summary.monthlyIncome > 0
      ? Math.round(((summary.monthlyIncome - summary.totalSpent) / summary.monthlyIncome) * 100)
      : 0;

  async function handleNoraCommandSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = noraCommand.trim();
    if (!cleaned || isSendingNora) return;
    setNoraCommand('');
    await onSendNoraMessage(cleaned);
  }

  /* ==================== REUSABLE RECENT ACTIVITY TABLE ==================== */
  const recentActivityCard = (
    <section className="cp-surface rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900">
            Recent Activity{' '}
            <span className="tabular-nums font-normal text-slate-400">
              ({scopedTransactions.length})
            </span>
          </h3>
          <p className="text-xs text-slate-500">
            {selectedCategory || selectedPaymentSource
              ? `Filtered by ${[selectedCategory, selectedPaymentSource].filter(Boolean).join(' · ')}`
              : `Latest ${showAllCurrencies ? 'multi-currency' : currency} expenses across banks, cards & cash`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(selectedCategory || selectedPaymentSource) && (
            <button
              type="button"
              onClick={() => {
                onSelectCategory(null);
                onSelectPaymentSource(null);
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear filter
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Expense
          </button>
        </div>
      </div>

      {scopedTransactions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center">
          <p className="text-xs font-medium text-slate-500">
            No {currency} expenses recorded yet.
          </p>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Log your first expense
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 text-[11px] font-semibold text-slate-400">
                <th className="pb-2.5 pr-3">Description</th>
                <th className="pb-2.5 pr-3">Category</th>
                <th className="pb-2.5 pr-3">Account / Source</th>
                <th className="pb-2.5 pr-3">Date</th>
                <th className="pb-2.5 text-right">Amount</th>
                <th className="pb-2.5 pl-2 text-right" aria-label="Actions" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedTransactions.slice(0, activeView === 'expenses' ? 100 : 12).map((tx) => (
                <tr key={tx.id} className="group transition hover:bg-slate-50/70">
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-slate-900">
                      {tx.merchant || tx.category}
                    </p>
                    {tx.note && (
                      <p className="max-w-[220px] truncate text-[11px] text-slate-400">
                        {tx.note}
                      </p>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectCategory(selectedCategory === tx.category ? null : tx.category)
                      }
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      {tx.category}
                    </button>
                  </td>
                  <td className="py-3 pr-3 text-slate-600">
                    <span className="font-medium">{tx.paymentSource || 'Bank'}</span>
                    {tx.paymentAccountName && (
                      <span className="ml-1 text-[11px] text-slate-400">
                        · {tx.paymentAccountName}
                      </span>
                    )}
                  </td>
                  <td className="tabular-nums py-3 pr-3 text-slate-500">{tx.date}</td>
                  <td className="tabular-nums py-3 text-right font-bold text-slate-900">
                    −{fmt(tx.amount, tx.currency)}
                  </td>
                  <td className="py-3 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx.id)}
                      className="rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600 group-hover:text-slate-400"
                      aria-label={`Delete ${tx.merchant || tx.category}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  /* ==================== DEDICATED SUB-VIEWS ==================== */
  if (activeView === 'subscription') {
    return (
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
    );
  }

  if (activeView === 'admin' && isAdmin) {
    return (
      <AdminPanel
        currentUserEmail={currentUserEmail}
        isAdmin={isAdmin}
        viewRoleMode={viewRoleMode}
        onChangeViewRoleMode={onChangeViewRoleMode}
        users={allUsers}
        onSignIn={async () => onOpenAuth('signin')}
        onToggleUserStatus={onToggleUserStatus}
      />
    );
  }

  if (activeView === 'expenses' || activeView === 'income') {
    return (
      <div className="space-y-5">
        <IncomeSourcesPanel
          currency={currency}
          enabledCurrencies={enabledCurrencies}
          showAllCurrencies={showAllCurrencies}
          incomes={incomes}
          incomeCategories={incomeCategories}
          multiCurrency={mc}
          canHide={false}
          onHide={() => onToggleFeature('incomeSources')}
          onAddCategory={onAddIncomeCategory}
          onAddIncome={onAddIncomeSource}
          onUpdateIncome={onUpdateIncomeSource}
          onDeleteIncome={onDeleteIncomeSource}
        />
        {recentActivityCard}
      </div>
    );
  }

  if (activeView === 'modes') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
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
        {/* Payment Source Distribution */}
        <section className="cp-surface rounded-2xl p-5">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Spend by Payment Mode ({currency})
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {summary.paymentSources.map((ps) => {
              const active = selectedPaymentSource === ps.source;
              const pct =
                summary.totalSpent > 0 ? Math.round((ps.spent / summary.totalSpent) * 100) : 0;
              return (
                <button
                  key={ps.source}
                  type="button"
                  onClick={() => onSelectPaymentSource(active ? null : ps.source)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70'
                      : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                  }`}
                >
                  <p className="text-[11px] font-medium text-slate-500">{ps.source}</p>
                  <p className="tabular-nums mt-1 text-sm font-bold text-slate-900">
                    {fmt(ps.spent)}
                  </p>
                  <p className="tabular-nums text-[10px] text-slate-400">
                    {pct}% of spend
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  if (activeView === 'payables') {
    return (
      <PayablesReceivablesPanel
        currency={currency}
        enabledCurrencies={enabledCurrencies}
        debts={debts}
        totalReceivables={summary.totalReceivablesOpen}
        totalPayables={summary.totalPayablesOpen}
        canHide={false}
        onHide={() => onToggleFeature('payables')}
        onAddDebt={onAddDebt}
        onToggleDebtStatus={onToggleDebtStatus}
        onDeleteDebt={onDeleteDebt}
      />
    );
  }

  if (activeView === 'bills') {
    return (
      <BillsPanel
        currency={currency}
        enabledCurrencies={enabledCurrencies}
        bills={bills}
        onAddBill={onAddBill}
        onRecordBillPaid={onRecordBillPaid}
        onDeleteBill={onDeleteBill}
      />
    );
  }

  if (activeView === 'investments') {
    return (
      <InvestmentSection
        currency={currency}
        enabledCurrencies={enabledCurrencies}
        showAllCurrencies={showAllCurrencies}
        assets={assets}
        assetCategories={assetCategories}
        multiCurrency={mc}
        canHide={false}
        onHide={() => onToggleFeature('assets')}
        onAddCategory={onAddAssetCategory}
        onAddAsset={onAddAsset}
        onUpdateAsset={onUpdateAsset}
        onDeleteAsset={onDeleteAsset}
      />
    );
  }

  if (activeView === 'goals') {
    return (
      <div className="space-y-5">
        <div className="cp-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Goals, Savings Simulator &amp; CSV Import
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your monthly savings target, track custom aims, or bulk-import bank statements.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenToolsDrawer}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Upload className="h-3.5 w-3.5" />
            Open Import &amp; Simulator Drawer
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {scopedTrackers.map((tr) => {
            const pct = Math.min(100, Math.round((tr.currentAmount / tr.targetAmount) * 100));
            return (
              <div key={tr.id} className="cp-surface rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-slate-900">{tr.title}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteTracker(tr.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Delete ${tr.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="tabular-nums mt-2 text-lg font-extrabold text-slate-900">
                  {fmt(tr.currentAmount)}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    / {fmt(tr.targetAmount)}
                  </span>
                </p>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={onOpenCustomize}
            className="flex min-h-[120px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 p-5 text-xs font-semibold text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600"
          >
            <Target className="mb-1.5 h-5 w-5" />
            + Add New Goal Tracker
          </button>
        </div>
      </div>
    );
  }

  /* ==================== OVERVIEW (SCANNABLE BENTO HIERARCHY) ==================== */
  const overviewTabs: {
    id: OverviewTab;
    label: string;
    count: number;
    icon: typeof Receipt;
    alert?: boolean;
  }[] = [
    { id: 'activity', label: 'Recent Activity', count: scopedTransactions.length, icon: Receipt },
    {
      id: 'accounts',
      label: 'Accounts & Cards',
      count: summary.bankSummaries.length + summary.cardSummaries.length,
      icon: CreditCard,
    },
    {
      id: 'deadlines',
      label: 'Deadlines',
      count: scopedDebts.filter((d) => d.status === 'open').length,
      icon: Scale,
      alert: upcomingDueStats.overdueCount > 0,
    },
    { id: 'bills', label: 'Bills & Subs', count: scopedBills.length, icon: CalendarClock },
    { id: 'investments', label: 'Investments', count: scopedAssets.length, icon: Coins },
    { id: 'income', label: 'Income & Control', count: scopedIncomes.length, icon: Briefcase },
  ];

  return (
    <div className="space-y-5">
      {/* ==================== ROW 1: 4-CARD HIGH-CONTRAST KPI STRIP ==================== */}
      <section aria-label="Key financial metrics" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Net Worth */}
        <div className="cp-surface cp-surface-hover rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Wallet className="h-3.5 w-3.5 text-indigo-600" />
              Net Worth ({currency})
            </span>
            <button
              type="button"
              onClick={onOpenAddCurrency}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
              title="Add or switch currencies"
            >
              <Globe2 className="h-2.5 w-2.5" />
              {enabledCurrencies.length} FX
            </button>
          </div>
          <p className="font-display tabular-nums mt-2.5 text-2xl font-extrabold tracking-tight text-slate-950">
            {fmt(summary.totalNetWorth)}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="tabular-nums font-medium text-emerald-700">
              All FX: ≈ {fmt(mc.combinedNetWorthInActive)}
            </span>
            <button
              type="button"
              onClick={() => setOverviewTab('accounts')}
              className="font-semibold text-slate-500 hover:text-indigo-600"
            >
              Breakdown →
            </button>
          </div>
        </div>

        {/* KPI 2: Monthly Income */}
        <div className="cp-surface cp-surface-hover rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
              Monthly Income
            </span>
            <span
              className={`tabular-nums rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                savingsRatePct >= 20
                  ? 'bg-emerald-50 text-emerald-700'
                  : savingsRatePct >= 0
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {savingsRatePct}% saved
            </span>
          </div>
          <p className="font-display tabular-nums mt-2.5 text-2xl font-extrabold tracking-tight text-slate-950">
            {fmt(summary.monthlyIncome)}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="tabular-nums">
              {scopedIncomes.length} active {scopedIncomes.length === 1 ? 'stream' : 'streams'}
            </span>
            <button
              type="button"
              onClick={() => setOverviewTab('income')}
              className="font-semibold text-slate-500 hover:text-indigo-600"
            >
              Manage →
            </button>
          </div>
        </div>

        {/* KPI 3: Monthly Spend */}
        <div className="cp-surface cp-surface-hover rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <ArrowDownRight className="h-3.5 w-3.5 text-slate-600" />
              Monthly Spend
            </span>
            <span
              className={`tabular-nums rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                summary.safeToSpend >= 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {summary.safeToSpend >= 0
                ? `Safe: ${fmt(summary.safeToSpend)}`
                : `Over: ${fmt(Math.abs(summary.safeToSpend))}`}
            </span>
          </div>
          <p className="font-display tabular-nums mt-2.5 text-2xl font-extrabold tracking-tight text-slate-950">
            {fmt(summary.totalSpent)}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="tabular-nums">
              Goal: {fmt(settings.savingsTarget)}
            </span>
            <button
              type="button"
              onClick={onOpenToolsDrawer}
              className="font-semibold text-slate-500 hover:text-indigo-600"
            >
              Simulate →
            </button>
          </div>
        </div>

        {/* KPI 4: Upcoming Due in 7 Days */}
        <button
          type="button"
          onClick={() => setOverviewTab('deadlines')}
          className={`cp-surface cp-surface-hover rounded-2xl p-5 text-left ${
            upcomingDueStats.overdueCount > 0 ? 'border-rose-200' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <CalendarClock
                className={`h-3.5 w-3.5 ${
                  upcomingDueStats.overdueCount > 0
                    ? 'text-rose-600'
                    : upcomingDueStats.dueSoonCount > 0
                    ? 'text-amber-600'
                    : 'text-emerald-600'
                }`}
              />
              Upcoming Due (7d)
            </span>
            {upcomingDueStats.overdueCount > 0 ? (
              <span className="tabular-nums rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                {upcomingDueStats.overdueCount} overdue
              </span>
            ) : upcomingDueStats.dueSoonCount > 0 ? (
              <span className="tabular-nums rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                {upcomingDueStats.dueSoonCount} due soon
              </span>
            ) : (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                All clear
              </span>
            )}
          </div>
          <p className="font-display tabular-nums mt-2.5 text-2xl font-extrabold tracking-tight text-slate-950">
            {fmt(upcomingDueStats.totalDue7d)}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="tabular-nums">
              Payables: {fmt(summary.totalPayablesOpen)}
            </span>
            <span className="font-semibold text-indigo-600">Review →</span>
          </div>
        </button>
      </section>

      {/* ==================== ROW 2: NORA AI COMMAND BAR + VISUALS ==================== */}
      <section className="cp-surface rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <form onSubmit={handleNoraCommandSubmit} className="flex flex-1 items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-2xs">
              <Bot className="h-4 w-4" />
            </div>
            <input
              type="text"
              value={noraCommand}
              onChange={(e) => setNoraCommand(e.target.value)}
              placeholder={`Ask Nora AI or log spend (e.g., "Spent 65 ${currency} at Carrefour" or "Where is all my money?")`}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={isSendingNora || !noraCommand.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask Nora</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: "Where's my money?", prompt: `Where is all my ${currency} money right now?` },
              {
                label: 'Control leaks',
                prompt: `Where am I overspending in ${currency} and how can I control it?`,
              },
              {
                label: '50/30/20 & goals',
                prompt: `Give me my 50/30/20 breakdown, emergency fund status, and goal plan in ${currency}.`,
              },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={isSendingNora}
                onClick={() => onSendNoraMessage(chip.prompt)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700"
              >
                <Sparkles className="h-3 w-3 text-indigo-500" />
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {vf.budgetHealth && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Monthly Spend vs Budget Bar Chart */}
          <div className="cp-surface rounded-2xl p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Monthly Spend vs Budget
                </h2>
                <p className="text-xs text-slate-500">
                  Click any category bar to filter Recent Activity
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-indigo-600" />
                  Spent
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-200" />
                  Budget
                </span>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <div className="tabular-nums flex h-44 flex-col justify-between text-right text-[10px] font-medium text-slate-400">
                {yAxisSteps.map((val, idx) => (
                  <span key={idx}>{privacyMasked ? '••' : compactAxis(val)}</span>
                ))}
              </div>

              <div className="relative flex h-44 flex-1 items-end justify-around gap-2 border-b border-slate-200/80 pb-0.5">
                {chartCategories.map((c) => {
                  const spentH = Math.max(4, Math.round((c.spent / maxCategorySpend) * 100));
                  const budgetH = Math.max(4, Math.round((c.limit / maxCategorySpend) * 100));
                  const over = c.limit > 0 && c.spent > c.limit;
                  const active = selectedCategory === c.category;
                  return (
                    <button
                      key={c.category}
                      type="button"
                      onClick={() => {
                        onSelectCategory(active ? null : c.category);
                        setOverviewTab('activity');
                      }}
                      className={`group flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-t-lg px-1 transition ${
                        active ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                      }`}
                      title={`${c.category}: Spent ${fmt(c.spent)} / Budget ${fmt(c.limit)}`}
                    >
                      <div className="flex h-36 w-full max-w-[34px] items-end justify-center gap-1">
                        <div
                          className="w-3 rounded-t-md bg-slate-200/90 transition-all"
                          style={{ height: `${Math.min(100, budgetH)}%` }}
                        />
                        <div
                          className={`w-3 rounded-t-md transition-all ${
                            over ? 'bg-rose-500' : 'bg-indigo-600'
                          }`}
                          style={{ height: `${Math.min(100, spentH)}%` }}
                        />
                      </div>
                      <span className="max-w-[58px] truncate text-[10px] font-medium text-slate-600">
                        {c.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Category Allocation Donut */}
          <div className="cp-surface flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Category Breakdown
              </h2>
              <p className="text-xs text-slate-500">Share of {currency} monthly spend</p>
            </div>

            {donutSegments.length === 0 ? (
              <div className="flex flex-1 items-center justify-center py-10 text-xs text-slate-400">
                Add expenses to visualize category share.
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
                <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                  <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
                    <circle
                      cx="70"
                      cy="70"
                      r={donutRadius}
                      fill="none"
                      stroke="#F1F5F9"
                      strokeWidth="16"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.category}
                        cx="70"
                        cy="70"
                        r={donutRadius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="16"
                        strokeDasharray={seg.strokeDasharray}
                        strokeDashoffset={seg.strokeDashoffset}
                        strokeLinecap="round"
                      />
                    ))}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-medium text-slate-400">Total</span>
                    <span className="font-display tabular-nums text-xs font-extrabold text-slate-900">
                      {fmt(donutTotal)}
                    </span>
                  </div>
                </div>

                <div className="w-full flex-1 space-y-2">
                  {donutSegments.slice(0, 5).map((seg) => (
                    <button
                      key={seg.category}
                      type="button"
                      onClick={() => {
                        onSelectCategory(selectedCategory === seg.category ? null : seg.category);
                        setOverviewTab('activity');
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition hover:bg-slate-50"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="truncate font-medium text-slate-700">{seg.category}</span>
                      </span>
                      <span className="tabular-nums shrink-0 font-semibold text-slate-900">
                        {seg.pct}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ==================== ROW 3: SCANNABLE TABBED MODULES ==================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2.5">
          <div
            className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto"
            role="tablist"
            aria-label="Workspace modules"
          >
            {overviewTabs.map((t) => {
              const Icon = t.icon;
              const active = overviewTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setOverviewTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                  <span
                    className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      t.alert
                        ? 'bg-rose-500 text-white'
                        : active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenToolsDrawer}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>CSV &amp; Simulator</span>
          </button>
        </div>

        {/* Active Tab Content */}
        {overviewTab === 'activity' && recentActivityCard}

        {overviewTab === 'accounts' && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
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

        {overviewTab === 'deadlines' && (
          <PayablesReceivablesPanel
            currency={currency}
            enabledCurrencies={enabledCurrencies}
            debts={debts}
            totalReceivables={summary.totalReceivablesOpen}
            totalPayables={summary.totalPayablesOpen}
            canHide={false}
            onHide={() => onToggleFeature('payables')}
            onAddDebt={onAddDebt}
            onToggleDebtStatus={onToggleDebtStatus}
            onDeleteDebt={onDeleteDebt}
          />
        )}

        {overviewTab === 'bills' && (
          <BillsPanel
            currency={currency}
            enabledCurrencies={enabledCurrencies}
            bills={bills}
            onAddBill={onAddBill}
            onRecordBillPaid={onRecordBillPaid}
            onDeleteBill={onDeleteBill}
          />
        )}

        {overviewTab === 'investments' && (
          <InvestmentSection
            currency={currency}
            enabledCurrencies={enabledCurrencies}
            showAllCurrencies={showAllCurrencies}
            assets={assets}
            assetCategories={assetCategories}
            multiCurrency={mc}
            canHide={false}
            onHide={() => onToggleFeature('assets')}
            onAddCategory={onAddAssetCategory}
            onAddAsset={onAddAsset}
            onUpdateAsset={onUpdateAsset}
            onDeleteAsset={onDeleteAsset}
          />
        )}

        {overviewTab === 'income' && (
          <div className="space-y-5">
            <IncomeSourcesPanel
              currency={currency}
              enabledCurrencies={enabledCurrencies}
              showAllCurrencies={showAllCurrencies}
              incomes={incomes}
              incomeCategories={incomeCategories}
              multiCurrency={mc}
              canHide={false}
              onHide={() => onToggleFeature('incomeSources')}
              onAddCategory={onAddIncomeCategory}
              onAddIncome={onAddIncomeSource}
              onUpdateIncome={onUpdateIncomeSource}
              onDeleteIncome={onDeleteIncomeSource}
            />

            {/* Spending Control Signals */}
            <section className="cp-surface rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-indigo-600" />
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Automated Control Signals
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateView('goals')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  View All Goals
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {summary.controlAlerts.map((alert, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                      alert.severity === 'high'
                        ? 'border-rose-200 bg-rose-50/70 text-rose-900'
                        : alert.severity === 'medium'
                        ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                        : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                    }`}
                  >
                    {alert.severity === 'good' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          alert.severity === 'high' ? 'text-rose-600' : 'text-amber-600'
                        }`}
                      />
                    )}
                    <div>
                      <p className="font-semibold">{alert.title}</p>
                      <p className="mt-0.5 text-[11px] opacity-90">{alert.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
