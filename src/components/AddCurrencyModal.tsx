import { useState, type FormEvent } from 'react';
import { Check, Globe2, MapPin, Plus, Trash2, X } from 'lucide-react';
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
  onRemoveCurrency?: (code: string) => Promise<void>;
}

const POPULAR_CODES = [
  'AED',
  'INR',
  'USD',
  'EUR',
  'GBP',
  'SAR',
  'QAR',
  'KWD',
  'OMR',
  'BHD',
  'CAD',
  'AUD',
  'SGD',
  'PKR',
  'PHP',
];

export function AddCurrencyModal({
  isOpen,
  enabledCurrencies,
  onClose,
  onAddCurrency,
  onRemoveCurrency,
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
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(code: string) {
    if (!onRemoveCurrency || enabledCurrencies.length <= 1) return;
    try {
      setSaving(true);
      await onRemoveCurrency(code);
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
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Manage Currencies"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Globe2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Manage Currencies
              </h2>
              <p className="text-xs text-slate-500">
                Add or remove currencies shown across KPIs, Cashflow &amp; forms.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Currencies with Remove Option */}
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Active Currencies ({enabledCurrencies.length})
            </p>
            {enabledCurrencies.length <= 1 && (
              <span className="text-[10px] text-slate-400">Keep at least 1 currency</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {enabledCurrencies.map((code) => (
              <span
                key={code}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 shadow-2xs"
              >
                <span>{code}</span>
                {onRemoveCurrency && enabledCurrencies.length > 1 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleRemove(code)}
                    title={`Remove ${code}`}
                    aria-label={`Remove ${code}`}
                    className="rounded p-0.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Region Detection */}
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-emerald-900">
            <MapPin className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Detected region: <strong>{detected.code}</strong> ({detected.regionLabel})
            </span>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleQuickAdd(detected.code)}
            className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Use {detected.code}
          </button>
        </div>

        {/* Popular Currencies */}
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Add or Remove World Currencies
        </p>
        <div className="mb-4 grid grid-cols-3 gap-1.5">
          {POPULAR_CODES.map((code) => {
            const preset = BUILT_IN_CURRENCIES[code];
            const active = enabledCurrencies.includes(code);
            return (
              <button
                key={code}
                type="button"
                disabled={saving || (active && enabledCurrencies.length <= 1)}
                onClick={() => (active ? void handleRemove(code) : void handleQuickAdd(code))}
                className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition ${
                  active
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-slate-50'
                }`}
                title={active ? `Click to remove ${code}` : `Click to add ${code}`}
              >
                <div>
                  <span className="block font-bold">{code}</span>
                  <span className="block text-[10px] font-normal opacity-75">
                    {preset?.symbol || code}
                  </span>
                </div>
                {active ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 opacity-60" />}
              </button>
            );
          })}
        </div>

        {/* Custom Currency Form */}
        <form
          onSubmit={handleCustomSubmit}
          className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            Add Any Custom Currency (3-Letter ISO)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Code (e.g. JPY, CHF)
              </label>
              <input
                type="text"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))}
                maxLength={3}
                placeholder="CHF"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold uppercase text-slate-900 outline-none focus:border-indigo-600"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Rate per 1 AED
              </label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                value={customRate}
                onChange={(e) => setCustomRate(e.target.value)}
                placeholder="0.24"
                className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-indigo-600"
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Done
            </button>
            <button
              type="submit"
              disabled={saving || customCode.length !== 3}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Currency
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
