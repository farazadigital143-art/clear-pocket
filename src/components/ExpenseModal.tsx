import { useEffect, useState, type FormEvent } from 'react';
import { Building, CreditCard, Lock, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  BANK_ACCOUNT_TYPES,
  PAYMENT_SOURCES,
  formatCurrency,
  getTodayIso,
  type BankAccountType,
  type BankSummary,
  type CardSummary,
  type Currency,
  type PaymentSource,
} from '../lib/ledger';

interface ExpenseModalProps {
  currency: Currency;
  enabledCurrencies?: string[];
  categories: string[];
  cardSummaries: CardSummary[];
  bankSummaries: BankSummary[];
  isOpen: boolean;
  onClose: () => void;
  onAddCategory: (name: string) => Promise<void>;
  onRenameCategory?: (oldName: string, newName: string) => Promise<void>;
  onDeleteCategory?: (name: string) => Promise<void>;
  onQuickAddCard: (data: {
    name: string;
    creditLimit: number;
    openingBalance: number;
    dueDay: number;
    currency: Currency;
  }) => Promise<string | null>;
  onQuickAddBank: (data: {
    bankName: string;
    accountType: BankAccountType;
    openingBalance: number;
    currency: Currency;
  }) => Promise<string | null>;
  onSubmit: (data: {
    merchant: string;
    amount: number;
    currency: Currency;
    category: string;
    paymentSource: PaymentSource;
    paymentAccountId?: string;
    paymentAccountName?: string;
    date: string;
    note: string;
  }) => Promise<void>;
}

export function ExpenseModal({
  currency,
  enabledCurrencies = ['AED', 'INR'],
  categories,
  cardSummaries,
  bankSummaries,
  isOpen,
  onClose,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onQuickAddCard,
  onQuickAddBank,
  onSubmit,
}: ExpenseModalProps) {
  const [txCurrency, setTxCurrency] = useState<Currency>(currency);
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(categories[0] || 'Groceries');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatDraft, setNewCatDraft] = useState('');
  const [showManageCats, setShowManageCats] = useState(false);
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const [paymentSource, setPaymentSource] = useState<PaymentSource>('Bank');
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [selectedBankId, setSelectedBankId] = useState<string>('');

  // Quick add card
  const [showQuickCard, setShowQuickCard] = useState(false);
  const [quickCardName, setQuickCardName] = useState('');
  const [quickCardLimit, setQuickCardLimit] = useState('');
  const [quickCardDueDay, setQuickCardDueDay] = useState('15');

  // Quick add bank / debit card
  const [showQuickBank, setShowQuickBank] = useState(false);
  const [quickBankName, setQuickBankName] = useState('');
  const [quickBankType, setQuickBankType] = useState<BankAccountType>('Debit Card');
  const [quickBankBal, setQuickBankBal] = useState('');

  const [date, setDate] = useState(getTodayIso());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTxCurrency(currency);
  }, [currency]);

  const matchingCards = cardSummaries.filter((cs) => cs.card.currency === txCurrency);
  const matchingBanks = bankSummaries.filter((bs) => bs.bank.currency === txCurrency);

  useEffect(() => {
    if (paymentSource === 'Credit Card' && matchingCards.length > 0) {
      if (!matchingCards.some((c) => c.card.id === selectedCardId)) {
        setSelectedCardId(matchingCards[0].card.id);
      }
    }
    if ((paymentSource === 'Bank' || paymentSource === 'Savings') && matchingBanks.length > 0) {
      if (!matchingBanks.some((b) => b.bank.id === selectedBankId)) {
        setSelectedBankId(matchingBanks[0].bank.id);
      }
    }
  }, [paymentSource, txCurrency, matchingCards.length, matchingBanks.length]);

  if (!isOpen) return null;

  const selectableCategories = Array.from(
    new Set([...categories, ...(category ? [category] : [])])
  );

  async function handleAddCustomCategory() {
    const cleaned = newCatDraft.trim().slice(0, 40);
    if (!cleaned) return;
    await onAddCategory(cleaned);
    setCategory(cleaned);
    setNewCatDraft('');
    setShowNewCat(false);
  }

  async function handleRenameCategorySubmit(oldName: string) {
    const cleaned = renameDraft.trim().slice(0, 40);
    if (!cleaned || cleaned === oldName || !onRenameCategory) {
      setEditingCat(null);
      return;
    }
    await onRenameCategory(oldName, cleaned);
    if (category === oldName) setCategory(cleaned);
    setEditingCat(null);
    setRenameDraft('');
  }

  async function handleSaveQuickCard() {
    const name = quickCardName.trim().slice(0, 80);
    const limit = Number(quickCardLimit);
    const dueDay = Math.round(Math.min(31, Math.max(1, Number(quickCardDueDay) || 15)));
    if (!name || !Number.isFinite(limit) || limit <= 0) {
      setError('Enter a card name and valid credit limit.');
      return;
    }
    const newId = await onQuickAddCard({
      name,
      creditLimit: Math.round(limit * 100) / 100,
      openingBalance: 0,
      dueDay,
      currency: txCurrency,
    });
    if (newId) setSelectedCardId(newId);
    setQuickCardName('');
    setQuickCardLimit('');
    setShowQuickCard(false);
    setError('');
  }

  async function handleSaveQuickBank() {
    const bankName = quickBankName.trim().slice(0, 80);
    const openingBalance = Math.max(0, Number(quickBankBal || 0));
    if (!bankName) {
      setError('Enter a bank or debit card account name.');
      return;
    }
    const newId = await onQuickAddBank({
      bankName,
      accountType: quickBankType,
      openingBalance: Math.round(openingBalance * 100) / 100,
      currency: txCurrency,
    });
    if (newId) setSelectedBankId(newId);
    setQuickBankName('');
    setQuickBankBal('');
    setShowQuickBank(false);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const trimmedMerchant = merchant.trim().slice(0, 80);
    const numericAmount = Number(amount);

    // If user typed a new category without clicking "Add", use & save it automatically
    let chosenCategory = category.trim().slice(0, 40);
    if (showNewCat && newCatDraft.trim()) {
      chosenCategory = newCatDraft.trim().slice(0, 40);
      await onAddCategory(chosenCategory);
      setCategory(chosenCategory);
      setNewCatDraft('');
      setShowNewCat(false);
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 100000000) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    if (!chosenCategory || chosenCategory.length > 40) {
      setError('Choose or add an expense category.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Select a valid date.');
      return;
    }

    let accountId = '';
    let accountName = '';
    if (paymentSource === 'Credit Card') {
      const chosenCard = matchingCards.find((c) => c.card.id === selectedCardId)?.card;
      accountId = chosenCard?.id || '';
      accountName = chosenCard?.name || '';
    } else if (paymentSource === 'Bank' || paymentSource === 'Savings') {
      const chosenBank = matchingBanks.find((b) => b.bank.id === selectedBankId)?.bank;
      accountId = chosenBank?.id || '';
      accountName = chosenBank?.bankName || '';
    }

    try {
      setSubmitting(true);
      await onSubmit({
        merchant: trimmedMerchant,
        amount: Math.round(numericAmount * 100) / 100,
        currency: txCurrency,
        category: chosenCategory,
        paymentSource,
        paymentAccountId: accountId,
        paymentAccountName: accountName,
        date,
        note: note.trim().slice(0, 200),
      });
      setMerchant('');
      setAmount('');
      setNote('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save expense.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-expense-title"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="add-expense-title" className="font-display text-lg font-bold text-slate-900">
              Quick Add Expense
            </h2>
            <p className="text-xs text-slate-500">
              Pick or create your own category and exact Bank, Debit Card, Credit Card, or Cash.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Currency + Amount */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Currency</label>
              <select
                value={txCurrency}
                onChange={(e) => setTxCurrency(e.target.value as Currency)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-600"
              >
                {Array.from(new Set([currency, ...enabledCurrencies])).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Amount ({txCurrency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={txCurrency === 'INR' ? '450' : '65.00'}
                className="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
                required
              />
            </div>
          </div>

          {/* Category + Add / Modify Custom Categories */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">Category</label>
              <div className="flex items-center gap-2.5">
                {onRenameCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowManageCats((v) => !v);
                      setShowNewCat(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-600"
                  >
                    <Pencil className="h-3 w-3" />
                    Modify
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
              </div>
            </div>
            {/* Searchable Category Combobox (type to filter or create new) (#7) */}
            <div className="relative">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={catDropdownOpen ? categoryQuery : category}
                  onFocus={() => {
                    setCategoryQuery('');
                    setCatDropdownOpen(true);
                  }}
                  onChange={(e) => {
                    setCategoryQuery(e.target.value);
                    setCatDropdownOpen(true);
                  }}
                  onBlur={() => {
                    window.setTimeout(() => setCatDropdownOpen(false), 160);
                  }}
                  placeholder="Type to search or pick a category..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-16 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  {category}
                </span>
              </div>

              {catDropdownOpen && (
                <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                  {selectableCategories
                    .filter((c) =>
                      !categoryQuery.trim()
                        ? true
                        : c.toLowerCase().includes(categoryQuery.trim().toLowerCase())
                    )
                    .map((c) => (
                      <button
                        key={c}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setCategory(c);
                          setCategoryQuery('');
                          setCatDropdownOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                          category === c
                            ? 'bg-indigo-50 font-bold text-indigo-700'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{c}</span>
                        {category === c && <span className="text-[10px] text-indigo-600">Selected</span>}
                      </button>
                    ))}
                  {categoryQuery.trim() &&
                    !selectableCategories.some(
                      (c) => c.toLowerCase() === categoryQuery.trim().toLowerCase()
                    ) && (
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          const created = categoryQuery.trim().slice(0, 40);
                          void onAddCategory(created);
                          setCategory(created);
                          setCategoryQuery('');
                          setCatDropdownOpen(false);
                        }}
                        className="mt-1 flex w-full items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-left text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Create &amp; select &ldquo;{categoryQuery.trim().slice(0, 40)}&rdquo;
                      </button>
                    )}
                </div>
              )}
            </div>

            {showNewCat && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newCatDraft}
                  onChange={(e) => setNewCatDraft(e.target.value)}
                  maxLength={40}
                  placeholder="e.g., Medical, Kids School, Travel"
                  className="flex-1 rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-600"
                />
                <button
                  type="button"
                  onClick={() => void handleAddCustomCategory()}
                  className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Add
                </button>
              </div>
            )}

            {showManageCats && (
              <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  Rename or delete expense categories
                </p>
                {selectableCategories.map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-slate-200/70"
                  >
                    {editingCat === cat ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          maxLength={40}
                          className="flex-1 rounded border border-indigo-300 px-2 py-0.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleRenameCategorySubmit(cat)}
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
                              title={`Rename ${cat}`}
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          )}
                          {onDeleteCategory && (
                            <button
                              type="button"
                              onClick={() => void onDeleteCategory(cat)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title={`Delete custom category ${cat}`}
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
          </div>

          {/* Optional Merchant */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Merchant <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              maxLength={80}
              placeholder="Leave blank to track by category only"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>

          {/* Paid From + Specific Bank/Debit Card OR Specific Credit Card Dropdown */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Paid From</label>
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_SOURCES.map((src) => {
                const active = paymentSource === src;
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setPaymentSource(src)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    {src}
                  </button>
                );
              })}
            </div>

            {/* Multiple Bank / Debit Card / Savings Sub-Dropdown */}
            {(paymentSource === 'Bank' || paymentSource === 'Savings') && (
              <div className="mt-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                    <Building className="h-3.5 w-3.5" />
                    Select Bank / Debit Card ({txCurrency})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickBank((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    New Bank / Debit
                  </button>
                </div>

                {matchingBanks.length > 0 ? (
                  <select
                    value={selectedBankId}
                    onChange={(e) => setSelectedBankId(e.target.value)}
                    className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-600"
                  >
                    {matchingBanks.map((bs) => (
                      <option key={bs.bank.id} value={bs.bank.id}>
                        {bs.bank.bankName} ({bs.bank.accountType}) · Bal {formatCurrency(bs.currentBalance, bs.bank.currency)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    No {txCurrency} bank accounts yet — click &ldquo;+ New Bank&rdquo; to add one.
                  </p>
                )}

                {showQuickBank && (
                  <div className="mt-2 space-y-2 border-t border-emerald-200/60 pt-2">
                    <p className="flex items-center gap-1 text-[10px] font-semibold text-emerald-900">
                      <Lock className="h-3 w-3" />
                      Nickname &amp; balance only — never enter bank account numbers.
                    </p>
                    <input
                      type="text"
                      value={quickBankName}
                      onChange={(e) => setQuickBankName(e.target.value)}
                      maxLength={80}
                      placeholder="Bank nickname (e.g., ENBD Salary, HDFC Bank)"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={quickBankType}
                        onChange={(e) => setQuickBankType(e.target.value as BankAccountType)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      >
                        {BANK_ACCOUNT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={quickBankBal}
                        onChange={(e) => setQuickBankBal(e.target.value)}
                        placeholder={`Balance (${txCurrency})`}
                        className="tabular-nums rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveQuickBank}
                      className="w-full rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white"
                    >
                      Save Bank Account
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Multiple Credit Cards Sub-Dropdown */}
            {paymentSource === 'Credit Card' && (
              <div className="mt-2.5 rounded-xl border border-indigo-100 bg-[#F5F6FF] p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#434CD8]">
                    <CreditCard className="h-3.5 w-3.5" />
                    Select Credit Card ({txCurrency})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickCard((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#525CEB] hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    New Card
                  </button>
                </div>

                {matchingCards.length > 0 ? (
                  <select
                    value={selectedCardId}
                    onChange={(e) => setSelectedCardId(e.target.value)}
                    className="w-full rounded-lg border border-indigo-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#525CEB]"
                  >
                    {matchingCards.map((cs) => (
                      <option key={cs.card.id} value={cs.card.id}>
                        {cs.card.name} · Avail {formatCurrency(cs.availableCredit, cs.card.currency)} · Due {cs.card.dueDay}th
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    No {txCurrency} credit cards yet — click &ldquo;+ New Card&rdquo; to link one.
                  </p>
                )}

                {showQuickCard && (
                  <div className="mt-2 space-y-2 border-t border-indigo-100 pt-2">
                    <input
                      type="text"
                      value={quickCardName}
                      onChange={(e) => setQuickCardName(e.target.value)}
                      maxLength={80}
                      placeholder="Card name (e.g., ENBD Visa, HDFC Regalia)"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-0.5 block text-[10px] font-bold text-slate-600">
                          Credit Limit ({txCurrency})
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={quickCardLimit}
                          onChange={(e) => setQuickCardLimit(e.target.value)}
                          placeholder={`e.g., 25000`}
                          className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] font-bold text-slate-600">
                          Statement Due Day (1–31)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="31"
                          value={quickCardDueDay}
                          onChange={(e) => setQuickCardDueDay(e.target.value)}
                          placeholder="15"
                          className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveQuickCard}
                      className="w-full rounded-lg bg-[#525CEB] py-1.5 text-xs font-semibold text-white"
                    >
                      Save Credit Card
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#525CEB]"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                placeholder="Optional note"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#525CEB]"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#525CEB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#434CD8] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
