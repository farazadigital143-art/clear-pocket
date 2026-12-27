import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Bot,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  FileSpreadsheet,
  Globe2,
  Pencil,
  Plus,
  Receipt,
  Scale,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  PAYMENT_SOURCES,
  formatCurrency,
  getCurrentYearMonth,
  getCurrencyMeta,
  getDaysUntilDueDay,
  getDeadlineInfo,
  type AssetHoldingRecord,
  type AssistantMessageRecord,
  type BankAccountType,
  type BankSummary,
  type BillFrequency,
  type BudgetMap,
  type CardSummary,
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
import { FinancialStatements } from './FinancialStatements';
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
  | 'statements'
  | 'subscription'
  | 'admin'
  | 'nora';

type OverviewTab =
  | 'activity'
  | 'accounts'
  | 'deadlines'
  | 'bills'
  | 'investments'
  | 'goals'
  | 'income';

interface DashboardProps {
  activeView: NavView;
  showAllCurrencies: boolean;
  enabledCurrencies: string[];
  privacyMasked: boolean;
  onOpenAddCurrency: () => void;
  onRemoveCurrency: (code: string) => Promise<void>;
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
  allBankSummaries: BankSummary[];
  allCardSummaries: CardSummary[];
  messages: AssistantMessageRecord[];
  isSendingNora: boolean;
  existingTransactionIds: Set<string>;
  expenseCategories: string[];
  incomeCategories: string[];
  assetCategories: string[];
  bankAccountTypes: string[];
  billTypes: string[];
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
  onUpdateBudgets: (budgets: BudgetMap) => Promise<void>;
  onAddExpenseCategory: (name: string) => Promise<void>;
  onRenameCategory: (
    kind: 'expense' | 'income' | 'asset',
    oldName: string,
    newName: string
  ) => Promise<void>;
  onDeleteCategory: (kind: 'expense' | 'income' | 'asset', name: string) => Promise<void>;
  onAddIncomeCategory: (name: string) => Promise<void>;
  onAddIncomeSubCategory: (name: string) => Promise<void>;
  onAddIncomeSource: (data: {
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
  }) => Promise<void>;
  onUpdateIncomeSource: (
    id: string,
    updates: {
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
    }
  ) => Promise<void>;
  onMarkIncomeReceived: (inc: IncomeSourceRecord, received: boolean) => Promise<void>;
  onDeleteIncomeSource: (id: string) => Promise<void>;
  onAddAssetCategory: (name: string) => Promise<void>;
  onAddAssetSubCategory: (name: string) => Promise<void>;
  onAddAsset: (data: {
    name: string;
    assetType: string;
    subCategory?: string;
    quantity: string;
    weightGrams: number;
    karat: string;
    value: number;
    purchasePrice: number;
    purchaseDate: string;
    monthlyRevenue: number;
    monthlyExpense: number;
    shareRatio: number;
    dividendDueDate?: string;
    dividendBooked?: boolean;
    profitBooked?: boolean;
    currency: Currency;
    note: string;
  }) => Promise<void>;
  onUpdateAsset: (
    id: string,
    updates: Partial<Omit<AssetHoldingRecord, 'id' | 'ownerId' | 'createdAtMs'>>
  ) => Promise<void>;
  onDeleteAsset: (id: string) => Promise<void>;
  onAddBankAccountType: (name: string) => Promise<void>;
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
  onPayCardBalance: (
    card: CardSummary,
    payment: { paymentSource: PaymentSource; accountId?: string; accountName?: string }
  ) => Promise<void>;
  onAddBillType: (name: string) => Promise<void>;
  onAddBill: (data: {
    name: string;
    billType: string;
    amount: number;
    currency: Currency;
    frequency: BillFrequency;
    nextDueDate: string;
    paymentSource: PaymentSource;
    paymentAccountId?: string;
    paymentAccountName?: string;
  }) => Promise<void>;
  onUpdateBill: (
    id: string,
    updates: {
      name: string;
      billType: string;
      amount: number;
      currency: Currency;
      frequency: BillFrequency;
      nextDueDate: string;
      paymentSource: PaymentSource;
      paymentAccountId?: string;
      paymentAccountName?: string;
    }
  ) => Promise<void>;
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
  onToggleDebtStatus: (
    debt: DebtLedgerRecord,
    settlement?: {
      paymentSource: PaymentSource;
      accountId?: string;
      accountName?: string;
    }
  ) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
  onAddTracker: (data: {
    title: string;
    currentAmount: number;
    targetAmount: number;
    currency: Currency;
  }) => Promise<void>;
  onUpdateTracker: (
    id: string,
    updates: { title: string; currentAmount: number; targetAmount: number; currency: Currency }
  ) => Promise<void>;
  onDeleteTracker: (id: string) => Promise<void>;
  onToggleFeature: (key: FeatureKey) => Promise<void>;
  onOpenCustomize: () => void;
  onUpdateSavingsTarget: (target: number) => Promise<void>;
  onImportCsvText: (csvText: string) => Promise<void>;
  onSendNoraMessage: (text: string) => Promise<void>;
  onAskNoraSavingsPlan: () => Promise<void>;
  hasSampleData?: boolean;
  onClearSampleData?: () => Promise<void>;
  onResetWorkspaceData?: () => Promise<void>;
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
  onRemoveCurrency,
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
  allBankSummaries,
  allCardSummaries,
  isSendingNora,
  expenseCategories,
  incomeCategories,
  assetCategories,
  bankAccountTypes,
  billTypes,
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
  onUpdateBudgets,
  onAddExpenseCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddIncomeCategory,
  onAddIncomeSubCategory,
  onAddIncomeSource,
  onUpdateIncomeSource,
  onMarkIncomeReceived,
  onDeleteIncomeSource,
  onAddAssetCategory,
  onAddAssetSubCategory,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
  onAddBankAccountType,
  onAddBank,
  onUpdateBank,
  onDeleteBank,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onPayCardBalance,
  onAddBillType,
  onAddBill,
  onUpdateBill,
  onRecordBillPaid,
  onDeleteBill,
  onAddDebt,
  onToggleDebtStatus,
  onDeleteDebt,
  onAddTracker,
  onUpdateTracker,
  onDeleteTracker,
  onToggleFeature,
  onSendNoraMessage,
  hasSampleData,
  onClearSampleData,
  onResetWorkspaceData,
}: DashboardProps) {
  const [overviewTab, setOverviewTab] = useState<OverviewTab>('activity');
  const [noraCommand, setNoraCommand] = useState('');
  const [pieMode, setPieMode] = useState<'expense' | 'income'>('expense');

  // Functional Modals for Dashboard "Manage →" (Income) & "Set Budgets" (#1)
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showBudgetEditor, setShowBudgetEditor] = useState(false);
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});
  const [newBudgetCat, setNewBudgetCat] = useState('');
  const [newBudgetAmt, setNewBudgetAmt] = useState('');
  const [savingBudgets, setSavingBudgets] = useState(false);

  // Dashboard Insights settlement confirmation state (#8, #13)
  const [confirmAction, setConfirmAction] = useState<
    | { type: 'debt'; debt: DebtLedgerRecord }
    | { type: 'card'; cardSummary: CardSummary }
    | null
  >(null);
  const [confirmMode, setConfirmMode] = useState<PaymentSource>('Bank');
  const [confirmAccountId, setConfirmAccountId] = useState('');

  // Per-Currency Goals form & progress editor state (#18)
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCurrency, setGoalCurrency] = useState<Currency>(settings.currency);
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('0');
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalCurrent, setEditGoalCurrent] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  const currency = settings.currency;
  const currentYM = getCurrentYearMonth();
  const mc = summary.multiCurrency;
  const vf = settings.visibleFeatures;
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

  // Multi-currency stacked rows for ALL 4 KPI cards & Cashflow (#4, #9)
  const currencyKpiRows = useMemo(() => {
    const mapByCode = new Map(mc.byCurrency.map((r) => [r.code, r]));
    return enabledCurrencies.map((code) => {
      const base = mapByCode.get(code) || {
        code,
        income: 0,
        spent: 0,
        assets: 0,
        banks: 0,
        cards: 0,
        receivables: 0,
        payables: 0,
        netWorth: 0,
      };
      // Compute Upcoming Due (7d) for this currency: open payables + active bills + card dues within 7d
      let due7d = 0;
      let overdueCount = 0;
      let dueSoonCount = 0;

      for (const d of debts) {
        if (d.currency !== code || d.status !== 'open' || d.kind !== 'payable') continue;
        const info = getDeadlineInfo(d.dueDate);
        if (info.daysDiff === null) continue;
        if (info.daysDiff < 0) {
          due7d += d.amount;
          overdueCount += 1;
        } else if (info.daysDiff <= 7) {
          due7d += d.amount;
          dueSoonCount += 1;
        }
      }
      for (const b of bills) {
        if (b.currency !== code || !b.active) continue;
        const info = getDeadlineInfo(b.nextDueDate);
        if (info.daysDiff === null) continue;
        if (info.daysDiff < 0) {
          due7d += b.amount;
          overdueCount += 1;
        } else if (info.daysDiff <= 7) {
          due7d += b.amount;
          dueSoonCount += 1;
        }
      }
      for (const cs of allCardSummaries) {
        if (cs.card.currency !== code || cs.totalUsed <= 0) continue;
        const info = getDaysUntilDueDay(cs.card.dueDay);
        if (info.daysDiff <= 7) {
          due7d += cs.totalUsed;
          dueSoonCount += 1;
        }
      }

      return {
        ...base,
        due7d: Math.round(due7d * 100) / 100,
        overdueCount,
        dueSoonCount,
      };
    });
  }, [enabledCurrencies, mc.byCurrency, debts, bills, allCardSummaries]);

  const totalOverdueAllFx = currencyKpiRows.reduce((s, r) => s + r.overdueCount, 0);
  const totalDueSoonAllFx = currencyKpiRows.reduce((s, r) => s + r.dueSoonCount, 0);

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
  const chartCategories = summary.categories.slice(0, 12);
  const maxCategorySpend = Math.max(
    100,
    ...chartCategories.map((c) => Math.max(c.spent, c.limit))
  );
  const yAxisSteps = [1, 0.75, 0.5, 0.25, 0].map((r) => maxCategorySpend * r);

  // Expense vs Income Category Breakdown Pie (#7)
  const pieSourceRows = useMemo(() => {
    if (pieMode === 'expense') {
      return [...summary.categories]
        .filter((c) => c.spent > 0)
        .map((c) => ({ label: c.category, value: c.spent }))
        .sort((a, b) => b.value - a.value);
    }
    const grouped = new Map<string, number>();
    for (const inc of scopedIncomes) {
      grouped.set(inc.incomeType, (grouped.get(inc.incomeType) || 0) + inc.amount);
    }
    return Array.from(grouped.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [pieMode, summary.categories, scopedIncomes]);

  const donutTotal = pieSourceRows.reduce((s, r) => s + r.value, 0);
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningFraction = 0;
  const donutSegments = pieSourceRows.map((row, i) => {
    const fraction = donutTotal > 0 ? row.value / donutTotal : 0;
    const gap = pieSourceRows.length > 1 ? 0.014 : 0;
    const arcLen = Math.max(0, (fraction - gap) * donutCircumference);
    const offset = -runningFraction * donutCircumference;
    runningFraction += fraction;
    return {
      ...row,
      pct: donutTotal > 0 ? Math.round(fraction * 100) : 0,
      color: CHART_PALETTE[i % CHART_PALETTE.length],
      strokeDasharray: `${arcLen} ${donutCircumference}`,
      strokeDashoffset: offset,
    };
  });

  // Open Payables, Open Receivables, Credit Cards Due, Recurring Bills & Expected Income for Insights Hub (#8)
  const openPayablesList = debts.filter((d) => d.status === 'open' && d.kind === 'payable');
  const openReceivablesList = debts.filter((d) => d.status === 'open' && d.kind === 'receivable');
  const dueCardsList = allCardSummaries.filter((cs) => cs.totalUsed > 0);
  const activeBillsList = bills.filter((b) => b.active);

  // Multi-currency Spend by Payment Mode line items when All currencies is active (#10)
  const multiCurrencyPaymentModes = useMemo(() => {
    const allCodes = Array.from(
      new Set([...enabledCurrencies, ...transactions.map((t) => t.currency)])
    );
    return PAYMENT_SOURCES.map((source) => {
      const matching = transactions.filter((t) => (t.paymentSource || 'Bank') === source);
      const byCurrency = allCodes.map((code) => {
        const curTxs = matching.filter((t) => t.currency === code);
        const spent = Math.round(curTxs.reduce((sum, t) => sum + Number(t.amount || 0), 0) * 100) / 100;
        return { code, spent, count: curTxs.length };
      });
      return {
        source,
        totalCount: matching.length,
        byCurrency,
      };
    });
  }, [enabledCurrencies, transactions]);

  function openBudgetEditor() {
    const drafts: Record<string, string> = {};
    for (const cat of expenseCategories) {
      drafts[cat] = String(settings.budgets[cat] ?? 0);
    }
    setBudgetDrafts(drafts);
    setShowBudgetEditor(true);
  }

  async function handleSaveBudgets(e: FormEvent) {
    e.preventDefault();
    try {
      setSavingBudgets(true);
      const nextBudgets: BudgetMap = { ...settings.budgets };
      for (const [cat, valStr] of Object.entries(budgetDrafts)) {
        const n = Number(valStr);
        if (Number.isFinite(n) && n >= 0) {
          nextBudgets[cat] = Math.round(n * 100) / 100;
        }
      }
      if (newBudgetCat.trim()) {
        const cleanCat = newBudgetCat.trim().slice(0, 40);
        await onAddExpenseCategory(cleanCat);
        const amt = Number(newBudgetAmt || 0);
        nextBudgets[cleanCat] = Number.isFinite(amt) && amt >= 0 ? Math.round(amt * 100) / 100 : 0;
        setNewBudgetCat('');
        setNewBudgetAmt('');
      }
      await onUpdateBudgets(nextBudgets);
      setShowBudgetEditor(false);
    } finally {
      setSavingBudgets(false);
    }
  }

  async function handleConfirmInsightAction() {
    if (!confirmAction) return;
    const targetCur =
      confirmAction.type === 'debt'
        ? confirmAction.debt.currency
        : confirmAction.cardSummary.card.currency;
    const banksForCur = allBankSummaries.filter((b) => b.bank.currency === targetCur);
    const cardsForCur = allCardSummaries.filter((c) => c.card.currency === targetCur);

    let accountId = '';
    let accountName = '';
    if (confirmMode === 'Bank' || confirmMode === 'Savings') {
      const bank =
        banksForCur.find((b) => b.bank.id === confirmAccountId)?.bank || banksForCur[0]?.bank;
      if (bank) {
        accountId = bank.id;
        accountName = bank.bankName;
      }
    } else if (confirmMode === 'Credit Card') {
      const card =
        cardsForCur.find((c) => c.card.id === confirmAccountId)?.card || cardsForCur[0]?.card;
      if (card) {
        accountId = card.id;
        accountName = card.name;
      }
    }

    if (confirmAction.type === 'debt') {
      await onToggleDebtStatus(confirmAction.debt, {
        paymentSource: confirmMode,
        accountId,
        accountName,
      });
    } else {
      await onPayCardBalance(confirmAction.cardSummary, {
        paymentSource: confirmMode,
        accountId,
        accountName,
      });
    }
    setConfirmAction(null);
    setConfirmAccountId('');
  }

  async function handleCreateGoal(e: FormEvent) {
    e.preventDefault();
    const title = goalTitle.trim().slice(0, 60);
    const target = Number(goalTarget);
    const current = Math.max(0, Number(goalCurrent || 0));
    if (!title || !Number.isFinite(target) || target <= 0) return;
    try {
      setSavingGoal(true);
      await onAddTracker({
        title,
        currentAmount: Math.round(current * 100) / 100,
        targetAmount: Math.round(target * 100) / 100,
        currency: goalCurrency,
      });
      setGoalTitle('');
      setGoalTarget('');
      setGoalCurrent('0');
      setShowGoalForm(false);
    } finally {
      setSavingGoal(false);
    }
  }

  async function handleSaveGoalProgress(tr: CustomTrackerRecord) {
    const nextAmt = Math.max(0, Number(editGoalCurrent || 0));
    await onUpdateTracker(tr.id, {
      title: tr.title,
      currentAmount: Math.round(nextAmt * 100) / 100,
      targetAmount: tr.targetAmount,
      currency: tr.currency,
    });
    setEditingGoalId(null);
    setEditGoalCurrent('');
  }

  async function handleNoraCommandSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = noraCommand.trim();
    if (!cleaned || isSendingNora) return;
    setNoraCommand('');
    await onSendNoraMessage(cleaned);
  }

  /* ==================== REUSABLE PER-CURRENCY GOALS SECTION (#18) ==================== */
  const goalsByCurrency = useMemo(() => {
    const codes = Array.from(
      new Set([...enabledCurrencies, ...trackers.map((t) => t.currency)])
    );
    return codes.map((code) => ({
      code,
      items: trackers.filter((t) => t.currency === code),
    }));
  }, [enabledCurrencies, trackers]);

  const goalsSection = (
    <section className="space-y-4">
      <div className="cp-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Financial Goals by Currency
            </h2>
            <p className="text-xs text-slate-500">
              Track aims under each currency and see whether each goal is Achieved or In Progress.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setGoalCurrency(currency);
              setShowGoalForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {showGoalForm ? 'Close' : 'Add Goal'}
          </button>
          <button
            type="button"
            onClick={onOpenToolsDrawer}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            CSV &amp; Simulator
          </button>
        </div>
      </div>

      {showGoalForm && (
        <form
          onSubmit={handleCreateGoal}
          className="cp-surface grid grid-cols-1 gap-2.5 rounded-2xl border-indigo-200 bg-indigo-50/30 p-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[10px] font-semibold text-slate-600">Currency</label>
            <select
              value={goalCurrency}
              onChange={(e) => setGoalCurrency(e.target.value as Currency)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold"
            >
              {enabledCurrencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block text-[10px] font-semibold text-slate-600">Goal Name</label>
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              maxLength={60}
              placeholder="e.g., Emergency Fund, Gold 100g, Villa Downpayment"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[10px] font-semibold text-slate-600">
              Saved So Far
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={goalCurrent}
              onChange={(e) => setGoalCurrent(e.target.value)}
              className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[10px] font-semibold text-slate-600">
              Target ({goalCurrency})
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="50000"
              className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              required
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={savingGoal}
              className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {savingGoal ? 'Saving...' : 'Save Goal'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {goalsByCurrency.map(({ code, items }) => {
          const achievedCount = items.filter((g) => g.currentAmount >= g.targetAmount).length;
          return (
            <div key={code} className="cp-surface rounded-2xl p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                    {code}
                  </span>
                  <span className="text-xs font-semibold text-slate-700">
                    {items.length} {items.length === 1 ? 'Goal' : 'Goals'}
                  </span>
                  {items.length > 0 && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {achievedCount}/{items.length} Achieved
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGoalCurrency(code);
                    setShowGoalForm(true);
                  }}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  + Add {code} Goal
                </button>
              </div>

              {items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-4 text-center text-xs text-slate-400">
                  No {code} goals yet. Click &ldquo;+ Add {code} Goal&rdquo; to set a savings or wealth target.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {items.map((tr) => {
                    const achieved = tr.currentAmount >= tr.targetAmount;
                    const pct = Math.min(
                      100,
                      Math.round((tr.currentAmount / Math.max(1, tr.targetAmount)) * 100)
                    );
                    const remaining = Math.max(0, tr.targetAmount - tr.currentAmount);
                    return (
                      <div
                        key={tr.id}
                        className={`rounded-xl border p-4 ${
                          achieved
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : 'border-slate-200 bg-slate-50/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">{tr.title}</p>
                            <span
                              className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                achieved
                                  ? 'bg-emerald-600 text-white'
                                  : pct >= 50
                                  ? 'bg-indigo-100 text-indigo-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {achieved ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  Achieved
                                </>
                              ) : pct >= 50 ? (
                                `In Progress · ${pct}%`
                              ) : (
                                `Not Yet Achieved · ${pct}%`
                              )}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGoalId(tr.id);
                                setEditGoalCurrent(String(tr.currentAmount));
                              }}
                              className="rounded-lg p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                              title="Update saved progress"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTracker(tr.id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Delete ${tr.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="font-display tabular-nums mt-3 text-base font-extrabold text-slate-900">
                          {fmt(tr.currentAmount, tr.currency)}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            / {fmt(tr.targetAmount, tr.currency)}
                          </span>
                        </p>

                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                          <div
                            className={`h-full rounded-full transition-all ${
                              achieved ? 'bg-emerald-600' : 'bg-indigo-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <p className="tabular-nums mt-1.5 text-[11px] text-slate-500">
                          {achieved
                            ? 'Goal target reached!'
                            : `${fmt(remaining, tr.currency)} remaining to achieve`}
                        </p>

                        {editingGoalId === tr.id && (
                          <div className="mt-2.5 flex items-center gap-1.5">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={editGoalCurrent}
                              onChange={(e) => setEditGoalCurrent(e.target.value)}
                              className="tabular-nums flex-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs"
                              placeholder="Updated saved amount"
                            />
                            <button
                              type="button"
                              onClick={() => void handleSaveGoalProgress(tr)}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingGoalId(null)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-500"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );

  /* ==================== REUSABLE RECENT ACTIVITY TABLE ==================== */
  const recentActivityCard = (
    <section className="cp-surface rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900">
            Recent Expense Activity{' '}
            <span className="tabular-nums font-normal text-slate-400">
              ({scopedTransactions.length})
            </span>
          </h3>
          <p className="text-xs text-slate-500">
            {selectedCategory || selectedPaymentSource
              ? `Filtered by ${[selectedCategory, selectedPaymentSource].filter(Boolean).join(' · ')}`
              : `Latest ${showAllCurrencies ? 'multi-currency' : currency} expenses across banks, debit/credit cards & cash`}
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
            Quick Add Exp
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
        hasSampleData={hasSampleData}
        onOpenAuth={onOpenAuth}
        onSignOut={onSignOut}
        onUpdateProfileDetails={onUpdateProfileDetails}
        onSendPasswordReset={onSendPasswordReset}
        onClearSampleData={onClearSampleData}
        onResetWorkspaceData={onResetWorkspaceData}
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

  if (activeView === 'statements') {
    return (
      <FinancialStatements
        currency={currency}
        enabledCurrencies={enabledCurrencies}
        privacyMasked={privacyMasked}
        transactions={transactions}
        incomes={incomes}
        assets={assets}
        debts={debts}
        allBankSummaries={allBankSummaries}
        allCardSummaries={allCardSummaries}
      />
    );
  }

  /* ==================== CASHFLOW VIEW WITH SINGLE-LINE MULTI-CURRENCY STRIP (#9) ==================== */
  if (activeView === 'expenses' || activeView === 'income') {
    return (
      <div className="space-y-5">
        {/* Single-Line Multi-Currency Cashflow Strip + Add/Remove Currency */}
        <section className="cp-surface rounded-2xl p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Multi-Currency Cashflow Summary
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenAddCurrency}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add / Remove Currency
            </button>
          </div>
          <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1">
            {currencyKpiRows.map((row) => {
              const net = row.income - row.spent;
              return (
                <div
                  key={row.code}
                  className="inline-flex shrink-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {row.code}
                  </span>
                  <span className="tabular-nums font-semibold text-emerald-700">
                    +{fmt(row.income, row.code)}
                  </span>
                  <span className="text-slate-300">/</span>
                  <span className="tabular-nums font-semibold text-slate-800">
                    −{fmt(row.spent, row.code)}
                  </span>
                  <span
                    className={`tabular-nums rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      net >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    Net {net >= 0 ? '+' : ''}
                    {fmt(net, row.code)}
                  </span>
                  {enabledCurrencies.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void onRemoveCurrency(row.code)}
                      title={`Remove ${row.code}`}
                      aria-label={`Remove ${row.code}`}
                      className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <IncomeSourcesPanel
          currency={currency}
          enabledCurrencies={enabledCurrencies}
          showAllCurrencies={showAllCurrencies}
          incomes={incomes}
          incomeCategories={incomeCategories}
          customSubCategories={settings.customIncomeSubCategories || []}
          bankAccountTypes={bankAccountTypes}
          bankSummaries={allBankSummaries}
          multiCurrency={mc}
          canHide={false}
          onHide={() => onToggleFeature('incomeSources')}
          onAddCategory={onAddIncomeCategory}
          onRenameCategory={(oldN, newN) => onRenameCategory('income', oldN, newN)}
          onDeleteCategory={(name) => onDeleteCategory('income', name)}
          onAddSubCategory={onAddIncomeSubCategory}
          onQuickAddBank={onAddBank}
          onAddIncome={onAddIncomeSource}
          onUpdateIncome={onUpdateIncomeSource}
          onMarkIncomeReceived={onMarkIncomeReceived}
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
            showAllCurrencies={showAllCurrencies}
            accountTypes={bankAccountTypes}
            bankSummaries={showAllCurrencies ? allBankSummaries : summary.bankSummaries}
            onAddAccountType={onAddBankAccountType}
            onAddBank={onAddBank}
            onUpdateBank={onUpdateBank}
            onDeleteBank={onDeleteBank}
          />
          <CreditCardsPanel
            currency={currency}
            enabledCurrencies={enabledCurrencies}
            showAllCurrencies={showAllCurrencies}
            cardSummaries={showAllCurrencies ? allCardSummaries : summary.cardSummaries}
            onAddCard={onAddCard}
            onUpdateCard={onUpdateCard}
            onDeleteCard={onDeleteCard}
          />
        </div>
        <section className="cp-surface rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Spend by Payment Mode ({showAllCurrencies ? 'All Currencies' : currency})
              </h3>
              <p className="text-xs text-slate-500">
                {showAllCurrencies
                  ? 'Line-item breakdown across every enabled currency — click a mode to filter transactions'
                  : 'Click a payment mode to filter your transactions'}
              </p>
            </div>
            {selectedPaymentSource && (
              <button
                type="button"
                onClick={() => onSelectPaymentSource(null)}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
              >
                Clear Filter ({selectedPaymentSource})
              </button>
            )}
          </div>

          {showAllCurrencies ? (
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white">
              {multiCurrencyPaymentModes.map((row) => {
                const active = selectedPaymentSource === row.source;
                const nonZero = row.byCurrency.filter((c) => c.spent > 0);
                const displayRows = nonZero.length > 0 ? nonZero : row.byCurrency;
                return (
                  <button
                    key={row.source}
                    type="button"
                    onClick={() => onSelectPaymentSource(active ? null : row.source)}
                    className={`flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition first:rounded-t-xl last:rounded-b-xl ${
                      active ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-2 w-2 rounded-full ${
                          row.totalCount > 0 ? 'bg-indigo-600' : 'bg-slate-300'
                        }`}
                      />
                      <span className="text-xs font-bold text-slate-900">{row.source}</span>
                      <span className="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {row.totalCount} tx
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {displayRows.map((c) => (
                        <span
                          key={c.code}
                          className={`tabular-nums inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                            c.spent > 0
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          <span className="text-[10px] font-semibold opacity-75">{c.code}</span>
                          <span>{fmt(c.spent, c.code)}</span>
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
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
          )}
        </section>
      </div>
    );
  }

  if (activeView === 'payables') {
    return (
      <PayablesReceivablesPanel
        currency={currency}
        enabledCurrencies={enabledCurrencies}
        showAllCurrencies={showAllCurrencies}
        debts={debts}
        bankSummaries={allBankSummaries}
        cardSummaries={allCardSummaries}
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
        showAllCurrencies={showAllCurrencies}
        billTypes={billTypes}
        bills={bills}
        bankSummaries={allBankSummaries}
        cardSummaries={allCardSummaries}
        onAddBillType={onAddBillType}
        onAddBill={onAddBill}
        onUpdateBill={onUpdateBill}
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
        customSubCategories={settings.customAssetSubCategories || []}
        multiCurrency={mc}
        canHide={false}
        onHide={() => onToggleFeature('assets')}
        onAddCategory={onAddAssetCategory}
        onRenameCategory={(oldN, newN) => onRenameCategory('asset', oldN, newN)}
        onDeleteCategory={(name) => onDeleteCategory('asset', name)}
        onAddSubCategory={onAddAssetSubCategory}
        onAddAsset={onAddAsset}
        onUpdateAsset={onUpdateAsset}
        onDeleteAsset={onDeleteAsset}
      />
    );
  }

  if (activeView === 'goals') {
    return goalsSection;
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
      count: showAllCurrencies
        ? allBankSummaries.length + allCardSummaries.length
        : summary.bankSummaries.length + summary.cardSummaries.length,
      icon: CreditCard,
    },
    {
      id: 'deadlines',
      label: 'Deadlines',
      count: scopedDebts.filter((d) => d.status === 'open').length,
      icon: Scale,
      alert: totalOverdueAllFx > 0,
    },
    { id: 'bills', label: 'Bills & Subs', count: scopedBills.length, icon: CalendarClock },
    { id: 'investments', label: 'Investments', count: scopedAssets.length, icon: Coins },
    { id: 'goals', label: 'Goals', count: trackers.length, icon: Target },
    { id: 'income', label: 'Income', count: scopedIncomes.length, icon: Briefcase },
  ];

  const confirmTargetCur =
    confirmAction?.type === 'debt'
      ? confirmAction.debt.currency
      : confirmAction?.cardSummary.card.currency || currency;
  const confirmBanks = allBankSummaries.filter((b) => b.bank.currency === confirmTargetCur);
  const confirmCards = allCardSummaries.filter((c) => c.card.currency === confirmTargetCur);

  return (
    <div className="space-y-5">
      {/* ==================== ROW 1: MULTI-CURRENCY STACKED 4-CARD KPI STRIP (#4) ==================== */}
      <section aria-label="Key financial metrics" className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-500">
            Showing live multi-currency totals across{' '}
            <span className="font-bold text-slate-800">{enabledCurrencies.join(', ')}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateView('statements')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700"
            >
              <FileSpreadsheet className="h-3 w-3 text-indigo-600" />
              Balance Sheet &amp; P&amp;L →
            </button>
            <button
              type="button"
              onClick={onOpenAddCurrency}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-600 shadow-2xs hover:border-indigo-300 hover:bg-indigo-50/50"
            >
              <Globe2 className="h-3 w-3" />
              Add / Remove Currencies
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* KPI 1: Net Worth (Multi-Currency Stacked) */}
          <div className="cp-surface cp-surface-hover rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Wallet className="h-3.5 w-3.5 text-indigo-600" />
                Net Worth
              </span>
              <span className="tabular-nums rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                ≈ {fmt(mc.combinedNetWorthInActive)}
              </span>
            </div>
            <div className="mt-2.5 space-y-1.5">
              {currencyKpiRows.map((row, idx) => (
                <div key={row.code} className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400">{row.code}</span>
                  <span
                    className={`font-display tabular-nums font-extrabold tracking-tight ${
                      idx === 0 ? 'text-xl text-slate-950' : 'text-sm text-slate-800'
                    }`}
                  >
                    {fmt(row.netWorth, row.code)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* KPI 2: Monthly Income (Multi-Currency Stacked) */}
          <div className="cp-surface cp-surface-hover rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                Monthly Income
              </span>
              <button
                type="button"
                onClick={() => setShowIncomeModal(true)}
                className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-100"
              >
                Manage →
              </button>
            </div>
            <div className="mt-2.5 space-y-1.5">
              {currencyKpiRows.map((row, idx) => (
                <div key={row.code} className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400">{row.code}</span>
                  <span
                    className={`font-display tabular-nums font-extrabold tracking-tight ${
                      idx === 0 ? 'text-xl text-emerald-700' : 'text-sm text-emerald-700/90'
                    }`}
                  >
                    {fmt(row.income, row.code)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* KPI 3: Monthly Spend (Multi-Currency Stacked) */}
          <div className="cp-surface cp-surface-hover rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <ArrowDownRight className="h-3.5 w-3.5 text-slate-600" />
                Monthly Spend
              </span>
              <button
                type="button"
                onClick={openBudgetEditor}
                className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 transition hover:bg-indigo-100"
              >
                Set Budgets
              </button>
            </div>
            <div className="mt-2.5 space-y-1.5">
              {currencyKpiRows.map((row, idx) => (
                <div key={row.code} className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400">{row.code}</span>
                  <span
                    className={`font-display tabular-nums font-extrabold tracking-tight ${
                      idx === 0 ? 'text-xl text-slate-950' : 'text-sm text-slate-800'
                    }`}
                  >
                    {fmt(row.spent, row.code)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* KPI 4: Upcoming Due in 7 Days (Multi-Currency Stacked) */}
          <button
            type="button"
            onClick={() => setOverviewTab('deadlines')}
            className={`cp-surface cp-surface-hover rounded-2xl p-4 text-left ${
              totalOverdueAllFx > 0 ? 'border-rose-200' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <CalendarClock
                  className={`h-3.5 w-3.5 ${
                    totalOverdueAllFx > 0
                      ? 'text-rose-600'
                      : totalDueSoonAllFx > 0
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                  }`}
                />
                Upcoming Due (7d)
              </span>
              {totalOverdueAllFx > 0 ? (
                <span className="tabular-nums rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                  {totalOverdueAllFx} overdue
                </span>
              ) : totalDueSoonAllFx > 0 ? (
                <span className="tabular-nums rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                  {totalDueSoonAllFx} due
                </span>
              ) : (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  All clear
                </span>
              )}
            </div>
            <div className="mt-2.5 space-y-1.5">
              {currencyKpiRows.map((row, idx) => (
                <div key={row.code} className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400">{row.code}</span>
                  <span
                    className={`font-display tabular-nums font-extrabold tracking-tight ${
                      idx === 0
                        ? row.due7d > 0
                          ? 'text-xl text-amber-700'
                          : 'text-xl text-slate-950'
                        : 'text-sm text-slate-800'
                    }`}
                  >
                    {fmt(row.due7d, row.code)}
                  </span>
                </div>
              ))}
            </div>
          </button>
        </div>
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
              placeholder={`Ask Nora AI (short answers) or log spend (e.g., "Spent 65 ${currency} at Carrefour")`}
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
              { label: "Where's my money?", prompt: `Where is all my ${currency} money?` },
              { label: 'Control leaks', prompt: `How can I control overspending in ${currency}?` },
              { label: 'Goal status', prompt: `How close am I to my ${currency} savings goal?` },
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
          {/* Monthly Spend vs Budget Bar Chart + Inline Budget Editor (#6) */}
          <div className="cp-surface rounded-2xl p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Monthly Expense Spend vs Budget ({currency})
                </h2>
                <p className="text-xs text-slate-500">
                  Set monthly category budgets or add your own custom expense categories
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openBudgetEditor}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Set Budgets
                </button>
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

          {/* Explicit Expense / Income Category Breakdown Donut (#7) */}
          <div className="cp-surface flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900">
                  {pieMode === 'expense'
                    ? 'Expense Category Breakdown'
                    : 'Income Category Breakdown'}
                </h2>
                <p className="text-xs text-slate-500">
                  {pieMode === 'expense'
                    ? `Share of ${currency} monthly expenses by category`
                    : `Share of ${currency} monthly income by category`}
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setPieMode('expense')}
                  className={`rounded-md px-2 py-1 transition ${
                    pieMode === 'expense'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Expenses
                </button>
                <button
                  type="button"
                  onClick={() => setPieMode('income')}
                  className={`rounded-md px-2 py-1 transition ${
                    pieMode === 'income'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Income
                </button>
              </div>
            </div>

            {donutSegments.length === 0 ? (
              <div className="flex flex-1 items-center justify-center py-10 text-xs text-slate-400">
                {pieMode === 'expense'
                  ? 'Add expenses to visualize expense categories.'
                  : 'Add income sources to visualize income categories.'}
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
                        key={seg.label}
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
                    <span className="text-[10px] font-medium text-slate-400">
                      {pieMode === 'expense' ? 'Expenses' : 'Income'}
                    </span>
                    <span className="font-display tabular-nums text-xs font-extrabold text-slate-900">
                      {fmt(donutTotal)}
                    </span>
                  </div>
                </div>

                <div className="w-full flex-1 space-y-2">
                  {donutSegments.slice(0, 5).map((seg) => (
                    <button
                      key={seg.label}
                      type="button"
                      onClick={() => {
                        if (pieMode === 'expense') {
                          onSelectCategory(selectedCategory === seg.label ? null : seg.label);
                          setOverviewTab('activity');
                        } else {
                          setOverviewTab('income');
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition hover:bg-slate-50"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="truncate font-medium text-slate-700">{seg.label}</span>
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

      {/* ==================== PAYMENTS, RECEIVABLES, CARD DUES & INCOME INSIGHTS (#8, #13) ==================== */}
      <section className="cp-surface rounded-2xl p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Payments to Pay &amp; Money to Receive — Action Insights
              </h2>
              <p className="text-xs text-slate-500">
                Credit cards, payables, receivables, recurring bills &amp; expected income with days left. Items stay marked <strong>Due</strong> until confirmed.
              </p>
            </div>
          </div>
          <span className="tabular-nums rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
            {dueCardsList.length + openPayablesList.length + openReceivablesList.length + activeBillsList.length} Active Dues
          </span>
        </div>

        {/* Inline Account Confirmation Strip for Dashboard Insights (#8, #13) */}
        {confirmAction && (
          <div className="mb-4 rounded-xl border-2 border-emerald-300 bg-emerald-50/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-emerald-950">
                {confirmAction.type === 'card'
                  ? `Confirm Credit Card Payment — ${confirmAction.cardSummary.card.name} (${fmt(
                      confirmAction.cardSummary.totalUsed,
                      confirmAction.cardSummary.card.currency
                    )}) paid from:`
                  : `Confirm ${
                      confirmAction.debt.kind === 'receivable' ? 'Received Into' : 'Paid From'
                    } Account — ${confirmAction.debt.personName} (${fmt(
                      confirmAction.debt.amount,
                      confirmAction.debt.currency
                    )}):`}
              </p>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
              <select
                value={confirmMode}
                onChange={(e) => {
                  setConfirmMode(e.target.value as PaymentSource);
                  setConfirmAccountId('');
                }}
                className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold sm:col-span-4"
              >
                {(confirmAction.type === 'card' ||
                (confirmAction.type === 'debt' && confirmAction.debt.kind === 'receivable')
                  ? (['Bank', 'Savings', 'Cash'] as PaymentSource[])
                  : PAYMENT_SOURCES
                ).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              {(confirmMode === 'Bank' || confirmMode === 'Savings') && (
                <select
                  value={confirmAccountId || confirmBanks[0]?.bank.id || ''}
                  onChange={(e) => setConfirmAccountId(e.target.value)}
                  className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold sm:col-span-5"
                >
                  {confirmBanks.length === 0 ? (
                    <option value="">Default {confirmTargetCur} {confirmMode}</option>
                  ) : (
                    confirmBanks.map((b) => (
                      <option key={b.bank.id} value={b.bank.id}>
                        {b.bank.bankName} ({b.bank.accountType})
                      </option>
                    ))
                  )}
                </select>
              )}

              {confirmMode === 'Credit Card' && (
                <select
                  value={confirmAccountId || confirmCards[0]?.card.id || ''}
                  onChange={(e) => setConfirmAccountId(e.target.value)}
                  className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold sm:col-span-5"
                >
                  {confirmCards.map((c) => (
                    <option key={c.card.id} value={c.card.id}>
                      {c.card.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => void handleConfirmInsightAction()}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 sm:col-span-3"
              >
                Confirm{' '}
                {confirmAction.type === 'debt' && confirmAction.debt.kind === 'receivable'
                  ? 'Received'
                  : 'Paid'}
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* LEFT: TO BE PAID (Credit Cards + Payables + Recurring Bills) */}
          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
            <p className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-rose-700">
              <span>To Be Paid (Cards, Payables &amp; Bills)</span>
              <span>{dueCardsList.length + openPayablesList.length + activeBillsList.length}</span>
            </p>
            {dueCardsList.length === 0 &&
            openPayablesList.length === 0 &&
            activeBillsList.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                No pending card payments, payables, or bills.
              </p>
            ) : (
              <div className="space-y-2">
                {dueCardsList.map((cs) => {
                  const cd = getDaysUntilDueDay(cs.card.dueDay);
                  return (
                    <div
                      key={`card-${cs.card.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200/80"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900">{cs.card.name}</span>
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            Card
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              cd.urgency === 'today' || cd.urgency === 'soon'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            Due · {cd.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Statement due on day {cs.card.dueDay}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-extrabold text-slate-900">
                          {fmt(cs.totalUsed, cs.card.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmAction({ type: 'card', cardSummary: cs });
                            setConfirmMode('Bank');
                            setConfirmAccountId('');
                          }}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-slate-800"
                        >
                          Mark Paid
                        </button>
                      </div>
                    </div>
                  );
                })}

                {openPayablesList.map((debt) => {
                  const dl = getDeadlineInfo(debt.dueDate);
                  return (
                    <div
                      key={`pay-${debt.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200/80"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900">{debt.personName}</span>
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            Payable
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              dl.urgency === 'overdue'
                                ? 'bg-rose-100 text-rose-700'
                                : dl.urgency === 'today' || dl.urgency === 'soon'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            Due · {dl.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Pay by {debt.dueDate || 'No date'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-extrabold text-slate-900">
                          {fmt(debt.amount, debt.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmAction({ type: 'debt', debt });
                            setConfirmMode('Bank');
                            setConfirmAccountId('');
                          }}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-slate-800"
                        >
                          Mark Paid
                        </button>
                      </div>
                    </div>
                  );
                })}

                {activeBillsList.slice(0, 4).map((bill) => {
                  const dl = getDeadlineInfo(bill.nextDueDate);
                  return (
                    <div
                      key={`bill-${bill.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200/80"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900">{bill.name}</span>
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            Bill
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              dl.urgency === 'overdue'
                                ? 'bg-rose-100 text-rose-700'
                                : dl.urgency === 'today' || dl.urgency === 'soon'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            Due · {dl.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {bill.paymentAccountName
                            ? `${bill.paymentSource} · ${bill.paymentAccountName}`
                            : bill.paymentSource}{' '}
                          · {bill.nextDueDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-extrabold text-slate-900">
                          {fmt(bill.amount, bill.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onRecordBillPaid(bill)}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-slate-800"
                        >
                          Mark Paid
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: TO BE RECEIVED (Receivables + Expected Monthly Income) */}
          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
            <p className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-emerald-700">
              <span>To Be Received (Receivables &amp; Income)</span>
              <span>{openReceivablesList.length + incomes.length}</span>
            </p>
            {openReceivablesList.length === 0 && incomes.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                No receivables or expected income streams yet.
              </p>
            ) : (
              <div className="space-y-2">
                {openReceivablesList.map((debt) => {
                  const dl = getDeadlineInfo(debt.dueDate);
                  return (
                    <div
                      key={`recv-${debt.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200/80"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="font-bold text-slate-900">{debt.personName}</span>
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            Receivable
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              dl.urgency === 'overdue'
                                ? 'bg-rose-100 text-rose-700'
                                : dl.urgency === 'today' || dl.urgency === 'soon'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-indigo-50 text-indigo-700'
                            }`}
                          >
                            Due · {dl.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Receive by {debt.dueDate || 'No date'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-extrabold text-emerald-700">
                          +{fmt(debt.amount, debt.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmAction({ type: 'debt', debt });
                            setConfirmMode('Bank');
                            setConfirmAccountId('');
                          }}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                        >
                          Mark Received
                        </button>
                      </div>
                    </div>
                  );
                })}

                {incomes.slice(0, 6).map((inc) => {
                  const isMarked = inc.lastReceivedMonth === currentYM;
                  const dueDay = inc.expectedDay || 1;
                  const showReminder = inc.reminderEnabled !== false && !isMarked;
                  return (
                    <div
                      key={`inc-${inc.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200/80"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900">{inc.name}</span>
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            {inc.incomeType}
                          </span>
                          {inc.subCategory && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {inc.subCategory}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isMarked
                                ? 'bg-emerald-100 text-emerald-700'
                                : showReminder
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {showReminder && <Bell className="h-2.5 w-2.5" />}
                            {isMarked
                              ? `Updated (${currentYM})`
                              : showReminder
                              ? `No update yet · Day ${dueDay}`
                              : `Expected day ${dueDay}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {inc.depositAccountName
                            ? `Into ${inc.depositAccountName}`
                            : inc.depositAccountType
                            ? `Into ${inc.depositAccountType}`
                            : 'Monthly income stream'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-extrabold text-emerald-700">
                          +{fmt(inc.amount, inc.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onMarkIncomeReceived(inc, !isMarked)}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                            isMarked
                              ? 'bg-slate-200 text-slate-700'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {isMarked ? 'Undo' : 'Mark Received'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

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
              showAllCurrencies={showAllCurrencies}
              accountTypes={bankAccountTypes}
              bankSummaries={showAllCurrencies ? allBankSummaries : summary.bankSummaries}
              onAddAccountType={onAddBankAccountType}
              onAddBank={onAddBank}
              onUpdateBank={onUpdateBank}
              onDeleteBank={onDeleteBank}
            />
            <CreditCardsPanel
              currency={currency}
              enabledCurrencies={enabledCurrencies}
              showAllCurrencies={showAllCurrencies}
              cardSummaries={showAllCurrencies ? allCardSummaries : summary.cardSummaries}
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
            showAllCurrencies={showAllCurrencies}
            debts={debts}
            bankSummaries={allBankSummaries}
            cardSummaries={allCardSummaries}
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
            showAllCurrencies={showAllCurrencies}
            billTypes={billTypes}
            bills={bills}
            bankSummaries={allBankSummaries}
            cardSummaries={allCardSummaries}
            onAddBillType={onAddBillType}
            onAddBill={onAddBill}
            onUpdateBill={onUpdateBill}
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
            customSubCategories={settings.customAssetSubCategories || []}
            multiCurrency={mc}
            canHide={false}
            onHide={() => onToggleFeature('assets')}
            onAddCategory={onAddAssetCategory}
            onRenameCategory={(oldN, newN) => onRenameCategory('asset', oldN, newN)}
            onDeleteCategory={(name) => onDeleteCategory('asset', name)}
            onAddSubCategory={onAddAssetSubCategory}
            onAddAsset={onAddAsset}
            onUpdateAsset={onUpdateAsset}
            onDeleteAsset={onDeleteAsset}
          />
        )}

        {overviewTab === 'goals' && goalsSection}

        {overviewTab === 'income' && (
          <div className="space-y-5">
            <IncomeSourcesPanel
              currency={currency}
              enabledCurrencies={enabledCurrencies}
              showAllCurrencies={showAllCurrencies}
              incomes={incomes}
              incomeCategories={incomeCategories}
              customSubCategories={settings.customIncomeSubCategories || []}
              bankAccountTypes={bankAccountTypes}
              bankSummaries={allBankSummaries}
              multiCurrency={mc}
              canHide={false}
              onHide={() => onToggleFeature('incomeSources')}
              onAddCategory={onAddIncomeCategory}
              onRenameCategory={(oldN, newN) => onRenameCategory('income', oldN, newN)}
              onDeleteCategory={(name) => onDeleteCategory('income', name)}
              onAddSubCategory={onAddIncomeSubCategory}
              onQuickAddBank={onAddBank}
              onAddIncome={onAddIncomeSource}
              onUpdateIncome={onUpdateIncomeSource}
              onMarkIncomeReceived={onMarkIncomeReceived}
              onDeleteIncome={onDeleteIncomeSource}
            />

            <section className="cp-surface rounded-2xl p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Automated Control Signals
                </h3>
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

      {/* ==================== MODAL 1: SET MONTHLY EXPENSE BUDGETS (#1) ==================== */}
      {showBudgetEditor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
          onClick={() => setShowBudgetEditor(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-950">
                  Set Monthly Expense Budgets ({currency})
                </h2>
                <p className="text-xs text-slate-500">
                  Set a monthly cap per expense category or create a new custom expense category.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBudgetEditor(false)}
                aria-label="Close budget editor"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBudgets} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                {expenseCategories.map((cat) => (
                  <div key={cat} className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5">
                    <label className="mb-1 block truncate text-[11px] font-bold text-slate-700">
                      {cat}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={budgetDrafts[cat] ?? String(settings.budgets[cat] ?? 0)}
                      onChange={(e) =>
                        setBudgetDrafts((prev) => ({ ...prev, [cat]: e.target.value }))
                      }
                      className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-500"
                    />
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5">
                <p className="mb-2 text-[11px] font-bold text-indigo-950">
                  + Add New Custom Expense Category &amp; Budget (optional)
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <input
                    type="text"
                    value={newBudgetCat}
                    onChange={(e) => setNewBudgetCat(e.target.value)}
                    maxLength={40}
                    placeholder="e.g. School Fees, Pet Care, Business Travel"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 sm:col-span-7"
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={newBudgetAmt}
                    onChange={(e) => setNewBudgetAmt(e.target.value)}
                    placeholder={`Monthly limit (${currency})`}
                    className="tabular-nums rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 sm:col-span-5"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowBudgetEditor(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBudgets}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingBudgets ? 'Saving...' : 'Save Budgets'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: MANAGE MONTHLY INCOME & REMINDERS (#1, #8) ==================== */}
      {showIncomeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
          onClick={() => setShowIncomeModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-slate-50 p-4 shadow-2xl ring-1 ring-slate-200 sm:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-950">
                  Manage Monthly Income, Business Profits &amp; Payout Reminders
                </h2>
                <p className="text-xs text-slate-500">
                  Track Salary, Interest, Business A/B profits, Hotel dividends, and get monthly update reminders.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIncomeModal(false)}
                aria-label="Close income manager"
                className="rounded-lg bg-white p-1.5 text-slate-500 shadow-2xs ring-1 ring-slate-200 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <IncomeSourcesPanel
              currency={currency}
              enabledCurrencies={enabledCurrencies}
              showAllCurrencies={showAllCurrencies}
              incomes={incomes}
              incomeCategories={incomeCategories}
              customSubCategories={settings.customIncomeSubCategories || []}
              bankAccountTypes={bankAccountTypes}
              bankSummaries={allBankSummaries}
              multiCurrency={mc}
              canHide={false}
              defaultOpenForm
              onHide={() => onToggleFeature('incomeSources')}
              onAddCategory={onAddIncomeCategory}
              onRenameCategory={(oldN, newN) => onRenameCategory('income', oldN, newN)}
              onDeleteCategory={(name) => onDeleteCategory('income', name)}
              onAddSubCategory={onAddIncomeSubCategory}
              onQuickAddBank={onAddBank}
              onAddIncome={onAddIncomeSource}
              onUpdateIncome={onUpdateIncomeSource}
              onMarkIncomeReceived={onMarkIncomeReceived}
              onDeleteIncome={onDeleteIncomeSource}
            />
          </div>
        </div>
      )}
    </div>
  );
}
