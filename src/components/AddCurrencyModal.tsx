import { useState, type FormEvent } from 'react';
import { Check, Globe2, MapPin, Plus, X } from 'lucide-react';
import {
  BUILT_IN_CURRENCIES,
  detectRegionCurrency,
  normalizeCurrencyCode,
} from '../lib/ledger';

interface AddCurrencyModalProps {
  isOpen: boolean;
  enabledCurrencies: string[];
  onClose: () => void;
  onAddCurrency: (code: string, ratePerAed?: number) => Promise<void>;
}

const POPULAR_CODES = ['AED', 'INR', 'USD', 'EUR', 'GBP', 'SAR', 'QAR', 'KWD', 'OMR', 'BHD', 'CAD', 'AUD', 'SGD', 'PKR', 'PHP'];

export function AddCurrencyModal({
  isOpen,
  enabledCurrencies,
  onClose,
  onAddCurrency,
}: AddCurrencyModalProps) {
  const [customCode, setCustomCode] = useState('');
  const [customRate, setCustomRate] = useState('1');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const detected = detectRegionCurrency();

  async function handleQuickAdd(code: string) {
    try {
      setSaving(true);
      const preset = BUILT_IN_CURRENCIES[code];
      await onAddCurrency(code, preset?.ratePerAed);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleCustomSubmit(e: FormEvent) {
    e.preventDefault();
    const norm = normalizeCurrencyCode(customCode, '');
    if (norm.length !== 3) return;
    const rate = Number(customRate);
    try {
      setSaving(true);
      await onAddCurrency(norm, Number.isFinite(rate) && rate > 0 ? rate : 1);
      setCustomCode('');
      setCustomRate('1');
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-currency-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#DCE1F9] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#525CEB]">
              <Globe2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="add-currency-title" className="text-base font-extrabold text-slate-900">
                Add or Switch Currency
              </h2>
              <p className="text-xs text-slate-500">
                Default AED, auto-detect by region, or add any world currency.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close currency modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Region Auto-Detect Quick Button */}
        <button
          type="button"
          disabled={saving}
          onClick={() => handleQuickAdd(detected.code)}
          className="mb-4 flex w-full items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-left text-xs transition hover:bg-emerald-50"
        >
          <span className="flex items-center gap-2 font-bold text-emerald-900">
            <MapPin className="h-4 w-4 text-emerald-600" />
            Use My Region: {detected.regionLabel}
          </span>
          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
            Activate {detected.code}
          </span>
        </button>

        {/* Popular Currencies Grid */}
        <div className="mb-4">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Popular Currencies (Click to Add &amp; Switch)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {POPULAR_CODES.map((code) => {
              const info = BUILT_IN_CURRENCIES[code];
              const already = enabledCurrencies.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  disabled={saving}
                  onClick={() => handleQuickAdd(code)}
                  className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                    already
                      ? 'border-[#525CEB] bg-[#EEF0FF] text-[#434CD8]'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#525CEB]'
                  }`}
                >
                  <div>
                    <span className="block font-extrabold">{code}</span>
                    <span className="block truncate text-[10px] text-slate-500">
                      {info?.symbol}
                    </span>
                  </div>
                  {already ? (
                    <Check className="h-3.5 w-3.5 text-[#525CEB]" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom 3-Letter ISO Currency Form */}
        <form
          onSubmit={handleCustomSubmit}
          className="space-y-2.5 rounded-xl border border-indigo-100 bg-[#F7F8FE] p-3.5"
        >
          <p className="text-xs font-bold text-slate-800">Add Any Custom Currency</p>
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-5">
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                3-Letter Code
              </label>
              <input
                type="text"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))}
                maxLength={3}
                minLength={3}
                placeholder="e.g. CHF, JPY"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold uppercase text-slate-900 outline-none focus:border-[#525CEB]"
                required
              />
            </div>
            <div className="col-span-4">
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Rate per 1 AED
              </label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                value={customRate}
                onChange={(e) => setCustomRate(e.target.value)}
                placeholder="e.g. 0.27"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-[#525CEB]"
                required
              />
            </div>
            <div className="col-span-3 flex items-end">
              <button
                type="submit"
                disabled={saving || customCode.length !== 3}
                className="w-full rounded-lg bg-[#525CEB] py-2 text-xs font-bold text-white hover:bg-[#434CD8] disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </div>
          <p className="text-[10px] text-slate-500">
            Example: 1 AED ≈ 0.272 USD, 23.0 INR, 0.251 EUR, 41.5 JPY.
          </p>
        </form>
      </div>
    </div>
  );
}
