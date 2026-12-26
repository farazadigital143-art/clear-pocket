import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Plus, SlidersHorizontal, X } from 'lucide-react';
import {
  FEATURE_CATALOG,
  type Currency,
  type FeatureKey,
  type VisibleFeaturesMap,
} from '../lib/ledger';

interface CustomizeModalProps {
  isOpen: boolean;
  currency: Currency;
  visibleFeatures: VisibleFeaturesMap;
  onClose: () => void;
  onToggleFeature: (key: FeatureKey) => Promise<void>;
  onAddCustomTracker: (data: {
    title: string;
    currentAmount: number;
    targetAmount: number;
  }) => Promise<void>;
}

export function CustomizeModal({
  isOpen,
  currency,
  visibleFeatures,
  onClose,
  onToggleFeature,
  onAddCustomTracker,
}: CustomizeModalProps) {
  const [title, setTitle] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  async function handleCreateTracker(e: FormEvent) {
    e.preventDefault();
    setError('');
    const trimmed = title.trim();
    const cur = Number(currentAmount || 0);
    const target = Number(targetAmount);

    if (!trimmed || trimmed.length > 60) {
      setError('Enter a feature tracker name (1–60 characters).');
      return;
    }
    if (!Number.isFinite(cur) || cur < 0 || cur > 1000000000) {
      setError('Enter a valid current amount (0 or more).');
      return;
    }
    if (!Number.isFinite(target) || target <= 0 || target > 1000000000) {
      setError('Enter a target amount greater than 0.');
      return;
    }

    try {
      setSaving(true);
      await onAddCustomTracker({
        title: trimmed,
        currentAmount: Math.round(cur * 100) / 100,
        targetAmount: Math.round(target * 100) / 100,
      });
      setTitle('');
      setCurrentAmount('');
      setTargetAmount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add custom tracker.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#525CEB]">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 id="customize-title" className="text-base font-bold text-slate-900">
                Customize Features
              </h2>
              <p className="text-xs text-slate-500">
                Show or hide dashboard sections, or add your own custom tracker.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close customize modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Show / Hide Built-in Features */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Show / Hide Modules
          </p>
          {FEATURE_CATALOG.map((item) => {
            const enabled = visibleFeatures[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E9F4] bg-[#F8F9FD] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">{item.label}</p>
                  <p className="text-[11px] text-slate-500">{item.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleFeature(item.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    enabled
                      ? 'bg-[#525CEB] text-white hover:bg-[#434CD8]'
                      : 'border border-slate-200 bg-white text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {enabled ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Shown
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hidden
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Add Custom Feature Tracker */}
        <div className="mt-5 border-t border-slate-200 pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Add Custom Feature Card ({currency})
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Create a custom tracker widget (e.g., Emergency Fund, Gold Target, Credit Card Payoff, or Travel Pot).
          </p>

          <form onSubmit={handleCreateTracker} className="mt-3 space-y-3">
            <div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={60}
                placeholder="e.g., Gold Accumulation Fund or Loan Payoff"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min="0"
                step="0.01"
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                placeholder={`Current (${currency})`}
                className="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
              <input
                type="number"
                min="1"
                step="0.01"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder={`Target (${currency})`}
                className="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                required
              />
            </div>
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {saving ? 'Adding...' : 'Add Custom Feature Card'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
