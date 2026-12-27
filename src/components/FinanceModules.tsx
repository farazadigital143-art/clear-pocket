import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Briefcase,
  Building,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  Scale,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  BANK_ACCOUNT_TYPES,
  BILL_FREQUENCIES,
  BILL_TYPES,
  DEFAULT_INCOME_SUBCATEGORIES,
  PAYMENT_SOURCES,
  formatCurrency,
  getCurrentYearMonth,
  getDaysUntilDueDay,
  getDeadlineInfo,
  getTodayIso,
  type BankAccountType,
  type BankSummary,
  type BillFrequency,
  type CardSummary,
  type Currency,
  type DebtLedgerRecord,
  type IncomeSourceRecord,
  type MultiCurrencyTotals,
  type PaymentSource,
  type RecurringBillRecord,
  type UserProfileRecord,
} from '../lib/ledger';

function CurrencyOptions({ list, current }: { list?: string[]; current: string }) {
  const codes = Array.from(new Set([current, ...(list && list.length ? list : ['AED', 'INR'])]));
  return (
    <>
      {codes.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </>
  );
}

/* ==================== 1. EDITABLE MULTIPLE INCOME SOURCES WITH SUBCATEGORIES & REMINDERS ==================== */
interface IncomeSourcesPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  showAllCurrencies: boolean;
  incomes: IncomeSourceRecord[];
  incomeCategories: string[];
  customSubCategories?: string[];
  bankAccountTypes?: string[];
  bankSummaries?: BankSummary[];
  multiCurrency: MultiCurrencyTotals;
  canHide: boolean;
  defaultOpenForm?: boolean;
  onHide: () => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
  onRenameCategory?: (oldName: string, newName: string) => Promise<void>;
  onDeleteCategory?: (name: string) => Promise<void>;
  onAddSubCategory?: (name: string) => Promise<void>;
  onQuickAddBank?: (data: {
    bankName: string;
    accountType: BankAccountType;
    openingBalance: number;
    currency: Currency;
  }) => Promise<string | null>;
  onAddIncome: (data: {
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
  onUpdateIncome: (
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
  onMarkIncomeReceived?: (inc: IncomeSourceRecord, received: boolean) => Promise<void>;
  onDeleteIncome: (id: string) => Promise<void>;
}

const INCOME_DEPOSIT_MODES: PaymentSource[] = ['Bank', 'Savings', 'Cash'];

export function IncomeSourcesPanel({
  currency,
  enabledCurrencies,
  showAllCurrencies,
  incomes,
  incomeCategories,
  customSubCategories = [],
  bankAccountTypes = BANK_ACCOUNT_TYPES,
  bankSummaries = [],
  multiCurrency,
  canHide,
  defaultOpenForm = false,
  onHide,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddSubCategory,
  onQuickAddBank,
  onAddIncome,
  onUpdateIncome,
  onMarkIncomeReceived,
  onDeleteIncome,
}: IncomeSourcesPanelProps) {
  const [showForm, setShowForm] = useState(defaultOpenForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [incomeType, setIncomeType] = useState<string>(incomeCategories[0] || 'Salary');
  const [subCategory, setSubCategory] = useState<string>('');
  const [showNewSubCat, setShowNewSubCat] = useState(false);
  const [newSubCatDraft, setNewSubCatDraft] = useState('');
  const [amount, setAmount] = useState('');
  const [incCurrency, setIncCurrency] = useState<Currency>(currency);
  const [expectedDay, setExpectedDay] = useState<string>('1');
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(true);
  const [depositMode, setDepositMode] = useState<PaymentSource>('Bank');
  const [depositBankId, setDepositBankId] = useState<string>('');
  const [showQuickBank, setShowQuickBank] = useState(false);
  const [quickBankName, setQuickBankName] = useState('');
  const [quickBankType, setQuickBankType] = useState<BankAccountType>('Salary');
  const [quickBankBal, setQuickBankBal] = useState('');
  const [quickBankError, setQuickBankError] = useState('');
  const [savingQuickBank, setSavingQuickBank] = useState(false);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatDraft, setNewCatDraft] = useState('');
  const [showManageCats, setShowManageCats] = useState(false);
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const currentYM = getCurrentYearMonth();
  const todayDay = new Date().getDate();

  useEffect(() => {
    if (!editingId) {
      setIncCurrency(currency);
    }
  }, [currency, editingId]);

  useEffect(() => {
    if (defaultOpenForm) {
      setShowForm(true);
    }
  }, [defaultOpenForm]);

  const visibleIncomes = showAllCurrencies
    ? incomes
    : incomes.filter((i) => i.currency === currency);

  const matchingBanks = bankSummaries.filter((bs) => bs.bank.currency === incCurrency);
  const selectableCategories = Array.from(
    new Set([...incomeCategories, ...(incomeType ? [incomeType] : [])])
  );

  const presetSubCats = DEFAULT_INCOME_SUBCATEGORIES[incomeType] || [];
  const existingSubCats = incomes
    .filter((i) => i.incomeType === incomeType && i.subCategory)
    .map((i) => String(i.subCategory));
  const subCategoryOptions = Array.from(
    new Set([
      ...presetSubCats,
      ...customSubCategories,
      ...existingSubCats,
      ...(subCategory ? [subCategory] : []),
    ])
  );

  function resetForm() {
    setEditingId(null);
    setName('');
    setIncomeType(incomeCategories[0] || 'Salary');
    setSubCategory('');
    setAmount('');
    setIncCurrency(currency);
    setExpectedDay('1');
    setReminderEnabled(true);
    setDepositMode('Bank');
    setDepositBankId('');
    setShowQuickBank(false);
    setQuickBankError('');
    setFormError('');
  }

  function startEdit(inc: IncomeSourceRecord) {
    setEditingId(inc.id);
    setName(inc.name);
    setIncomeType(inc.incomeType);
    setSubCategory(inc.subCategory || '');
    setAmount(String(inc.amount));
    setIncCurrency(inc.currency);
    setExpectedDay(inc.expectedDay ? String(inc.expectedDay) : '1');
    setReminderEnabled(inc.reminderEnabled !== false);
    setDepositMode(inc.depositAccountType || 'Bank');
    setDepositBankId(inc.depositAccountId || '');
    setFormError('');
    setShowForm(true);
  }

  async function handleCreateCat() {
    const cleaned = newCatDraft.trim().slice(0, 40);
    if (!cleaned) return;
    await onAddCategory(cleaned);
    setIncomeType(cleaned);
    setNewCatDraft('');
    setShowNewCat(false);
  }

  async function handleCreateSubCat() {
    const cleaned = newSubCatDraft.trim().slice(0, 40);
    if (!cleaned) return;
    if (onAddSubCategory) {
      await onAddSubCategory(cleaned);
    }
    setSubCategory(cleaned);
    setNewSubCatDraft('');
    setShowNewSubCat(false);
  }

  async function handleRenameCatSubmit(oldName: string) {
    const cleaned = renameDraft.trim().slice(0, 40);
    if (!cleaned || cleaned === oldName || !onRenameCategory) {
      setEditingCat(null);
      return;
    }
    await onRenameCategory(oldName, cleaned);
    if (incomeType === oldName) setIncomeType(cleaned);
    setEditingCat(null);
    setRenameDraft('');
  }

  async function handleSaveQuickBank() {
    setQuickBankError('');
    if (!onQuickAddBank) return;
    const bankName = quickBankName.trim().slice(0, 80);
    if (!bankName) {
      setQuickBankError('Enter a bank or card nickname (no account numbers).');
      return;
    }
    try {
      setSavingQuickBank(true);
      const newId = await onQuickAddBank({
        bankName,
        accountType: quickBankType || 'Salary',
        openingBalance: Math.max(0, Number(quickBankBal || 0)),
        currency: incCurrency,
      });
      if (newId) {
        setDepositBankId(newId);
        setDepositMode('Bank');
      }
      setQuickBankName('');
      setQuickBankBal('');
      setShowQuickBank(false);
    } catch (err) {
      setQuickBankError(err instanceof Error ? err.message : 'Could not add bank account.');
    } finally {
      setSavingQuickBank(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const trimmed = name.trim().slice(0, 80);
    const num = Number(amount);
    if (!trimmed) {
      setFormError('Please enter an income title (e.g., Salary, Business A Profit, Hotel Dividend).');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setFormError('Please enter an amount greater than 0.');
      return;
    }

    let chosenType = incomeType.trim().slice(0, 40) || 'Salary';
    if (showNewCat && newCatDraft.trim()) {
      chosenType = newCatDraft.trim().slice(0, 40);
      await onAddCategory(chosenType);
      setIncomeType(chosenType);
      setNewCatDraft('');
      setShowNewCat(false);
    }

    let chosenSub = subCategory.trim().slice(0, 40);
    if (showNewSubCat && newSubCatDraft.trim()) {
      chosenSub = newSubCatDraft.trim().slice(0, 40);
      if (onAddSubCategory) await onAddSubCategory(chosenSub);
      setSubCategory(chosenSub);
      setNewSubCatDraft('');
      setShowNewSubCat(false);
    }

    let accountId = '';
    let accountName = '';
    if (depositMode === 'Bank' || depositMode === 'Savings') {
      const chosen =
        matchingBanks.find((b) => b.bank.id === depositBankId)?.bank || matchingBanks[0]?.bank;
      if (chosen) {
        accountId = chosen.id;
        accountName = chosen.bankName;
      }
    }

    const parsedDay = Math.round(Math.min(31, Math.max(1, Number(expectedDay) || 1)));

    try {
      setSaving(true);
      const payload = {
        name: trimmed,
        incomeType: chosenType,
        subCategory: chosenSub,
        amount: Math.round(num * 100) / 100,
        currency: incCurrency,
        depositAccountType: depositMode,
        depositAccountId: accountId,
        depositAccountName: accountName,
        expectedDay: parsedDay,
        reminderEnabled,
      };
      if (editingId) {
        await onUpdateIncome(editingId, payload);
      } else {
        await onAddIncome(payload);
      }
      resetForm();
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save income source.');
    } finally {
      setSaving(false);
    }
  }

  const earnedByCurrencyLine = (multiCurrency.byCurrency || [])
    .filter((row) => row.income > 0 || (enabledCurrencies || []).includes(row.code))
    .map((row) => `${formatCurrency(row.income, row.code)}`)
    .join(' · ');

  return (
    <section className="cp-surface rounded-2xl p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Briefcase className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Monthly Income Sources &amp; Dividend Schedules
            </h2>
            <p className="tabular-nums text-xs text-slate-500">
              {earnedByCurrencyLine || `${formatCurrency(multiCurrency.aedIncome, 'AED')}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {onQuickAddBank && (
            <button
              type="button"
              onClick={() => {
                setShowForm(true);
                setDepositMode('Bank');
                setShowQuickBank(true);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <Building className="h-3.5 w-3.5" />
              + Add Bank
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (showForm && editingId) {
                resetForm();
                setShowForm(false);
              } else {
                setIncCurrency(currency);
                setShowForm((v) => !v);
              }
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {showForm ? 'Close' : 'Add Income'}
          </button>
          {canHide && (
            <button
              type="button"
              onClick={onHide}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Hide Income Sources"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-indigo-800">
              {editingId ? 'Edit Income Source' : 'Add New Income Source (Salary, Business Profit, Interest, Dividends)'}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {onRenameCategory && (
                <button
                  type="button"
                  onClick={() => {
                    setShowManageCats((v) => !v);
                    setShowNewCat(false);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-indigo-700"
                >
                  <Pencil className="h-3 w-3" />
                  Modify Categories
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowNewCat((v) => !v);
                  setShowManageCats(false);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline"
              >
                <Plus className="h-3 w-3" />
                Add Category
              </button>
              <button
                type="button"
                onClick={() => setShowNewSubCat((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
              >
                <Plus className="h-3 w-3" />
                Add Subcategory
              </button>
            </div>
          </div>

          {showNewCat && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatDraft}
                onChange={(e) => setNewCatDraft(e.target.value)}
                maxLength={40}
                placeholder="e.g., Business Profit, Hotel Dividend, Interest, Salary"
                className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleCreateCat()}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add
              </button>
            </div>
          )}

          {showNewSubCat && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubCatDraft}
                onChange={(e) => setNewSubCatDraft(e.target.value)}
                maxLength={40}
                placeholder="e.g., Business A, Hotel Kochi Dividend, Marina Flat, Stock XYZ"
                className="flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleCreateSubCat()}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add Sub
              </button>
            </div>
          )}

          {showManageCats && (
            <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2.5">
              <p className="text-[10px] font-semibold uppercase text-slate-400">
                Rename or delete income categories
              </p>
              {selectableCategories.map((cat) => (
                <div
                  key={cat}
                  className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1 text-xs"
                >
                  {editingCat === cat ? (
                    <div className="flex flex-1 items-center gap-1.5">
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        maxLength={40}
                        className="flex-1 rounded border border-indigo-300 bg-white px-2 py-0.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenameCatSubmit(cat)}
                        className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-medium text-slate-800">{cat}</span>
                      <div className="flex items-center gap-1">
                        {onRenameCategory && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(cat);
                              setRenameDraft(cat);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        )}
                        {onDeleteCategory && (
                          <button
                            type="button"
                            onClick={() => void onDeleteCategory(cat)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Row 1: Currency, Title, Amount */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Currency
              </label>
              <select
                value={incCurrency}
                onChange={(e) => setIncCurrency(e.target.value as Currency)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-bold"
              >
                <CurrencyOptions list={enabledCurrencies} current={currency} />
              </select>
            </div>
            <div className="sm:col-span-6">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Income Name / Source
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                placeholder="e.g., UAE Salary, Profit from Business A, Hotel Dividend"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                required
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Monthly Amount ({incCurrency})
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Amount (${incCurrency})`}
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                required
              />
            </div>
          </div>

          {/* Row 2: Category, Sub-Category, Dividend / Payout Due Day & Reminder */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Income Category
              </label>
              <select
                value={incomeType}
                onChange={(e) => setIncomeType(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              >
                {selectableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Sub-Category (e.g., Business A, Hotel B)
              </label>
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              >
                <option value="">None / General</option>
                {subCategoryOptions.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Due Day (1–31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={expectedDay}
                onChange={(e) => setExpectedDay(e.target.value)}
                title="Day of month you expect this salary, profit, or dividend payout"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <label className="flex w-full cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-[11px] font-semibold text-amber-900">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-amber-600"
                />
                Remind me
              </label>
            </div>
          </div>

          {/* Deposit Destination Account (Bank / Debit Card / Savings / Cash) */}
          <div className="rounded-xl border border-emerald-200/80 bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-emerald-900">
                Deposit into Account ({incCurrency})
              </span>
              <div className="flex items-center gap-1.5">
                {INCOME_DEPOSIT_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDepositMode(m)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      depositMode === m
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {(depositMode === 'Bank' || depositMode === 'Savings') && (
              <div className="mt-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={depositBankId || matchingBanks[0]?.bank.id || ''}
                    onChange={(e) => setDepositBankId(e.target.value)}
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    {matchingBanks.length === 0 ? (
                      <option value="">No {incCurrency} bank account yet — click + New Bank</option>
                    ) : (
                      matchingBanks.map((bs) => (
                        <option key={bs.bank.id} value={bs.bank.id}>
                          {bs.bank.bankName} ({bs.bank.accountType}) · Bal:{' '}
                          {formatCurrency(bs.currentBalance, bs.bank.currency)}
                        </option>
                      ))
                    )}
                  </select>
                  {onQuickAddBank && (
                    <button
                      type="button"
                      onClick={() => setShowQuickBank((v) => !v)}
                      className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      {showQuickBank ? 'Close Bank Form' : '+ New Bank / Debit'}
                    </button>
                  )}
                </div>

                {showQuickBank && (
                  <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
                    <p className="flex items-center gap-1 text-[10px] font-semibold text-emerald-900">
                      <Lock className="h-3 w-3" />
                      Nickname &amp; balance only — never enter bank account numbers.
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={quickBankName}
                        onChange={(e) => setQuickBankName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveQuickBank();
                          }
                        }}
                        maxLength={80}
                        placeholder="Bank nickname (e.g., Emirates NBD, HDFC)"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={quickBankType}
                        onChange={(e) => setQuickBankType(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      >
                        {bankAccountTypes.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={quickBankBal}
                        onChange={(e) => setQuickBankBal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveQuickBank();
                          }
                        }}
                        placeholder={`Current balance (${incCurrency})`}
                        className="tabular-nums rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={savingQuickBank}
                        onClick={() => void handleSaveQuickBank()}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {savingQuickBank ? 'Adding...' : `Save ${incCurrency} Bank`}
                      </button>
                    </div>
                    {quickBankError && (
                      <p className="text-[11px] font-semibold text-rose-600">{quickBankError}</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Income' : 'Save Income'}
            </button>
          </div>
        </form>
      )}

      {visibleIncomes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
          No income sources added yet. Click &ldquo;Add Income&rdquo; to track Salary, Business Profits, Interest, or Investment Dividends.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleIncomes.map((inc) => {
            const isReceivedThisMonth = inc.lastReceivedMonth === currentYM;
            const dueDayNum = inc.expectedDay || 0;
            const needsUpdateReminder =
              inc.reminderEnabled !== false &&
              !isReceivedThisMonth &&
              (dueDayNum === 0 || todayDay >= dueDayNum || getDaysUntilDueDay(dueDayNum).daysDiff <= 5);
            return (
              <div
                key={inc.id}
                className={`flex flex-col justify-between gap-2.5 rounded-xl border px-3.5 py-3 ${
                  needsUpdateReminder
                    ? 'border-amber-200 bg-amber-50/30'
                    : 'border-slate-200/80 bg-slate-50/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                        {inc.incomeType}
                      </span>
                      {inc.subCategory && (
                        <span className="inline-block rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                          {inc.subCategory}
                        </span>
                      )}
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {inc.currency}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-bold text-slate-900">{inc.name}</p>
                    <p className="font-display tabular-nums text-base font-extrabold text-slate-900">
                      {formatCurrency(inc.amount, inc.currency)}
                    </p>
                    {(inc.depositAccountName || inc.depositAccountType) && (
                      <p className="mt-0.5 truncate text-[10px] font-medium text-emerald-700">
                        →{' '}
                        {inc.depositAccountName
                          ? `${inc.depositAccountName} (${inc.depositAccountType || 'Bank'})`
                          : inc.depositAccountType}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(inc)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                      aria-label={`Edit ${inc.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteIncome(inc.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove ${inc.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Due Day + Reminder / Received status footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    {dueDayNum > 0 && (
                      <span className="font-semibold text-slate-500">
                        Due day {dueDayNum} ({getDaysUntilDueDay(dueDayNum).label})
                      </span>
                    )}
                    {isReceivedThisMonth ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Updated ({currentYM})
                      </span>
                    ) : inc.reminderEnabled !== false ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                        <Bell className="h-3 w-3" />
                        No update yet
                      </span>
                    ) : null}
                  </div>
                  {onMarkIncomeReceived && (
                    <button
                      type="button"
                      onClick={() => void onMarkIncomeReceived(inc, !isReceivedThisMonth)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                        isReceivedThisMonth
                          ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {isReceivedThisMonth ? 'Undo' : 'Mark Received'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ==================== 2. MULTIPLE BANK ACCOUNTS MANAGER (#2, #3, #5) ==================== */
interface BankAccountsPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  showAllCurrencies?: boolean;
  accountTypes?: string[];
  bankSummaries: BankSummary[];
  onAddAccountType?: (name: string) => Promise<void>;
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
}

export function BankAccountsPanel({
  currency,
  enabledCurrencies,
  showAllCurrencies = false,
  accountTypes = BANK_ACCOUNT_TYPES,
  bankSummaries,
  onAddAccountType,
  onAddBank,
  onUpdateBank,
  onDeleteBank,
}: BankAccountsPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bankName, setBankName] = useState('');
  const [accountType, setAccountType] = useState<BankAccountType>(accountTypes[0] || 'Salary');
  const [showNewType, setShowNewType] = useState(false);
  const [newTypeDraft, setNewTypeDraft] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [bankCurrency, setBankCurrency] = useState<Currency>(currency);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingId) {
      setBankCurrency(currency);
    }
  }, [currency, editingId]);

  const selectableTypes = Array.from(
    new Set([...accountTypes, ...(accountType ? [accountType] : [])])
  );

  function resetForm() {
    setEditingId(null);
    setBankName('');
    setAccountType(accountTypes[0] || 'Salary');
    setShowNewType(false);
    setNewTypeDraft('');
    setOpeningBalance('');
    setBankCurrency(currency);
  }

  function startEdit(bs: BankSummary) {
    setEditingId(bs.bank.id);
    setBankName(bs.bank.bankName);
    setAccountType(bs.bank.accountType);
    setOpeningBalance(String(bs.bank.openingBalance));
    setBankCurrency(bs.bank.currency);
    setShowForm(true);
  }

  async function handleCreateType() {
    const cleaned = newTypeDraft.trim().slice(0, 40);
    if (!cleaned) return;
    if (onAddAccountType) {
      await onAddAccountType(cleaned);
    }
    setAccountType(cleaned);
    setNewTypeDraft('');
    setShowNewType(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = bankName.trim().slice(0, 80);
    const bal = Math.max(0, Number(openingBalance || 0));
    if (!trimmed) return;
    let chosenType = accountType.trim().slice(0, 40) || 'Savings';
    if (showNewType && newTypeDraft.trim()) {
      chosenType = newTypeDraft.trim().slice(0, 40);
      if (onAddAccountType) await onAddAccountType(chosenType);
      setAccountType(chosenType);
      setNewTypeDraft('');
      setShowNewType(false);
    }
    try {
      setSaving(true);
      const payload = {
        bankName: trimmed,
        accountType: chosenType,
        openingBalance: Math.round(bal * 100) / 100,
        currency: bankCurrency,
      };
      if (editingId) {
        await onUpdateBank(editingId, payload);
      } else {
        await onAddBank(payload);
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="cp-surface rounded-2xl p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Building className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Bank &amp; Card Accounts ({showAllCurrencies ? 'All Currencies' : currency})
            </h2>
            <p className="text-xs text-slate-500">
              Only bank nickname &amp; balance needed — never enter account numbers.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm && editingId) {
              resetForm();
              setShowForm(false);
            } else {
              resetForm();
              setShowForm((v) => !v);
            }
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? 'Close' : 'Add Account'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-900">
              {editingId ? 'Edit Account' : 'Add New Bank / Card Account'}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowNewType((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
              >
                <Plus className="h-3 w-3" />
                Add Account Type
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowForm(false);
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel edit
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-emerald-200/80 bg-white px-3 py-2 text-[11px] text-emerald-900">
            <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              <strong>Privacy Protected:</strong> Enter only a nickname &amp; balance. We never ask for bank account numbers, IBANs, or PINs.
            </span>
          </div>

          {showNewType && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newTypeDraft}
                onChange={(e) => setNewTypeDraft(e.target.value)}
                maxLength={40}
                placeholder="e.g., Joint Account, Crypto Wallet, NRE Account, Credit Card"
                className="flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleCreateType()}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add
              </button>
            </div>
          )}

          {/* Clean, spacious 2-column grid so fields never squish */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Bank / Account Nickname
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                maxLength={80}
                placeholder="e.g., Emirates NBD Salary, HDFC Savings"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Account Type / Category
              </label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
              >
                {selectableTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Currency
              </label>
              <select
                value={bankCurrency}
                onChange={(e) => setBankCurrency(e.target.value as Currency)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900"
              >
                <CurrencyOptions list={enabledCurrencies} current={currency} />
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Current / Opening Balance ({bankCurrency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder={`0.00 (${bankCurrency})`}
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Account' : 'Save Account'}
            </button>
          </div>
        </form>
      )}

      {bankSummaries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
          No {showAllCurrencies ? '' : `${currency} `}bank accounts added yet. Click &ldquo;Add Account&rdquo; to track multiple banks across currencies.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {bankSummaries.map((bs) => (
            <div
              key={bs.bank.id}
              className="rounded-xl border border-emerald-200/70 bg-gradient-to-br from-emerald-900 to-teal-800 p-4 text-white shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-block rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                    {bs.bank.currency} · {bs.bank.accountType}
                  </span>
                  <h3 className="mt-1.5 truncate text-sm font-bold">{bs.bank.bankName}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(bs)}
                    className="rounded-lg p-1 text-white/75 hover:bg-white/15 hover:text-white"
                    aria-label={`Edit ${bs.bank.bankName}`}
                    title="Edit account"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBank(bs.bank.id)}
                    className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-rose-200"
                    aria-label={`Delete ${bs.bank.bankName}`}
                    title="Delete account"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="tabular-nums mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-[10px] text-emerald-200">Opening</p>
                  <p className="truncate font-semibold">
                    {formatCurrency(bs.bank.openingBalance, bs.bank.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-emerald-200">Spent</p>
                  <p className="truncate font-bold text-amber-300">
                    -{formatCurrency(bs.monthlySpend, bs.bank.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-emerald-200">Live Balance</p>
                  <p className="truncate font-extrabold text-emerald-200">
                    {formatCurrency(bs.currentBalance, bs.bank.currency)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ==================== 3. MULTIPLE CREDIT CARDS MANAGER (#4, #5) ==================== */
interface CreditCardsPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  showAllCurrencies?: boolean;
  cardSummaries: CardSummary[];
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
}

export function CreditCardsPanel({
  currency,
  enabledCurrencies,
  showAllCurrencies = false,
  cardSummaries,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
}: CreditCardsPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [dueDay, setDueDay] = useState('15');
  const [cardCurrency, setCardCurrency] = useState<Currency>(currency);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingId) {
      setCardCurrency(currency);
    }
  }, [currency, editingId]);

  function resetForm() {
    setEditingId(null);
    setName('');
    setCreditLimit('');
    setOpeningBalance('0');
    setDueDay('15');
    setCardCurrency(currency);
  }

  function startEdit(cs: CardSummary) {
    setEditingId(cs.card.id);
    setName(cs.card.name);
    setCreditLimit(String(cs.card.creditLimit));
    setOpeningBalance(String(cs.card.openingBalance));
    setDueDay(String(cs.card.dueDay));
    setCardCurrency(cs.card.currency);
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim().slice(0, 80);
    const lim = Number(creditLimit);
    const openBal = Math.max(0, Number(openingBalance || 0));
    const due = Math.round(Math.min(31, Math.max(1, Number(dueDay) || 15)));
    if (!trimmed || !Number.isFinite(lim) || lim <= 0) return;
    try {
      setSaving(true);
      const payload = {
        name: trimmed,
        creditLimit: Math.round(lim * 100) / 100,
        openingBalance: Math.round(openBal * 100) / 100,
        dueDay: due,
        currency: cardCurrency,
      };
      if (editingId) {
        await onUpdateCard(editingId, payload);
      } else {
        await onAddCard(payload);
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="cp-surface rounded-2xl p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <CreditCard className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Credit Cards ({showAllCurrencies ? 'All Currencies' : currency})
            </h2>
            <p className="text-xs text-slate-500">
              Only card nickname, limit, balance &amp; due day — never enter card numbers.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm && editingId) {
              resetForm();
              setShowForm(false);
            } else {
              resetForm();
              setShowForm((v) => !v);
            }
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? 'Close' : 'Add Credit Card'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-800">
              {editingId ? 'Edit Credit Card' : 'Add New Credit Card'}
            </span>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-[11px] text-indigo-950">
            <Lock className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span>
              <strong>Privacy Protected:</strong> Enter only card nickname, limit, balance &amp; statement due day — never enter 16-digit card numbers or CVV.
            </span>
          </div>

          {/* Spacious 2-column responsive layout */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Card / Bank Nickname
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                placeholder="e.g., ENBD Titanium, HDFC Regalia"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Currency
              </label>
              <select
                value={cardCurrency}
                onChange={(e) => setCardCurrency(e.target.value as Currency)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900"
              >
                <CurrencyOptions list={enabledCurrencies} current={currency} />
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Credit Limit ({cardCurrency})
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                placeholder="e.g., 25000"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Current / Previous Unpaid Balance ({cardCurrency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder="0.00"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Monthly Statement Due Day (1–31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                placeholder="e.g., 15"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 sm:max-w-[180px]"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Card' : 'Save Card'}
            </button>
          </div>
        </form>
      )}

      {cardSummaries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
          No {showAllCurrencies ? '' : `${currency} `}credit cards added yet. Click &ldquo;Add Credit Card&rdquo; to track balances and due days.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {cardSummaries.map((cs) => (
            <div
              key={cs.card.id}
              className="rounded-xl border border-[#E6E9F4] bg-gradient-to-br from-slate-900 to-[#2E356B] p-4 text-white shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-block rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                    {cs.card.currency} · Due Day {cs.card.dueDay}
                  </span>
                  <h3 className="mt-1.5 truncate text-sm font-bold">{cs.card.name}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(cs)}
                    className="rounded-lg p-1 text-white/75 hover:bg-white/15 hover:text-white"
                    aria-label={`Edit ${cs.card.name}`}
                    title="Edit credit card"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCard(cs.card.id)}
                    className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-rose-300"
                    aria-label={`Delete ${cs.card.name}`}
                    title="Delete credit card"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="tabular-nums mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-[10px] text-indigo-200">This Month</p>
                  <p className="truncate font-bold">
                    {formatCurrency(cs.monthlySpend, cs.card.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-indigo-200">Balance Due</p>
                  <p className="truncate font-bold text-amber-300">
                    {formatCurrency(cs.totalUsed, cs.card.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-indigo-200">Available</p>
                  <p className="truncate font-bold text-emerald-300">
                    {formatCurrency(cs.availableCredit, cs.card.currency)}
                  </p>
                </div>
              </div>

              <div className="mt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full ${
                      cs.utilizationPct > 80 ? 'bg-rose-400' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.round(cs.utilizationPct)}%` }}
                  />
                </div>
                <div className="tabular-nums mt-1 flex flex-wrap justify-between gap-1 text-[10px] text-indigo-200">
                  <span>{Math.round(cs.utilizationPct)}% used</span>
                  <span>Limit: {formatCurrency(cs.card.creditLimit, cs.card.currency)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ==================== 4. SUBSCRIPTIONS & PERIODICAL BILLS (#12) ==================== */
interface BillsPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  showAllCurrencies?: boolean;
  billTypes?: string[];
  bills: RecurringBillRecord[];
  bankSummaries?: BankSummary[];
  cardSummaries?: CardSummary[];
  compact?: boolean;
  canHide?: boolean;
  onHide?: () => Promise<void>;
  onAddBillType?: (name: string) => Promise<void>;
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
  onUpdateBill?: (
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
}

export function BillsPanel({
  currency,
  enabledCurrencies,
  showAllCurrencies = false,
  billTypes = BILL_TYPES,
  bills,
  bankSummaries = [],
  cardSummaries = [],
  compact = false,
  canHide = false,
  onHide,
  onAddBillType,
  onAddBill,
  onUpdateBill,
  onRecordBillPaid,
  onDeleteBill,
}: BillsPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [billType, setBillType] = useState<string>(billTypes[0] || 'Subscription');
  const [showNewBillType, setShowNewBillType] = useState(false);
  const [newBillTypeDraft, setNewBillTypeDraft] = useState('');
  const [amount, setAmount] = useState('');
  const [billCurrency, setBillCurrency] = useState<Currency>(currency);
  const [frequency, setFrequency] = useState<BillFrequency>('Monthly');
  const [nextDueDate, setNextDueDate] = useState(getTodayIso());
  const [paymentSource, setPaymentSource] = useState<PaymentSource>('Bank');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingId) {
      setBillCurrency(currency);
    }
  }, [currency, editingId]);

  const scopedBills = showAllCurrencies
    ? bills
    : bills.filter((b) => b.currency === currency);
  const matchingBanks = bankSummaries.filter((b) => b.bank.currency === billCurrency);
  const matchingCards = cardSummaries.filter((c) => c.card.currency === billCurrency);
  const selectableBillTypes = Array.from(
    new Set([...billTypes, ...(billType ? [billType] : [])])
  );

  function resetForm() {
    setEditingId(null);
    setName('');
    setBillType(billTypes[0] || 'Subscription');
    setShowNewBillType(false);
    setNewBillTypeDraft('');
    setAmount('');
    setBillCurrency(currency);
    setFrequency('Monthly');
    setNextDueDate(getTodayIso());
    setPaymentSource('Bank');
    setSelectedAccountId('');
  }

  function startEdit(bill: RecurringBillRecord) {
    setEditingId(bill.id);
    setName(bill.name);
    setBillType(bill.billType);
    setAmount(String(bill.amount));
    setBillCurrency(bill.currency);
    setFrequency(bill.frequency);
    setNextDueDate(bill.nextDueDate);
    setPaymentSource(bill.paymentSource);
    setSelectedAccountId(bill.paymentAccountId || '');
    setShowForm(true);
  }

  async function handleCreateBillType() {
    const cleaned = newBillTypeDraft.trim().slice(0, 40);
    if (!cleaned) return;
    if (onAddBillType) {
      await onAddBillType(cleaned);
    }
    setBillType(cleaned);
    setNewBillTypeDraft('');
    setShowNewBillType(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim().slice(0, 80);
    const num = Number(amount);
    if (!trimmed || !Number.isFinite(num) || num <= 0) return;

    let chosenBillType = billType.trim().slice(0, 40) || 'Subscription';
    if (showNewBillType && newBillTypeDraft.trim()) {
      chosenBillType = newBillTypeDraft.trim().slice(0, 40);
      if (onAddBillType) await onAddBillType(chosenBillType);
      setBillType(chosenBillType);
      setNewBillTypeDraft('');
      setShowNewBillType(false);
    }

    let accountId = '';
    let accountName = '';
    if (paymentSource === 'Bank' || paymentSource === 'Savings') {
      const bank =
        matchingBanks.find((b) => b.bank.id === selectedAccountId)?.bank ||
        matchingBanks[0]?.bank;
      if (bank) {
        accountId = bank.id;
        accountName = `${bank.bankName} (${bank.accountType})`;
      }
    } else if (paymentSource === 'Credit Card') {
      const card =
        matchingCards.find((c) => c.card.id === selectedAccountId)?.card ||
        matchingCards[0]?.card;
      if (card) {
        accountId = card.id;
        accountName = card.name;
      }
    }

    const payload = {
      name: trimmed,
      billType: chosenBillType,
      amount: Math.round(num * 100) / 100,
      currency: billCurrency,
      frequency,
      nextDueDate,
      paymentSource,
      paymentAccountId: accountId,
      paymentAccountName: accountName,
    };

    try {
      setSaving(true);
      if (editingId && onUpdateBill) {
        await onUpdateBill(editingId, payload);
      } else {
        await onAddBill(payload);
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="cp-surface rounded-2xl p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <CalendarClock className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Bills &amp; Subscriptions ({showAllCurrencies ? 'All Currencies' : currency})
            </h2>
            {!compact && (
              <p className="text-xs text-slate-500">
                Telephone, Loan EMIs, Netflix, Internet &amp; custom recurring bill types linked to exact accounts.
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (showForm && editingId) resetForm();
              else {
                setBillCurrency(currency);
                setShowForm((v) => !v);
              }
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {showForm ? 'Close' : 'Add Bill'}
          </button>
          {canHide && onHide && (
            <button
              type="button"
              onClick={onHide}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              aria-label="Hide Bills"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-indigo-800">
              {editingId ? 'Edit Bill / Subscription' : 'Add Bill / Subscription'}
            </p>
            <button
              type="button"
              onClick={() => setShowNewBillType((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline"
            >
              <Plus className="h-3 w-3" />
              Add Bill Type
            </button>
          </div>

          {showNewBillType && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newBillTypeDraft}
                onChange={(e) => setNewBillTypeDraft(e.target.value)}
                maxLength={40}
                placeholder="e.g., Insurance, School Fee, Gym, Cloud Software"
                className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleCreateBillType()}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add Type
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                Bill / Subscription Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                placeholder="e.g., Du Telephone, Car Loan, Netflix"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                required
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] font-semibold text-slate-600">Type</label>
              <select
                value={billType}
                onChange={(e) => setBillType(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                {selectableBillTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as BillFrequency)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                {BILL_FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-semibold text-slate-600">Currency</label>
              <select
                value={billCurrency}
                onChange={(e) => setBillCurrency(e.target.value as Currency)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold"
              >
                <CurrencyOptions list={enabledCurrencies} current={currency} />
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                Amount ({billCurrency})
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                required
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                Next Due Date
              </label>
              <input
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                required
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                Payment Mode
              </label>
              <select
                value={paymentSource}
                onChange={(e) => {
                  setPaymentSource(e.target.value as PaymentSource);
                  setSelectedAccountId('');
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                {PAYMENT_SOURCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Exact Bank / Debit Card OR Specific Credit Card selector */}
            {(paymentSource === 'Bank' || paymentSource === 'Savings') && (
              <div className="sm:col-span-12">
                <label className="mb-1 block text-[10px] font-semibold text-emerald-800">
                  Which Bank / Debit Card? ({billCurrency})
                </label>
                <select
                  value={selectedAccountId || matchingBanks[0]?.bank.id || ''}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                >
                  {matchingBanks.length === 0 ? (
                    <option value="">No {billCurrency} bank accounts added yet</option>
                  ) : (
                    matchingBanks.map((b) => (
                      <option key={b.bank.id} value={b.bank.id}>
                        {b.bank.bankName} ({b.bank.accountType}) — Bal:{' '}
                        {formatCurrency(b.currentBalance, b.bank.currency)}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            {paymentSource === 'Credit Card' && (
              <div className="sm:col-span-12">
                <label className="mb-1 block text-[10px] font-semibold text-indigo-800">
                  Which Credit Card? ({billCurrency})
                </label>
                <select
                  value={selectedAccountId || matchingCards[0]?.card.id || ''}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                >
                  {matchingCards.length === 0 ? (
                    <option value="">No {billCurrency} credit cards added yet</option>
                  ) : (
                    matchingCards.map((c) => (
                      <option key={c.card.id} value={c.card.id}>
                        {c.card.name} — Due day {c.card.dueDay} (Avail:{' '}
                        {formatCurrency(c.availableCredit, c.card.currency)})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {saving ? 'Saving...' : editingId ? 'Update Bill' : 'Save Bill'}
            </button>
          </div>
        </form>
      )}

      {scopedBills.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
          No {showAllCurrencies ? '' : `${currency} `}recurring bills yet. Click &ldquo;Add Bill&rdquo; to schedule telephone, loans, or subscriptions.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="pb-2.5 pr-3">Bill / Subscription</th>
                <th className="pb-2.5 pr-3">Category &amp; Freq</th>
                <th className="pb-2.5 pr-3">Payment Account</th>
                <th className="pb-2.5 pr-3">Next Due</th>
                <th className="pb-2.5 pr-3 text-right">Amount</th>
                <th className="pb-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedBills.map((bill) => {
                const deadline = getDeadlineInfo(bill.nextDueDate);
                return (
                  <tr key={bill.id} className="transition hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-semibold text-slate-900">{bill.name}</td>
                    <td className="py-3 pr-3 text-slate-600">
                      {bill.billType} · <span className="text-slate-400">{bill.frequency}</span>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {bill.paymentAccountName
                          ? `${bill.paymentSource} · ${bill.paymentAccountName}`
                          : bill.paymentSource}
                      </span>
                    </td>
                    <td className="tabular-nums py-3 pr-3">
                      <span className="text-slate-700">{bill.nextDueDate}</span>
                      <span
                        className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          deadline.urgency === 'overdue'
                            ? 'bg-rose-100 text-rose-700'
                            : deadline.urgency === 'today' || deadline.urgency === 'soon'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {deadline.label}
                      </span>
                    </td>
                    <td className="tabular-nums py-3 pr-3 text-right font-bold text-slate-900">
                      {formatCurrency(bill.amount, bill.currency)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onRecordBillPaid(bill)}
                          title="Log this bill as paid in Expenses"
                          className="rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          Mark Paid
                        </button>
                        {onUpdateBill && (
                          <button
                            type="button"
                            onClick={() => startEdit(bill)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                            aria-label={`Edit ${bill.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteBill(bill.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${bill.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/* ==================== 5. ACCOUNTS PAYABLE & RECEIVABLES WITH NET BY PERSON/COMPANY (#11) ==================== */
interface PayablesReceivablesPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  showAllCurrencies?: boolean;
  debts: DebtLedgerRecord[];
  bankSummaries?: BankSummary[];
  cardSummaries?: CardSummary[];
  totalReceivables: number;
  totalPayables: number;
  canHide: boolean;
  onHide: () => Promise<void>;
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
}

export function PayablesReceivablesPanel({
  currency,
  enabledCurrencies,
  showAllCurrencies = false,
  debts,
  bankSummaries = [],
  cardSummaries = [],
  totalReceivables,
  totalPayables,
  canHide,
  onHide,
  onAddDebt,
  onToggleDebtStatus,
  onDeleteDebt,
}: PayablesReceivablesPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<'receivable' | 'payable'>('receivable');
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [debtCurrency, setDebtCurrency] = useState<Currency>(currency);
  const [dueDate, setDueDate] = useState(getTodayIso());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Settlement account confirmation state (#13)
  const [settlingDebt, setSettlingDebt] = useState<DebtLedgerRecord | null>(null);
  const [settleMode, setSettleMode] = useState<PaymentSource>('Bank');
  const [settleAccountId, setSettleAccountId] = useState('');

  useEffect(() => {
    setDebtCurrency(currency);
  }, [currency]);

  // Sort open items first by soonest deadline
  const scopedDebts = (showAllCurrencies ? debts : debts.filter((d) => d.currency === currency))
    .slice()
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
    });

  const overdueCount = scopedDebts.filter(
    (d) => d.status === 'open' && getDeadlineInfo(d.dueDate).urgency === 'overdue'
  ).length;

  // Existing party names for quick autocomplete so same person/company groups cleanly
  const knownParties = useMemo(
    () =>
      Array.from(
        new Set(debts.map((d) => d.personName.trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [debts]
  );

  // Net Position per Person / Company & Currency (#11)
  const partyNetRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        currency: Currency;
        receivable: number;
        payable: number;
        count: number;
      }
    >();
    for (const d of scopedDebts) {
      if (d.status !== 'open') continue;
      const normName = d.personName.trim().toLowerCase();
      const key = `${normName}__${d.currency}`;
      const existing = map.get(key) || {
        key,
        name: d.personName.trim(),
        currency: d.currency,
        receivable: 0,
        payable: 0,
        count: 0,
      };
      if (d.kind === 'receivable') {
        existing.receivable = Math.round((existing.receivable + d.amount) * 100) / 100;
      } else {
        existing.payable = Math.round((existing.payable + d.amount) * 100) / 100;
      }
      existing.count += 1;
      map.set(key, existing);
    }
    return Array.from(map.values())
      .map((row) => ({
        ...row,
        net: Math.round((row.receivable - row.payable) * 100) / 100,
      }))
      .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
  }, [scopedDebts]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = personName.trim().slice(0, 80);
    const num = Number(amount);
    if (!trimmed || !Number.isFinite(num) || num <= 0) return;
    try {
      setSaving(true);
      await onAddDebt({
        kind,
        personName: trimmed,
        amount: Math.round(num * 100) / 100,
        currency: debtCurrency,
        dueDate,
        note: note.trim().slice(0, 200),
      });
      setPersonName('');
      setAmount('');
      setNote('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmSettlement() {
    if (!settlingDebt) return;
    const banksForCur = bankSummaries.filter((b) => b.bank.currency === settlingDebt.currency);
    const cardsForCur = cardSummaries.filter((c) => c.card.currency === settlingDebt.currency);
    let accountId = '';
    let accountName = '';
    if (settleMode === 'Bank' || settleMode === 'Savings') {
      const bank =
        banksForCur.find((b) => b.bank.id === settleAccountId)?.bank || banksForCur[0]?.bank;
      if (bank) {
        accountId = bank.id;
        accountName = bank.bankName;
      }
    } else if (settleMode === 'Credit Card') {
      const card =
        cardsForCur.find((c) => c.card.id === settleAccountId)?.card || cardsForCur[0]?.card;
      if (card) {
        accountId = card.id;
        accountName = card.name;
      }
    }
    await onToggleDebtStatus(settlingDebt, {
      paymentSource: settleMode,
      accountId,
      accountName,
    });
    setSettlingDebt(null);
    setSettleAccountId('');
  }

  const settleBanks = settlingDebt
    ? bankSummaries.filter((b) => b.bank.currency === settlingDebt.currency)
    : [];
  const settleCards = settlingDebt
    ? cardSummaries.filter((c) => c.card.currency === settlingDebt.currency)
    : [];

  return (
    <section className="cp-surface rounded-2xl p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Scale className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Accounts Payable &amp; Receivables ({showAllCurrencies ? 'All Currencies' : currency})
              </h2>
              {overdueCount > 0 && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  {overdueCount} Overdue
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Track deadlines to pay &amp; receive, net balances per person/company, and settlement accounts.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setDebtCurrency(currency);
              setShowForm((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Entry
          </button>
          {canHide && (
            <button
              type="button"
              onClick={onHide}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              aria-label="Hide Payables & Receivables"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3">
          <p className="text-[10px] font-bold uppercase text-emerald-700">Receivable (To Receive)</p>
          <p className="tabular-nums mt-1 text-sm font-extrabold text-emerald-900">
            {formatCurrency(totalReceivables, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-3">
          <p className="text-[10px] font-bold uppercase text-rose-700">Payable (To Pay)</p>
          <p className="tabular-nums mt-1 text-sm font-extrabold text-rose-900">
            {formatCurrency(totalPayables, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3">
          <p className="text-[10px] font-bold uppercase text-indigo-700">Net Position</p>
          <p className="tabular-nums mt-1 text-sm font-extrabold text-slate-900">
            {formatCurrency(totalReceivables - totalPayables, currency)}
          </p>
        </div>
      </div>

      {/* Net Balance by Person / Company (#11) */}
      {partyNetRows.length > 0 && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Users className="h-3.5 w-3.5 text-indigo-600" />
              Net Balance by Person / Company (Open Accounts)
            </h3>
            <span className="text-[10px] font-semibold text-slate-500">
              Automatically nets lending &amp; borrowing with the same party
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  <th className="pb-2 pr-3">Person / Company</th>
                  <th className="pb-2 pr-3 text-right">They Owe You</th>
                  <th className="pb-2 pr-3 text-right">You Owe Them</th>
                  <th className="pb-2 text-right">Net Final Settlement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {partyNetRows.map((row) => (
                  <tr key={row.key}>
                    <td className="py-2 pr-3 font-semibold text-slate-900">
                      {row.name}
                      <span className="ml-1.5 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {row.currency} · {row.count} {row.count === 1 ? 'entry' : 'entries'}
                      </span>
                    </td>
                    <td className="tabular-nums py-2 pr-3 text-right font-semibold text-emerald-700">
                      {row.receivable > 0 ? `+${formatCurrency(row.receivable, row.currency)}` : '—'}
                    </td>
                    <td className="tabular-nums py-2 pr-3 text-right font-semibold text-rose-700">
                      {row.payable > 0 ? `−${formatCurrency(row.payable, row.currency)}` : '—'}
                    </td>
                    <td className="tabular-nums py-2 text-right">
                      {row.net > 0 ? (
                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                          Receive {formatCurrency(row.net, row.currency)}
                        </span>
                      ) : row.net < 0 ? (
                        <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-800">
                          Pay {formatCurrency(Math.abs(row.net), row.currency)}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                          Settled / Even (0)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Settlement Account Confirmation Card (#13) */}
      {settlingDebt && (
        <div className="mb-4 rounded-xl border-2 border-emerald-300 bg-emerald-50/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-emerald-950">
              Confirm {settlingDebt.kind === 'receivable' ? 'Received Into' : 'Paid From'} Account —{' '}
              {settlingDebt.personName} ({formatCurrency(settlingDebt.amount, settlingDebt.currency)})
            </p>
            <button
              type="button"
              onClick={() => setSettlingDebt(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <select
              value={settleMode}
              onChange={(e) => {
                setSettleMode(e.target.value as PaymentSource);
                setSettleAccountId('');
              }}
              className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold sm:col-span-4"
            >
              {(settlingDebt.kind === 'receivable'
                ? (['Bank', 'Savings', 'Cash'] as PaymentSource[])
                : PAYMENT_SOURCES
              ).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            {(settleMode === 'Bank' || settleMode === 'Savings') && (
              <select
                value={settleAccountId || settleBanks[0]?.bank.id || ''}
                onChange={(e) => setSettleAccountId(e.target.value)}
                className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold sm:col-span-5"
              >
                {settleBanks.length === 0 ? (
                  <option value="">Default {settlingDebt.currency} {settleMode}</option>
                ) : (
                  settleBanks.map((b) => (
                    <option key={b.bank.id} value={b.bank.id}>
                      {b.bank.bankName} ({b.bank.accountType})
                    </option>
                  ))
                )}
              </select>
            )}

            {settleMode === 'Credit Card' && (
              <select
                value={settleAccountId || settleCards[0]?.card.id || ''}
                onChange={(e) => setSettleAccountId(e.target.value)}
                className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold sm:col-span-5"
              >
                {settleCards.length === 0 ? (
                  <option value="">Default Credit Card</option>
                ) : (
                  settleCards.map((c) => (
                    <option key={c.card.id} value={c.card.id}>
                      {c.card.name}
                    </option>
                  ))
                )}
              </select>
            )}

            <button
              type="button"
              onClick={() => void handleConfirmSettlement()}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 sm:col-span-3"
            >
              Confirm {settlingDebt.kind === 'receivable' ? 'Received' : 'Paid'}
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5"
        >
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setKind('receivable')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                kind === 'receivable'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              Receivable (Money to Receive)
            </button>
            <button
              type="button"
              onClick={() => setKind('payable')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                kind === 'payable'
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              Payable (Money to Pay)
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] font-bold text-slate-600">
                Person / Company (reuse same name to auto-net)
              </label>
              <input
                type="text"
                list="cp-known-parties"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                maxLength={80}
                placeholder="Name or company"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                required
              />
              <datalist id="cp-known-parties">
                {knownParties.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold text-slate-600">Currency</label>
              <select
                value={debtCurrency}
                onChange={(e) => setDebtCurrency(e.target.value as Currency)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-bold"
              >
                <CurrencyOptions list={enabledCurrencies} current={currency} />
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[10px] font-bold text-slate-600">Amount</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                required
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[10px] font-bold text-indigo-700">
                {kind === 'receivable' ? 'Deadline to Receive' : 'Deadline to Pay'}
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-indigo-200 bg-white px-2 py-2 text-xs font-semibold"
                required
              />
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              placeholder="Reason / note (optional)"
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      )}

      {scopedDebts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400">
          No open {currency} payables or receivables recorded.
        </p>
      ) : (
        <div className="space-y-2">
          {scopedDebts.map((debt) => {
            const isRecv = debt.kind === 'receivable';
            const isSettled = debt.status === 'settled';
            const deadline = getDeadlineInfo(debt.dueDate);
            const deadlineBadgeStyle =
              deadline.urgency === 'overdue'
                ? 'bg-rose-100 text-rose-700 ring-rose-200'
                : deadline.urgency === 'today' || deadline.urgency === 'soon'
                ? 'bg-amber-100 text-amber-900 ring-amber-200'
                : 'bg-indigo-50 text-indigo-700 ring-indigo-200/70';

            return (
              <div
                key={debt.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                  isSettled
                    ? 'border-slate-100 bg-slate-50/70 opacity-75'
                    : 'border-slate-200/80 bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      isRecv ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {isRecv ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p
                        className={`truncate text-xs font-bold ${
                          isSettled ? 'line-through text-slate-500' : 'text-slate-900'
                        }`}
                      >
                        {debt.personName}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isRecv ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {isRecv ? 'Receive' : 'Pay'}
                      </span>
                      {!isSettled ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${deadlineBadgeStyle}`}
                        >
                          <Clock className="h-2.5 w-2.5" />
                          Due · {deadline.label}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {isRecv ? 'Received' : 'Paid'}
                          {debt.settledAccountName
                            ? ` · ${debt.settledAccountName}`
                            : debt.settledPaymentSource
                            ? ` · ${debt.settledPaymentSource}`
                            : ''}
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums text-[11px] text-slate-500">
                      {debt.dueDate
                        ? `${isRecv ? 'Receive by' : 'Pay by'} ${debt.dueDate}`
                        : 'No deadline'}
                      {debt.note ? ` · ${debt.note}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums text-sm font-extrabold text-slate-900">
                    {formatCurrency(debt.amount, debt.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isSettled) {
                        void onToggleDebtStatus(debt);
                      } else {
                        setSettlingDebt(debt);
                        setSettleMode('Bank');
                        setSettleAccountId('');
                      }
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                      isSettled
                        ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        : isRecv
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {isSettled ? 'Reopen' : isRecv ? 'Mark Received' : 'Mark Paid'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDebt(debt.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Delete ${debt.personName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ==================== 6. ADMIN & USER ACCOUNT MANAGEMENT PANEL (#4) ==================== */
interface AdminPanelProps {
  currentUserEmail: string | null;
  isAdmin: boolean;
  viewRoleMode: 'admin' | 'user';
  onChangeViewRoleMode: (mode: 'admin' | 'user') => void;
  users: UserProfileRecord[];
  onSignIn: () => Promise<void>;
  onToggleUserStatus: (profile: UserProfileRecord) => Promise<void>;
}

export function AdminPanel({
  currentUserEmail,
  isAdmin,
  viewRoleMode,
  onChangeViewRoleMode,
  users,
  onSignIn,
  onToggleUserStatus,
}: AdminPanelProps) {
  const showingAdminView = viewRoleMode === 'admin';

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-[#DCE1F9] bg-gradient-to-r from-[#EEF0FF] via-white to-[#F4EDFF] p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-white ${
                showingAdminView ? 'bg-[#525CEB]' : 'bg-emerald-600'
              }`}
            >
              {showingAdminView ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <UserCheck className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {showingAdminView ? 'Admin View — Workspace & User Oversight' : 'User View — Standard Personal Ledger'}
              </h2>
              <p className="text-xs text-slate-600">
                {currentUserEmail
                  ? `Signed in as ${currentUserEmail} (${isAdmin ? 'Admin Account' : 'Standard User Account'})`
                  : 'Switch between Admin View and User View to preview both account experiences.'}
              </p>
            </div>
          </div>

          {/* Interactive Admin View / User View Switcher */}
          <div
            className="inline-flex rounded-xl border border-[#D8DDF8] bg-white p-1 shadow-2xs"
            role="group"
            aria-label="Switch Admin or User view"
          >
            <button
              type="button"
              onClick={() => onChangeViewRoleMode('admin')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                showingAdminView
                  ? 'bg-[#525CEB] text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin View
            </button>
            <button
              type="button"
              onClick={() => onChangeViewRoleMode('user')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                !showingAdminView
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              User View
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div
            className={`rounded-xl border bg-white p-3.5 transition ${
              showingAdminView
                ? 'border-[#525CEB] ring-2 ring-[#525CEB]/15'
                : 'border-indigo-200/70 opacity-75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-bold text-[#434CD8]">
                <ShieldCheck className="h-4 w-4" />
                Admin Account ({ADMIN_EMAIL})
              </span>
              {showingAdminView && (
                <span className="rounded-full bg-[#EEF0FF] px-2 py-0.5 text-[10px] font-bold text-[#525CEB]">
                  Active View
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Full personal finance access PLUS Registered Accounts directory, account status
              management (active/suspended), and workspace oversight.
            </p>
          </div>

          <div
            className={`rounded-xl border bg-white p-3.5 transition ${
              !showingAdminView
                ? 'border-emerald-500 ring-2 ring-emerald-500/15'
                : 'border-emerald-200/70 opacity-75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                <Users className="h-4 w-4" />
                User Account (Any Other Google Account)
              </span>
              {!showingAdminView && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Active View
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Dedicated private personal finance ledger (incomes, banks, cards, bills, deadlines,
              investments &amp; Nora AI) isolated strictly per signed-in user.
            </p>
          </div>
        </div>

        {!currentUserEmail && (
          <button
            type="button"
            onClick={onSignIn}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#525CEB] px-4 py-2 text-xs font-bold text-white hover:bg-[#434CD8]"
          >
            Sign in with Google
          </button>
        )}
      </div>

      {/* Admin View Content */}
      {showingAdminView ? (
        <div className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#525CEB]" />
              <h3 className="text-sm font-bold text-slate-900">
                Registered Accounts {isAdmin ? `(${users.length})` : '(Admin Access Required)'}
              </h3>
            </div>
            <span className="rounded-full bg-[#EEF0FF] px-2.5 py-0.5 text-[11px] font-bold text-[#525CEB]">
              Admin Directory
            </span>
          </div>

          {!isAdmin ? (
            <div className="rounded-xl border border-dashed border-indigo-200 bg-[#F8F9FF] p-5 text-center">
              <p className="text-xs font-semibold text-slate-700">
                {currentUserEmail
                  ? `You are currently signed in as a Standard User (${currentUserEmail}).`
                  : 'Sign in with the Admin Google account to view and manage live registered users.'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Only the verified admin account (<span className="font-semibold">{ADMIN_EMAIL}</span>) can list accounts or toggle active/suspended status.
              </p>
              {!currentUserEmail && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#525CEB] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#434CD8]"
                >
                  Sign in as Admin
                </button>
              )}
            </div>
          ) : users.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
              Registered accounts appear here as users sign in with Google.
            </p>
          ) : (
            <div className="space-y-2">
              {users.map((u) => (
                <div
                  key={u.uid}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E9F4] bg-[#FAFBFD] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF0FF] text-xs font-bold text-[#525CEB]">
                      {(u.displayName || u.email || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-slate-900">{u.displayName}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            u.role === 'admin'
                              ? 'bg-[#525CEB] text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {u.role}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            u.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">{u.email}</p>
                    </div>
                  </div>
                  {u.role !== 'admin' && (
                    <button
                      type="button"
                      onClick={() => onToggleUserStatus(u)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {u.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
            <span className="font-bold text-slate-800">Data Privacy &amp; Governance:</span>{' '}
            All user data is encrypted in transit and at rest. In-app Admin View manages registered account profiles and active/suspended status, while every user&apos;s personal ledger (banks, cards, expenses, investments, and Nora chats) stays strictly private to their own account.
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
          <div className="flex items-center gap-2 text-emerald-700">
            <UserCheck className="h-4 w-4" />
            <h3 className="text-sm font-bold text-slate-900">User View Active</h3>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            You are viewing Clear Pocket as a standard user. Admin directory and account management controls are hidden, and all Dashboard screens show your private multi-currency personal finance workspace (banks, credit cards, expenses, bills, deadlines, investments, goals, and Nora AI).
          </p>
        </div>
      )}
    </section>
  );
}
