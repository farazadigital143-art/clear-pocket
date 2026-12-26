import { useRef, useState } from 'react';
import {
  ArrowDownToLine,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  getCurrencyMeta,
  type CustomTrackerRecord,
  type UserSettings,
} from '../lib/ledger';
import { buildSampleCsv } from '../lib/csv';

interface ToolsDrawerProps {
  isOpen: boolean;
  settings: UserSettings;
  trackers: CustomTrackerRecord[];
  privacyMasked?: boolean;
  onClose: () => void;
  onUpdateSavingsTarget: (target: number) => Promise<void>;
  onAskNoraSavingsPlan: () => Promise<void>;
  onImportCsvText: (csvText: string) => Promise<void>;
  onDeleteTracker: (id: string) => Promise<void>;
  onOpenCustomize: () => void;
}

export function ToolsDrawer({
  isOpen,
  settings,
  trackers,
  privacyMasked = false,
  onClose,
  onUpdateSavingsTarget,
  onAskNoraSavingsPlan,
  onImportCsvText,
  onDeleteTracker,
  onOpenCustomize,
}: ToolsDrawerProps) {
  const [csvFeedback, setCsvFeedback] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const currency = settings.currency;
  const meta = getCurrencyMeta(currency, settings.currencyRates);
  const scopedTrackers = trackers.filter((t) => t.currency === currency);
  const fmt = (amount: number) =>
    privacyMasked ? '••••••' : formatCurrency(amount, currency);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImporting(true);
      const text = await file.text();
      await onImportCsvText(text);
      setCsvFeedback(`Imported expenses from ${file.name}`);
      setTimeout(() => setCsvFeedback(''), 4500);
    } catch (err) {
      setCsvFeedback(err instanceof Error ? err.message : 'Could not import CSV.');
    } finally {
      setImporting(false);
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

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="CSV Import and Savings Simulator"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Import &amp; Savings Simulator
            </h2>
            <p className="text-xs text-slate-500">
              Bulk-import {currency} statements or tune your monthly goal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* 1. Savings Target Simulator */}
          <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Target className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Savings Target Simulator
                </h3>
                <p className="text-[11px] text-slate-500">
                  Adjust target to recalculate Safe-to-Spend live
                </p>
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-600">Monthly aim</span>
                <span className="font-display tabular-nums text-lg font-extrabold text-indigo-600">
                  {fmt(settings.savingsTarget)}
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
                <span>{fmt(meta.sliderMin)}</span>
                <span>{fmt(meta.sliderMax)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                onClose();
                await onAskNoraSavingsPlan();
              }}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask Nora for a Goal Plan
            </button>
          </section>

          {/* 2. Custom Goal Trackers */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Custom Aims ({scopedTrackers.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCustomize();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Add Aim
              </button>
            </div>

            {scopedTrackers.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 py-4 text-center text-xs text-slate-400">
                No custom {currency} aims yet. Add one like Emergency Fund or Travel.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {scopedTrackers.map((tr) => {
                  const pct = Math.min(100, Math.round((tr.currentAmount / tr.targetAmount) * 100));
                  return (
                    <div
                      key={tr.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-slate-900">
                          {tr.title}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums text-[11px] font-bold text-emerald-700">
                            {pct}%
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteTracker(tr.id)}
                            className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label={`Delete ${tr.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="tabular-nums mt-1 text-[11px] text-slate-500">
                        {fmt(tr.currentAmount)} of {fmt(tr.targetAmount)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. CSV Import */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Upload className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">Quick CSV Import</h3>
                <p className="text-[11px] text-slate-500">
                  Columns: <code>date, merchant, category, amount, paymentSource</code>
                </p>
              </div>
            </div>

            {csvFeedback && (
              <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                {csvFeedback}
              </p>
            )}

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
                disabled={importing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                {importing ? 'Importing...' : `Import ${currency} CSV File`}
              </button>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                Download Sample {currency} CSV
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
