import { useState, type FormEvent } from 'react';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Coins,
  EyeOff,
  Landmark,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_ASSET_SUBCATEGORIES,
  GOLD_KARATS,
  computeAssetMonthlyProfitShare,
  formatCurrency,
  getDeadlineInfo,
  getTodayIso,
  type AssetHoldingRecord,
  type Currency,
  type MultiCurrencyTotals,
} from '../lib/ledger';

interface InvestmentSectionProps {
  currency: Currency;
  enabledCurrencies?: string[];
  showAllCurrencies: boolean;
  assets: AssetHoldingRecord[];
  assetCategories: string[];
  customSubCategories?: string[];
  multiCurrency: MultiCurrencyTotals;
  canHide: boolean;
  onHide: () => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
  onRenameCategory?: (oldName: string, newName: string) => Promise<void>;
  onDeleteCategory?: (name: string) => Promise<void>;
  onAddSubCategory?: (name: string) => Promise<void>;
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
}

export function InvestmentSection({
  currency,
  enabledCurrencies = ['AED', 'INR'],
  showAllCurrencies,
  assets,
  assetCategories,
  customSubCategories = [],
  multiCurrency,
  canHide,
  onHide,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddSubCategory,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
}: InvestmentSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatDraft, setNewCatDraft] = useState('');
  const [showManageCats, setShowManageCats] = useState(false);
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Form fields
  const [assetCurrency, setAssetCurrency] = useState<Currency>(currency);
  const [assetType, setAssetType] = useState<string>('Gold');
  const [subCategory, setSubCategory] = useState<string>('22K Gold');
  const [showNewSubCat, setShowNewSubCat] = useState(false);
  const [newSubCatDraft, setNewSubCatDraft] = useState('');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [karat, setKarat] = useState('24K');
  const [value, setValue] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(getTodayIso());
  const [monthlyRevenue, setMonthlyRevenue] = useState('');
  const [monthlyExpense, setMonthlyExpense] = useState('');
  const [shareRatio, setShareRatio] = useState('100');
  const [dividendDueDate, setDividendDueDate] = useState('');
  const [dividendBooked, setDividendBooked] = useState(false);
  const [profitBooked, setProfitBooked] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Gold Top-Up inline state
  const [topUpId, setTopUpId] = useState<string | null>(null);
  const [topUpGrams, setTopUpGrams] = useState('');
  const [topUpKarat, setTopUpKarat] = useState('24K');
  const [topUpValue, setTopUpValue] = useState('');
  const [toppingUp, setToppingUp] = useState(false);

  const visibleAssets = showAllCurrencies
    ? assets
    : assets.filter((a) => a.currency === currency);

  const isPreciousMetal = /^(gold|silver)$/i.test(assetType);

  const selectableCategories = Array.from(
    new Set([...assetCategories, ...(assetType ? [assetType] : [])])
  );

  const presetSubCats = DEFAULT_ASSET_SUBCATEGORIES[assetType] || [];
  const existingAssetSubCats = assets
    .filter((a) => a.assetType === assetType && a.subCategory)
    .map((a) => String(a.subCategory));
  const subCategoryOptions = Array.from(
    new Set([
      ...presetSubCats,
      ...customSubCategories,
      ...existingAssetSubCats,
      ...(subCategory ? [subCategory] : []),
    ])
  );

  function resetForm() {
    setEditingId(null);
    setAssetCurrency(currency);
    setAssetType('Gold');
    setSubCategory('22K Gold');
    setName('');
    setQuantity('');
    setWeightGrams('');
    setKarat('24K');
    setValue('');
    setPurchasePrice('');
    setPurchaseDate(getTodayIso());
    setMonthlyRevenue('');
    setMonthlyExpense('');
    setShareRatio('100');
    setDividendDueDate('');
    setDividendBooked(false);
    setProfitBooked(false);
    setNote('');
  }

  function startEdit(asset: AssetHoldingRecord) {
    setEditingId(asset.id);
    setAssetCurrency(asset.currency);
    setAssetType(asset.assetType);
    setSubCategory(asset.subCategory || '');
    setName(asset.name);
    setQuantity(asset.quantity || '');
    setWeightGrams(asset.weightGrams ? String(asset.weightGrams) : '');
    setKarat(asset.karat || '24K');
    setValue(String(asset.value));
    setPurchasePrice(asset.purchasePrice ? String(asset.purchasePrice) : '');
    setPurchaseDate(asset.purchaseDate || '');
    setMonthlyRevenue(asset.monthlyRevenue ? String(asset.monthlyRevenue) : '');
    setMonthlyExpense(asset.monthlyExpense ? String(asset.monthlyExpense) : '');
    setShareRatio(String(asset.shareRatio ?? 100));
    setDividendDueDate(asset.dividendDueDate || '');
    setDividendBooked(Boolean(asset.dividendBooked));
    setProfitBooked(Boolean(asset.profitBooked));
    setNote(asset.note || '');
    setShowForm(true);
  }

  async function handleCreateCategory() {
    const cleaned = newCatDraft.trim().slice(0, 40);
    if (!cleaned) return;
    await onAddCategory(cleaned);
    setAssetType(cleaned);
    setNewCatDraft('');
    setShowNewCat(false);
  }

  async function handleRenameCatSubmit(oldName: string) {
    const cleaned = renameDraft.trim().slice(0, 40);
    if (!cleaned || cleaned === oldName || !onRenameCategory) {
      setEditingCat(null);
      return;
    }
    await onRenameCategory(oldName, cleaned);
    if (assetType === oldName) setAssetType(cleaned);
    setEditingCat(null);
    setRenameDraft('');
  }

  async function handleCreateSubCategory() {
    const cleaned = newSubCatDraft.trim().slice(0, 40);
    if (!cleaned) return;
    if (onAddSubCategory) {
      await onAddSubCategory(cleaned);
    }
    setSubCategory(cleaned);
    setNewSubCatDraft('');
    setShowNewSubCat(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim().slice(0, 80);
    const numVal = Number(value);
    if (!trimmedName || !Number.isFinite(numVal) || numVal <= 0) return;

    let chosenCat = assetType.trim().slice(0, 40) || 'Gold';
    if (showNewCat && newCatDraft.trim()) {
      chosenCat = newCatDraft.trim().slice(0, 40);
      await onAddCategory(chosenCat);
      setAssetType(chosenCat);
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

    const grams = Math.max(0, Number(weightGrams || 0));
    const buyPrice = Math.max(0, Number(purchasePrice || 0));
    const rev = Math.max(0, Number(monthlyRevenue || 0));
    const exp = Math.max(0, Number(monthlyExpense || 0));
    const ratio = Math.min(100, Math.max(0, Number(shareRatio === '' ? 100 : shareRatio)));

    const computedQty = isPreciousMetal && grams > 0
      ? `${grams}g · ${karat}`
      : quantity.trim().slice(0, 40) || (ratio < 100 ? `${ratio}% Share` : '');

    try {
      setSaving(true);
      const payload = {
        name: trimmedName,
        assetType: chosenCat,
        subCategory: chosenSub,
        quantity: computedQty,
        weightGrams: grams,
        karat: isPreciousMetal ? karat : '',
        value: Math.round(numVal * 100) / 100,
        purchasePrice: Math.round(buyPrice * 100) / 100,
        purchaseDate: /^\d{4}-\d{2}-\d{2}$/.test(purchaseDate) ? purchaseDate : '',
        monthlyRevenue: Math.round(rev * 100) / 100,
        monthlyExpense: Math.round(exp * 100) / 100,
        shareRatio: ratio,
        dividendDueDate: /^\d{4}-\d{2}-\d{2}$/.test(dividendDueDate) ? dividendDueDate : '',
        dividendBooked,
        profitBooked,
        currency: assetCurrency,
        note: note.trim().slice(0, 200),
      };

      if (editingId) {
        await onUpdateAsset(editingId, payload);
      } else {
        await onAddAsset(payload);
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleTopUpSubmit(asset: AssetHoldingRecord, e: FormEvent) {
    e.preventDefault();
    const addGrams = Number(topUpGrams);
    const addVal = Number(topUpValue);
    if (!Number.isFinite(addGrams) || addGrams <= 0 || !Number.isFinite(addVal) || addVal <= 0) {
      return;
    }
    try {
      setToppingUp(true);
      const nextGrams = Math.round(((asset.weightGrams || 0) + addGrams) * 100) / 100;
      const nextVal = Math.round((asset.value + addVal) * 100) / 100;
      const nextBuy = Math.round(((asset.purchasePrice || asset.value) + addVal) * 100) / 100;
      await onUpdateAsset(asset.id, {
        weightGrams: nextGrams,
        karat: topUpKarat,
        quantity: `${nextGrams}g · ${topUpKarat}`,
        value: nextVal,
        purchasePrice: nextBuy,
      });
      setTopUpId(null);
      setTopUpGrams('');
      setTopUpValue('');
    } finally {
      setToppingUp(false);
    }
  }

  const formNetProfit = Number(monthlyRevenue || 0) - Number(monthlyExpense || 0);
  const formRatio = Math.min(100, Math.max(0, Number(shareRatio === '' ? 100 : shareRatio)));
  const formUserProfit = Math.round(formNetProfit * (formRatio / 100) * 100) / 100;

  const portfolioLine = (multiCurrency.byCurrency || [])
    .filter((row) => row.assets > 0 || enabledCurrencies.includes(row.code))
    .map((row) => formatCurrency(row.assets, row.code))
    .join(' · ');

  return (
    <section className="cp-surface rounded-2xl p-5">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <Coins className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Asset Investments (Gold, Silver, Land, Hotels &amp; More)
            </h2>
            <p className="tabular-nums text-xs text-slate-500">
              Portfolio: <span className="font-bold text-slate-800">{portfolioLine || formatCurrency(multiCurrency.aedAssets, 'AED')}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (showForm && editingId) {
                resetForm();
              } else {
                setShowForm((v) => !v);
              }
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {showForm ? 'Close' : 'Add Investment'}
          </button>
          {canHide && (
            <button
              type="button"
              onClick={onHide}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Hide Asset Investments"
              aria-label="Hide Asset Investments"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Investment Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-indigo-800">
              {editingId ? 'Edit Investment Holding' : 'New Investment Holding'}
            </p>
            <div className="flex items-center gap-3">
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
            </div>
          </div>

          {showManageCats && (
            <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2.5">
              <p className="text-[10px] font-semibold uppercase text-slate-400">
                Rename or delete investment categories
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

          {/* Category Pills */}
          <div className="flex flex-wrap gap-1.5">
            {selectableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setAssetType(cat);
                  const nextPresets = DEFAULT_ASSET_SUBCATEGORIES[cat] || [];
                  setSubCategory(nextPresets[0] || '');
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  assetType === cat
                    ? 'bg-indigo-600 text-white'
                    : 'border border-indigo-100 bg-white text-slate-700 hover:bg-indigo-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Subcategory Picker + Custom Subcategory (#15) */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-slate-700">
                Subcategory for {assetType} <span className="font-normal text-slate-400">(e.g. 22K Gold, 24K Gold, Hotel, Villa)</span>
              </label>
              <button
                type="button"
                onClick={() => setShowNewSubCat((v) => !v)}
                className="inline-flex items-center gap-0.5 text-[11px] font-bold text-indigo-600 hover:underline"
              >
                <Plus className="h-3 w-3" />
                Add Subcategory
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
              >
                <option value="">None / General</option>
                {subCategoryOptions.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
            {showNewSubCat && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newSubCatDraft}
                  onChange={(e) => setNewSubCatDraft(e.target.value)}
                  maxLength={40}
                  placeholder="e.g., 22K Coin, Beach Resort, Boutique Hotel"
                  className="flex-1 rounded-lg border border-indigo-200 bg-indigo-50/40 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleCreateSubCategory()}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          {showNewCat && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatDraft}
                onChange={(e) => setNewCatDraft(e.target.value)}
                maxLength={40}
                placeholder="e.g., Commercial Land, Resort, Mutual Fund, Crypto"
                className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleCreateCategory}
                className="rounded-lg bg-[#525CEB] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add Category
              </button>
            </div>
          )}

          {/* Core Identity & Value */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <select
              value={assetCurrency}
              onChange={(e) => setAssetCurrency(e.target.value as Currency)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-800 sm:col-span-2"
            >
              {Array.from(new Set([currency, ...enabledCurrencies])).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder={
                isPreciousMetal
                  ? 'e.g., 24K Gold Bullion / Sovereign Coins'
                  : 'e.g., Highway Land & Hotel Project'
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 sm:col-span-5"
              required
            />
            <input
              type="number"
              min="1"
              step="0.01"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={`Current Value (${assetCurrency})`}
              className="tabular-nums rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 sm:col-span-3"
              required
            />
            <input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              title="Purchase Date"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 sm:col-span-2"
            />
          </div>

          {/* Gold / Silver Grams & Karats OR Purchase Price & Quantity */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {isPreciousMetal ? (
              <>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-amber-900">
                    Weight (Grams)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    placeholder="e.g., 25"
                    className="tabular-nums w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-amber-900">
                    Purity (Carats)
                  </label>
                  <select
                    value={karat}
                    onChange={(e) => setKarat(e.target.value)}
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    {GOLD_KARATS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Original Purchase Cost ({assetCurrency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    placeholder="Optional buy price"
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Purchase Price ({assetCurrency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    placeholder="e.g., Land / Project cost"
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Size / Units / Equity Label
                  </label>
                  <input
                    type="text"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    maxLength={40}
                    placeholder="e.g., 12,000 sqft, 40% Equity"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={200}
                    placeholder="Location, partners, remarks"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </>
            )}
          </div>

          {/* Monthly Business / Hotel / Rental Operating Returns + Share Ratio */}
          {!isPreciousMetal && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <Building2 className="h-3.5 w-3.5" />
                Monthly Returns &amp; Profit Share (Hotels, Rentals, Businesses — optional)
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Monthly Revenue ({assetCurrency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={monthlyRevenue}
                    onChange={(e) => setMonthlyRevenue(e.target.value)}
                    placeholder="0"
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Monthly Expense ({assetCurrency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={monthlyExpense}
                    onChange={(e) => setMonthlyExpense(e.target.value)}
                    placeholder="0"
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Your Share Ratio (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={shareRatio}
                    onChange={(e) => setShareRatio(e.target.value)}
                    placeholder="100"
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              {(Number(monthlyRevenue || 0) > 0 || Number(monthlyExpense || 0) > 0) && (
                <p className="tabular-nums mt-2 text-xs font-semibold text-emerald-900">
                  Monthly Net Profit: {formatCurrency(formNetProfit, assetCurrency)} → Your{' '}
                  {formRatio}% Share:{' '}
                  <span className="font-extrabold">
                    {formatCurrency(formUserProfit, assetCurrency)}/month
                  </span>
                </p>
              )}

              {/* Dividend Payout Date + Booked Status (#9) */}
              <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-emerald-200/70 pt-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Next Dividend / Payout Date
                  </label>
                  <input
                    type="date"
                    value={dividendDueDate}
                    onChange={(e) => setDividendDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={dividendBooked}
                      onChange={(e) => setDividendBooked(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-indigo-600"
                    />
                    Dividend Booked
                  </label>
                </div>
                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={profitBooked}
                      onChange={(e) => setProfitBooked(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-emerald-600"
                    />
                    Profit Booked
                  </label>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#525CEB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#434CD8] disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Investment' : 'Save Investment'}
            </button>
          </div>
        </form>
      )}

      {/* Holdings Grid */}
      {visibleAssets.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
          No investments recorded in this view. Click &ldquo;Add Investment&rdquo; to track Gold (grams/karats), Land, Hotels, or Stocks.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {visibleAssets.map((asset) => {
            const isMetal = /^(gold|silver)$/i.test(asset.assetType);
            const hasOps =
              Number(asset.monthlyRevenue || 0) > 0 || Number(asset.monthlyExpense || 0) > 0;
            const { netProfit, userShareProfit } = computeAssetMonthlyProfitShare(asset);
            const capitalGain =
              asset.purchasePrice && asset.purchasePrice > 0
                ? asset.value - asset.purchasePrice
                : null;
            const divInfo = asset.dividendDueDate ? getDeadlineInfo(asset.dividendDueDate) : null;

            return (
              <div
                key={asset.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E6E9F4] bg-gradient-to-b from-white to-[#FAF8FF] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ${
                          isMetal
                            ? 'bg-amber-100 text-amber-900 ring-amber-300/70'
                            : 'bg-indigo-50 text-indigo-700 ring-indigo-200/70'
                        }`}
                      >
                        <Landmark className="h-3 w-3" />
                        {asset.assetType}
                      </span>
                      {asset.subCategory && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                          {asset.subCategory}
                        </span>
                      )}
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {asset.currency}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(asset)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-[#EEF0FF] hover:text-[#525CEB]"
                        aria-label={`Edit ${asset.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAsset(asset.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${asset.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-2.5 text-sm font-bold text-slate-900">{asset.name}</p>

                  {/* Gold / Silver Weight & Carats */}
                  {isMetal && (asset.weightGrams || asset.karat) && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {asset.weightGrams ? (
                        <span className="tabular-nums rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200">
                          {asset.weightGrams}g
                        </span>
                      ) : null}
                      {asset.karat && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200">
                          {asset.karat}
                        </span>
                      )}
                    </div>
                  )}

                  {!isMetal && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                      {asset.quantity && <span className="font-medium">{asset.quantity}</span>}
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                        Share: {asset.shareRatio ?? 100}%
                      </span>
                    </div>
                  )}

                  <p className="tabular-nums mt-2 text-lg font-extrabold text-slate-900">
                    {formatCurrency(asset.value, asset.currency)}
                  </p>

                  {/* Purchase Price & Invested Date */}
                  {(asset.purchasePrice || asset.purchaseDate) && (
                    <p className="tabular-nums mt-1 text-[11px] text-slate-500">
                      {asset.purchasePrice
                        ? `Invested ${formatCurrency(asset.purchasePrice, asset.currency)}`
                        : 'Invested'}
                      {asset.purchaseDate ? ` on ${asset.purchaseDate}` : ''}
                      {capitalGain !== null && (
                        <span
                          className={`ml-1.5 font-bold ${
                            capitalGain >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          ({capitalGain >= 0 ? '+' : ''}
                          {formatCurrency(capitalGain, asset.currency)})
                        </span>
                      )}
                    </p>
                  )}

                  {/* Dividend Due Date + Booked / Profit Booked Interactive Toggles (#9) */}
                  {!isMetal && (
                    <div className="mt-2.5 space-y-1.5 rounded-xl border border-slate-200/80 bg-white p-2.5 text-[11px]">
                      {asset.dividendDueDate && divInfo && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                            <CalendarClock className="h-3.5 w-3.5 text-indigo-600" />
                            Dividend: {asset.dividendDueDate}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              divInfo.urgency === 'overdue'
                                ? 'bg-rose-100 text-rose-700'
                                : divInfo.urgency === 'today' || divInfo.urgency === 'soon'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-indigo-50 text-indigo-700'
                            }`}
                          >
                            {divInfo.label}
                          </span>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateAsset(asset.id, {
                              dividendBooked: !asset.dividendBooked,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            asset.dividendBooked
                              ? 'bg-emerald-600 text-white'
                              : 'border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {asset.dividendBooked ? 'Dividend Booked' : 'Dividend Pending'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateAsset(asset.id, {
                              profitBooked: !asset.profitBooked,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            asset.profitBooked
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {asset.profitBooked ? 'Profit Booked' : 'Profit Pending'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Hotel / Business Monthly Revenue, Expense & Profit Share Breakdown */}
                  {hasOps && (
                    <div className="mt-2.5 space-y-1 rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-2.5 text-[11px]">
                      <div className="tabular-nums flex justify-between text-slate-600">
                        <span>Monthly Revenue</span>
                        <span className="font-bold text-slate-900">
                          {formatCurrency(asset.monthlyRevenue || 0, asset.currency)}
                        </span>
                      </div>
                      <div className="tabular-nums flex justify-between text-slate-600">
                        <span>Monthly Expense</span>
                        <span className="font-bold text-rose-600">
                          -{formatCurrency(asset.monthlyExpense || 0, asset.currency)}
                        </span>
                      </div>
                      <div className="tabular-nums flex justify-between border-t border-emerald-200/70 pt-1 font-bold text-emerald-900">
                        <span>
                          Your Share ({asset.shareRatio ?? 100}% of {formatCurrency(netProfit, asset.currency)})
                        </span>
                        <span>{formatCurrency(userShareProfit, asset.currency)}/mo</span>
                      </div>
                    </div>
                  )}

                  {asset.note && (
                    <p className="mt-1.5 truncate text-[11px] text-slate-400">{asset.note}</p>
                  )}
                </div>

                {/* Gold / Silver Quick Top-Up Button & Inline Form */}
                {isMetal && (
                  <div className="mt-3 border-t border-slate-100 pt-2.5">
                    {topUpId === asset.id ? (
                      <form
                        onSubmit={(e) => handleTopUpSubmit(asset, e)}
                        className="space-y-2 rounded-xl bg-amber-50/80 p-2.5"
                      >
                        <p className="text-[11px] font-bold text-amber-900">
                          Top Up {asset.assetType} (Grams &amp; Carats)
                        </p>
                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={topUpGrams}
                            onChange={(e) => setTopUpGrams(e.target.value)}
                            placeholder="+ Grams"
                            className="tabular-nums rounded-lg border border-amber-200 bg-white px-2 py-1 text-xs"
                            required
                          />
                          <select
                            value={topUpKarat}
                            onChange={(e) => setTopUpKarat(e.target.value)}
                            className="rounded-lg border border-amber-200 bg-white px-1.5 py-1 text-xs font-semibold"
                          >
                            {GOLD_KARATS.map((k) => (
                              <option key={k} value={k}>
                                {k}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="1"
                            step="0.01"
                            value={topUpValue}
                            onChange={(e) => setTopUpValue(e.target.value)}
                            placeholder={`+ ${asset.currency}`}
                            className="tabular-nums rounded-lg border border-amber-200 bg-white px-2 py-1 text-xs"
                            required
                          />
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setTopUpId(null)}
                            className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={toppingUp}
                            className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                          >
                            {toppingUp ? 'Adding...' : 'Add Top-Up'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setTopUpId(asset.id);
                          setTopUpKarat(asset.karat || (asset.assetType === 'Silver' ? '999 Silver' : '24K'));
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-100/80 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-200/80"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Top Up {asset.assetType} (Grams / Carats)
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
