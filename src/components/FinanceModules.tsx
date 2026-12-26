import { useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  Building,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  EyeOff,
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
  PAYMENT_SOURCES,
  formatCurrency,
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

/* ==================== 1. EDITABLE MULTIPLE INCOME SOURCES ==================== */
interface IncomeSourcesPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  showAllCurrencies: boolean;
  incomes: IncomeSourceRecord[];
  incomeCategories: string[];
  multiCurrency: MultiCurrencyTotals;
  canHide: boolean;
  onHide: () => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
  onAddIncome: (data: {
    name: string;
    incomeType: string;
    amount: number;
    currency: Currency;
  }) => Promise<void>;
  onUpdateIncome: (
    id: string,
    updates: { name: string; incomeType: string; amount: number; currency: Currency }
  ) => Promise<void>;
  onDeleteIncome: (id: string) => Promise<void>;
}

export function IncomeSourcesPanel({
  currency,
  enabledCurrencies,
  showAllCurrencies,
  incomes,
  incomeCategories,
  multiCurrency,
  canHide,
  onHide,
  onAddCategory,
  onAddIncome,
  onUpdateIncome,
  onDeleteIncome,
}: IncomeSourcesPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [incomeType, setIncomeType] = useState<string>(incomeCategories[0] || 'Salary');
  const [amount, setAmount] = useState('');
  const [incCurrency, setIncCurrency] = useState<Currency>(currency);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatDraft, setNewCatDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const visibleIncomes = showAllCurrencies
    ? incomes
    : incomes.filter((i) => i.currency === currency);

  function resetForm() {
    setEditingId(null);
    setName('');
    setIncomeType(incomeCategories[0] || 'Salary');
    setAmount('');
    setIncCurrency(currency);
  }

  function startEdit(inc: IncomeSourceRecord) {
    setEditingId(inc.id);
    setName(inc.name);
    setIncomeType(inc.incomeType);
    setAmount(String(inc.amount));
    setIncCurrency(inc.currency);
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim().slice(0, 80);
    const num = Number(amount);
    if (!trimmed || !Number.isFinite(num) || num <= 0) return;
    try {
      setSaving(true);
      const payload = {
        name: trimmed,
        incomeType: incomeType.trim().slice(0, 40) || 'Other',
        amount: Math.round(num * 100) / 100,
        currency: incCurrency,
      };
      if (editingId) {
        await onUpdateIncome(editingId, payload);
      } else {
        await onAddIncome(payload);
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#525CEB]">
            <Briefcase className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Multiple Monthly Income Sources</h2>
            <p className="tabular-nums text-xs text-slate-500">
              Earned: <span className="font-bold text-slate-800">{formatCurrency(multiCurrency.aedIncome, 'AED')}</span>{' '}
              + <span className="font-bold text-slate-800">{formatCurrency(multiCurrency.inrIncome, 'INR')}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (showForm && editingId) resetForm();
              else setShowForm((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[#525CEB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#434CD8]"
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
          className="mb-4 space-y-2.5 rounded-xl border border-indigo-200 bg-[#F5F6FF] p-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#434CD8]">
              {editingId ? 'Edit Income Source' : 'Add New Income Source'}
            </span>
            <button
              type="button"
              onClick={() => setShowNewCat((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#525CEB] hover:underline"
            >
              <Plus className="h-3 w-3" />
              Add Income Category
            </button>
          </div>

          {showNewCat && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatDraft}
                onChange={(e) => setNewCatDraft(e.target.value)}
                maxLength={40}
                placeholder="e.g., Hotel Profit, Bonus, Royalty, Dividend"
                className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleCreateCat}
                className="rounded-lg bg-[#525CEB] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <select
              value={incCurrency}
              onChange={(e) => setIncCurrency(e.target.value as Currency)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-bold sm:col-span-2"
            >
              <CurrencyOptions list={enabledCurrencies} current={currency} />
            </select>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="e.g., UAE Salary, Kochi Rental"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:col-span-4"
              required
            />
            <select
              value={incomeType}
              onChange={(e) => setIncomeType(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs sm:col-span-3"
            >
              {incomeCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Amount (${incCurrency})`}
              className="tabular-nums rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:col-span-3"
              required
            />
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
              className="rounded-lg bg-[#525CEB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#434CD8]"
            >
              {saving ? 'Saving...' : editingId ? 'Update Income' : 'Save Income'}
            </button>
          </div>
        </form>
      )}

      {visibleIncomes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
          No income sources added yet. Click &ldquo;Add Income&rdquo; to track Salary, Rental, or Investment streams.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleIncomes.map((inc) => (
            <div
              key={inc.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E9F4] bg-gradient-to-b from-white to-[#F7F8FE] px-3.5 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block rounded-full bg-[#EEF0FF] px-2 py-0.5 text-[10px] font-bold text-[#525CEB]">
                    {inc.incomeType}
                  </span>
                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                    {inc.currency}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-slate-800">{inc.name}</p>
                <p className="tabular-nums text-base font-extrabold text-slate-900">
                  {formatCurrency(inc.amount, inc.currency)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => startEdit(inc)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EEF0FF] hover:text-[#525CEB]"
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
          ))}
        </div>
      )}
    </section>
  );
}

/* ==================== 2. MULTIPLE BANK ACCOUNTS MANAGER (#3) ==================== */
interface BankAccountsPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  bankSummaries: BankSummary[];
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
  bankSummaries,
  onAddBank,
  onUpdateBank,
  onDeleteBank,
}: BankAccountsPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bankName, setBankName] = useState('');
  const [accountType, setAccountType] = useState<BankAccountType>('Salary');
  const [openingBalance, setOpeningBalance] = useState('');
  const [bankCurrency, setBankCurrency] = useState<Currency>(currency);
  const [saving, setSaving] = useState(false);

  function resetForm() {
    setEditingId(null);
    setBankName('');
    setAccountType('Salary');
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = bankName.trim().slice(0, 80);
    const bal = Math.max(0, Number(openingBalance || 0));
    if (!trimmed) return;
    try {
      setSaving(true);
      const payload = {
        bankName: trimmed,
        accountType,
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
    <section className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Building className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Bank Accounts — Balances &amp; Bank-Linked Spends ({currency})
            </h2>
            <p className="text-xs text-slate-500">
              Add or edit multiple AED or INR bank accounts (Salary, Savings, Current, Business).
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
          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? 'Close' : 'Add Bank Account'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800">
              {editingId ? 'Edit Bank Account' : 'Add New Bank Account'}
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
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Currency
              </label>
              <select
                value={bankCurrency}
                onChange={(e) => setBankCurrency(e.target.value as Currency)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-bold"
              >
                <CurrencyOptions list={enabledCurrencies} current={currency} />
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Bank Name
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                maxLength={80}
                placeholder="e.g., Emirates NBD, ADCB, HDFC"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Account Type
              </label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as BankAccountType)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              >
                {BANK_ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Opening Balance
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder={`0 (${bankCurrency})`}
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                required
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {saving ? 'Saving...' : editingId ? 'Update Bank' : 'Save Bank'}
              </button>
            </div>
          </div>
        </form>
      )}

      {bankSummaries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
          No {currency} bank accounts added yet. Click &ldquo;Add Bank Account&rdquo; to track multiple banks.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {bankSummaries.map((bs) => (
            <div
              key={bs.bank.id}
              className="rounded-xl border border-emerald-200/70 bg-gradient-to-br from-emerald-900 to-teal-800 p-4 text-white shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                    {bs.bank.currency} · {bs.bank.accountType} Account
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold">{bs.bank.bankName}</h3>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(bs)}
                    className="rounded-lg p-1 text-white/75 hover:bg-white/15 hover:text-white"
                    aria-label={`Edit ${bs.bank.bankName}`}
                    title="Edit bank account"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBank(bs.bank.id)}
                    className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-rose-200"
                    aria-label={`Delete ${bs.bank.bankName}`}
                    title="Delete bank account"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="tabular-nums mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-[10px] text-emerald-200">Opening</p>
                  <p className="font-semibold">{formatCurrency(bs.bank.openingBalance, bs.bank.currency)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-emerald-200">Spent</p>
                  <p className="font-bold text-amber-300">
                    -{formatCurrency(bs.monthlySpend, bs.bank.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-emerald-200">Current Balance</p>
                  <p className="font-extrabold text-emerald-200">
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

/* ==================== 3. MULTIPLE CREDIT CARDS MANAGER (#3) ==================== */
interface CreditCardsPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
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
    <section className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <CreditCard className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Credit Cards — Spend, Balance &amp; Statement Due Dates ({currency})
            </h2>
            <p className="text-xs text-slate-500">
              Add or edit multiple credit cards and pick the exact card when logging expenses.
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
          className="inline-flex items-center gap-1 rounded-xl bg-[#525CEB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#434CD8]"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? 'Close' : 'Add Credit Card'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 space-y-3 rounded-xl border border-indigo-200 bg-[#F5F6FF] p-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#434CD8]">
              {editingId ? 'Edit Credit Card Details' : 'Add New Credit Card'}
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

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Currency
              </label>
              <select
                value={cardCurrency}
                onChange={(e) => setCardCurrency(e.target.value as Currency)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-bold"
              >
                <CurrencyOptions list={enabledCurrencies} current={currency} />
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Card Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                placeholder="e.g., ENBD Titanium, HDFC Regalia"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Credit Limit
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                placeholder="e.g., 25000"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Previous Balance
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder="Opening / Unpaid"
                title="Existing unpaid balance carried on this card before this month"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div className="sm:col-span-1">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Due Day
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                placeholder="1-31"
                title="Monthly statement payment due day (1–31)"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                required
              />
            </div>

            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-[#525CEB] px-3 py-2 text-xs font-semibold text-white hover:bg-[#434CD8]"
              >
                {saving ? 'Saving...' : editingId ? 'Update Card' : 'Save Card'}
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            <span className="font-semibold text-slate-700">Previous Balance</span> = unpaid amount already on the card ·{' '}
            <span className="font-semibold text-slate-700">Due Day (1–31)</span> = day of each month your card statement is due.
          </p>
        </form>
      )}

      {cardSummaries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
          No {currency} credit cards added yet. Add a card to track per-card spending, balance, and statement due day.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {cardSummaries.map((cs) => (
            <div
              key={cs.card.id}
              className="rounded-xl border border-[#E6E9F4] bg-gradient-to-br from-slate-900 to-[#2E356B] p-4 text-white shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                    {cs.card.currency} · Statement Due Day {cs.card.dueDay}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold">{cs.card.name}</h3>
                </div>
                <div className="flex items-center gap-1">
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
                  <p className="font-bold">{formatCurrency(cs.monthlySpend, cs.card.currency)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-indigo-200">Total Balance</p>
                  <p className="font-bold text-amber-300">
                    {formatCurrency(cs.totalUsed, cs.card.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-indigo-200">Available</p>
                  <p className="font-bold text-emerald-300">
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
                <div className="tabular-nums mt-1 flex justify-between text-[10px] text-indigo-200">
                  <span>{Math.round(cs.utilizationPct)}% of limit used · Prev Bal: {formatCurrency(cs.card.openingBalance, cs.card.currency)}</span>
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

/* ==================== 4. SUBSCRIPTIONS & PERIODICAL BILLS ==================== */
interface BillsPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  bills: RecurringBillRecord[];
  compact?: boolean;
  canHide?: boolean;
  onHide?: () => Promise<void>;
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
}

export function BillsPanel({
  currency,
  enabledCurrencies,
  bills,
  compact = false,
  canHide = false,
  onHide,
  onAddBill,
  onRecordBillPaid,
  onDeleteBill,
}: BillsPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [billType, setBillType] = useState('Subscription');
  const [amount, setAmount] = useState('');
  const [billCurrency, setBillCurrency] = useState<Currency>(currency);
  const [frequency, setFrequency] = useState<BillFrequency>('Monthly');
  const [nextDueDate, setNextDueDate] = useState(getTodayIso());
  const [paymentSource, setPaymentSource] = useState<PaymentSource>('Credit Card');
  const [saving, setSaving] = useState(false);

  const scopedBills = bills.filter((b) => b.currency === currency);
  const avatarColors = [
    'bg-rose-600 text-white',
    'bg-emerald-600 text-white',
    'bg-slate-900 text-white',
    'bg-[#525CEB] text-white',
    'bg-amber-500 text-white',
  ];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim().slice(0, 80);
    const num = Number(amount);
    if (!trimmed || !Number.isFinite(num) || num <= 0) return;
    try {
      setSaving(true);
      await onAddBill({
        name: trimmed,
        billType,
        amount: Math.round(num * 100) / 100,
        currency: billCurrency,
        frequency,
        nextDueDate,
        paymentSource,
      });
      setName('');
      setAmount('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <CalendarClock className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Bills &amp; Subscriptions</h2>
            {!compact && (
              <p className="text-xs text-slate-500">
                Telephone, Loan EMIs, Netflix, Internet &amp; periodical bills.
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setBillCurrency(currency);
              setShowForm((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[#525CEB] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#434CD8]"
          >
            <Plus className="h-3 w-3" />
            Add Bill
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
          className="mb-4 space-y-2 rounded-xl border border-indigo-200 bg-[#F5F6FF] p-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="e.g., Telephone, Car Loan, Netflix"
              className="col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              required
            />
            <select
              value={billType}
              onChange={(e) => setBillType(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
            >
              {BILL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as BillFrequency)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
            >
              {BILL_FREQUENCIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Amount (${billCurrency})`}
              className="tabular-nums rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              required
            />
            <input
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
              required
            />
            <select
              value={paymentSource}
              onChange={(e) => setPaymentSource(e.target.value as PaymentSource)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
            >
              {PAYMENT_SOURCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={billCurrency}
              onChange={(e) => setBillCurrency(e.target.value as Currency)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold"
            >
              <CurrencyOptions list={enabledCurrencies} current={currency} />
            </select>
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg px-2.5 py-1 text-xs text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#525CEB] px-3 py-1 text-xs font-semibold text-white"
            >
              {saving ? 'Saving...' : 'Save Bill'}
            </button>
          </div>
        </form>
      )}

      {scopedBills.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
          No {currency} recurring bills yet. Click &ldquo;+ Add Bill&rdquo; to schedule telephone, loans, or Netflix.
        </p>
      ) : (
        <div className="space-y-2.5">
          {scopedBills.map((bill, idx) => (
            <div
              key={bill.id}
              className="flex items-center justify-between gap-2.5 rounded-xl border border-[#EEF0F7] bg-[#FAFBFD] px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                    avatarColors[idx % avatarColors.length]
                  }`}
                >
                  {bill.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">{bill.name}</p>
                  <p className="tabular-nums text-[10px] text-slate-500">
                    {bill.billType} · {bill.frequency} · Due {bill.nextDueDate}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="tabular-nums text-xs font-extrabold text-slate-900">
                  {formatCurrency(bill.amount, bill.currency)}
                </span>
                <button
                  type="button"
                  onClick={() => onRecordBillPaid(bill)}
                  title="Log this bill as paid in Expenses"
                  className="rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  Pay
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBill(bill.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label={`Delete ${bill.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ==================== 5. ACCOUNTS PAYABLE & RECEIVABLES WITH DEADLINES + PENDING DAYS (#2) ==================== */
interface PayablesReceivablesPanelProps {
  currency: Currency;
  enabledCurrencies?: string[];
  debts: DebtLedgerRecord[];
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
  onToggleDebtStatus: (debt: DebtLedgerRecord) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
}

export function PayablesReceivablesPanel({
  currency,
  enabledCurrencies,
  debts,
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

  // Sort open items first by soonest deadline
  const scopedDebts = debts
    .filter((d) => d.currency === currency)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
    });

  const overdueCount = scopedDebts.filter(
    (d) => d.status === 'open' && getDeadlineInfo(d.dueDate).urgency === 'overdue'
  ).length;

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

  return (
    <section className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-[#525CEB]">
            <Scale className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Accounts Payable &amp; Receivables ({currency})
              </h2>
              {overdueCount > 0 && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  {overdueCount} Overdue
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Track deadlines to pay &amp; receive with live pending days countdown.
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
            className="inline-flex items-center gap-1 rounded-xl bg-[#525CEB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#434CD8]"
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
        <div className="rounded-xl border border-indigo-200/70 bg-[#EEF0FF]/60 p-3">
          <p className="text-[10px] font-bold uppercase text-[#525CEB]">Net Position</p>
          <p className="tabular-nums mt-1 text-sm font-extrabold text-slate-900">
            {formatCurrency(totalReceivables - totalPayables, currency)}
          </p>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 space-y-2.5 rounded-xl border border-indigo-200 bg-[#F5F6FF] p-3.5"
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
                Person / Party
              </label>
              <input
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                maxLength={80}
                placeholder="Name or company"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                required
              />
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
              <label className="mb-1 block text-[10px] font-bold text-[#434CD8]">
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
              className="rounded-lg bg-[#525CEB] px-4 py-1.5 text-xs font-semibold text-white"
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
                : 'bg-[#EEF0FF] text-[#434CD8] ring-indigo-200/70';

            return (
              <div
                key={debt.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                  isSettled
                    ? 'border-slate-100 bg-slate-50/70 opacity-65'
                    : 'border-[#E6E9F4] bg-[#FAFBFD]'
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
                      {!isSettled && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${deadlineBadgeStyle}`}
                        >
                          <Clock className="h-2.5 w-2.5" />
                          {deadline.label}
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
                    onClick={() => onToggleDebtStatus(debt)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                      isSettled
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {isSettled ? 'Settled' : 'Mark Settled'}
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
