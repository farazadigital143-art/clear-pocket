import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Building2,
  CalendarClock,
  Check,
  Coins,
  CreditCard,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Globe2,
  Lock,
  Play,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { Currency } from '../lib/ledger';
import { AuthModal, type AuthModalTab } from './AuthModal';

interface LandingAuthPageProps {
  defaultCurrency: Currency;
  authNotice: { message: string; externalUrl?: string } | null;
  onAuthSuccess: (meta?: {
    displayName?: string;
    preferredCurrency?: Currency;
    phone?: string;
    authProvider: 'google' | 'password';
  }) => void;
  onExternalBrowserNotice: (notice: { message: string; externalUrl?: string }) => void;
}

type PreviewCurrency = 'AED' | 'INR' | 'USD';

interface PreviewDataset {
  symbol: string;
  netWorth: string;
  netWorthDelta: string;
  monthlyIncome: string;
  monthlySpend: string;
  dueSoon: string;
  payableTitle: string;
  payableAmount: string;
  payableCountdown: string;
  bankLabel: string;
  bankBalance: string;
  cardLabel: string;
  cardUsed: string;
  cardLimit: string;
  cardPct: number;
  goldLabel: string;
  goldValue: string;
  prompts: { label: string; answer: string }[];
}

const PREVIEW_DATA: Record<PreviewCurrency, PreviewDataset> = {
  AED: {
    symbol: 'AED',
    netWorth: 'AED 418,650',
    netWorthDelta: '+6.4% vs last mo',
    monthlyIncome: 'AED 28,500',
    monthlySpend: 'AED 14,920',
    dueSoon: 'AED 4,650',
    payableTitle: 'Office Deposit Balance · Tariq',
    payableAmount: 'AED 3,200',
    payableCountdown: 'Due in 3 days',
    bankLabel: 'Emirates NBD Current',
    bankBalance: 'AED 64,200',
    cardLabel: 'ADCB Titanium · Due 18th',
    cardUsed: 'AED 4,850',
    cardLimit: 'AED 15,000',
    cardPct: 32,
    goldLabel: '22K Gold (45g) + Marina Rental',
    goldValue: 'AED 359,300',
    prompts: [
      {
        label: 'Where is all my money?',
        answer:
          'Banks AED 64,200 + Investments & Gold AED 359,300 − Card Dues AED 4,850 = AED 418,650 Net Worth (plus ₹34.2L in India).',
      },
      {
        label: 'How can I save more?',
        answer:
          'Dining is AED 420 over plan. Trimming Dining by 20% and capping daily spend at AED 310 protects your AED 8,000 goal.',
      },
      {
        label: 'Upcoming card dues?',
        answer:
          'ADCB Titanium balance is AED 4,850 (32% used) due on the 18th. Payables due in 7 days total AED 4,650.',
      },
    ],
  },
  INR: {
    symbol: '₹',
    netWorth: '₹96,40,000',
    netWorthDelta: '+8.1% vs last mo',
    monthlyIncome: '₹6,55,000',
    monthlySpend: '₹2,18,400',
    dueSoon: '₹62,500',
    payableTitle: 'Contractor Milestone · Kochi Villa',
    payableAmount: '₹45,000',
    payableCountdown: 'Due in 3 days',
    bankLabel: 'HDFC NRE + ICICI Savings',
    bankBalance: '₹14,80,000',
    cardLabel: 'HDFC Regalia · Due 22nd',
    cardUsed: '₹68,200',
    cardLimit: '₹3,00,000',
    cardPct: 23,
    goldLabel: '22K Gold (120g) + Boutique Hotel (40%)',
    goldValue: '₹82,28,200',
    prompts: [
      {
        label: 'Where is all my money?',
        answer:
          'India Banks ₹14.8L + Gold & Hotel Share ₹82.28L − Card Dues ₹68.2K = ₹96.4L Net Worth (combined AED + INR tracked live).',
      },
      {
        label: 'How can I save more?',
        answer:
          'You are saving 66% of monthly income. Moving ₹1.5L surplus into liquid reserve hits a 6-month emergency cushion.',
      },
      {
        label: 'Upcoming card dues?',
        answer:
          'HDFC Regalia stands at ₹68,200 (23% utilization), statement due on the 22nd. One payable of ₹45,000 is due in 3 days.',
      },
    ],
  },
  USD: {
    symbol: '$',
    netWorth: '$114,020',
    netWorthDelta: '+6.4% vs last mo',
    monthlyIncome: '$7,760',
    monthlySpend: '$4,062',
    dueSoon: '$1,266',
    payableTitle: 'Retainer Invoice · Vendor',
    payableAmount: '$870',
    payableCountdown: 'Due in 3 days',
    bankLabel: 'Mercury Checking + High-Yield',
    bankBalance: '$17,480',
    cardLabel: 'Sapphire Reserve · Due 18th',
    cardUsed: '$1,320',
    cardLimit: '$4,500',
    cardPct: 29,
    goldLabel: 'Gold Reserve + Property Equity',
    goldValue: '$97,860',
    prompts: [
      {
        label: 'Where is all my money?',
        answer:
          'Cash $17,480 + Assets & Gold $97,860 − Card Balances $1,320 = $114,020 Net Worth across all linked currencies.',
      },
      {
        label: 'How can I save more?',
        answer:
          'Subscriptions rose 14% this quarter. Pausing 2 unused plans and keeping daily spend under $85 keeps your goal ahead.',
      },
      {
        label: 'Upcoming card dues?',
        answer:
          'Sapphire Reserve balance is $1,320 (29% used), due on the 18th. Total due across bills & payables in 7 days: $1,266.',
      },
    ],
  },
};

const CAPABILITY_PILLARS = [
  {
    icon: Globe2,
    tag: 'Global FX',
    title: 'Multi-Currency Clarity',
    desc: 'Track AED, INR, USD, EUR, GBP, or any custom 3-letter ISO currency with automatic combined net worth conversion.',
    accent: 'text-indigo-600 bg-indigo-50',
  },
  {
    icon: Bot,
    tag: 'Personal CFO',
    title: 'Nora AI Financial Advisor',
    desc: 'Log spends in plain English, diagnose overspending leaks, model 50/30/20 splits, and plan savings goals grounded in your real numbers.',
    accent: 'text-indigo-600 bg-indigo-50',
  },
  {
    icon: CreditCard,
    tag: 'Cash & Credit',
    title: 'Multiple Banks & Credit Cards',
    desc: 'Monitor opening and live balances across every bank account alongside credit card utilization bars and statement due dates.',
    accent: 'text-slate-700 bg-slate-100',
  },
  {
    icon: Scale,
    tag: 'Zero Surprises',
    title: 'Payables & Receivables Deadlines',
    desc: 'Track personal loans, money owed to you, and amounts to pay with explicit due dates and live pending-days / overdue alerts.',
    accent: 'text-amber-700 bg-amber-50',
  },
  {
    icon: Coins,
    tag: 'Wealth Tracking',
    title: 'Gold, Property & Investments',
    desc: 'Top up Gold in grams and karats, and track land or hotel monthly revenue, expenses, and your exact ownership share ratio.',
    accent: 'text-emerald-700 bg-emerald-50',
  },
  {
    icon: CalendarClock,
    tag: 'Automation',
    title: 'Bills & Subscriptions',
    desc: 'Keep telephone bills, loan EMIs, utilities, and streaming subscriptions organized with one-tap payment logging into your ledger.',
    accent: 'text-slate-700 bg-slate-100',
  },
];

const THREE_STEPS = [
  {
    step: '01',
    title: 'Start free in 30 seconds',
    desc: 'Sign in with Google or email — 100% free forever with zero credit card required.',
  },
  {
    step: '02',
    title: 'Map accounts, cards & deadlines',
    desc: 'Add your AED, INR, or global banks, cards, bills, and investments — or import via CSV.',
  },
  {
    step: '03',
    title: 'Stay in control with Nora AI',
    desc: 'See exact net worth, upcoming 7-day dues, and get step-by-step advice to hit your goals.',
  },
];

export function LandingAuthPage({
  defaultCurrency,
  authNotice,
  onAuthSuccess,
  onExternalBrowserNotice,
}: LandingAuthPageProps) {
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<AuthModalTab>('signup');
  const [previewCurrency, setPreviewCurrency] = useState<PreviewCurrency>(
    defaultCurrency === 'INR' ? 'INR' : defaultCurrency === 'USD' ? 'USD' : 'AED'
  );
  const [activePromptIdx, setActivePromptIdx] = useState(0);
  const [livePreviewExpanded, setLivePreviewExpanded] = useState(false);
  const [videoPreviewOpen, setVideoPreviewOpen] = useState(false);
  const [previewMasked, setPreviewMasked] = useState(false);
  const previewRef = useRef<HTMLDivElement | null>(null);

  const preview = PREVIEW_DATA[previewCurrency];
  const maskValue = (val: string) => (previewMasked ? '••••••' : val);

  useEffect(() => {
    if (!videoPreviewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVideoPreviewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [videoPreviewOpen]);

  function openAuth(tab: AuthModalTab) {
    setAuthTab(tab);
    setAuthOpen(true);
  }

  function handleExplorePreview() {
    setLivePreviewExpanded(true);
    setVideoPreviewOpen(true);
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900">
      {/* ==================== TOP NAVIGATION ==================== */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F7F8FA]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-white shadow-2xs">
              <span className="font-display text-xs font-extrabold tracking-tight">CP</span>
            </div>
            <span className="font-display text-sm font-extrabold tracking-tight text-slate-900">
              Clear Pocket
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-xs font-medium text-slate-600 md:flex">
            <a href="#features" className="transition hover:text-slate-950">
              Capabilities
            </a>
            <a href="#how-it-works" className="transition hover:text-slate-950">
              How it works
            </a>
            <a href="#security" className="transition hover:text-slate-950">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="nav-signin-btn"
              onClick={() => openAuth('signin')}
              className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/60 hover:text-slate-950"
            >
              Sign in
            </button>
            <button
              type="button"
              id="nav-start-free-btn"
              onClick={() => openAuth('signup')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
            >
              <span>Start Free</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* External Browser Notice if needed */}
      {authNotice?.externalUrl && (
        <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>{authNotice.message}</span>
            <a
              href={authNotice.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white"
            >
              Open in Browser to Sign In
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* ==================== HERO: CONVERSION-FIRST + LIVE PREVIEW ==================== */}
      <main id="top">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 lg:pb-24 lg:pt-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* LEFT: HIGH-CONTRAST DISPLAY HERO */}
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
                Personal Finance &amp; AI Advisory · AED, INR &amp; Global Currencies
              </p>

              <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:leading-[1.08]">
                Total clarity on your net worth, deadlines, and cashflow.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                See every bank account, credit card due date, payable deadline, and gold or property
                investment in one place — guided by Nora AI.{' '}
                <span className="font-semibold text-slate-900">
                  100% Free Forever, no credit card required.
                </span>
              </p>

              {/* Primary + Secondary CTAs */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  id="hero-start-free-btn"
                  onClick={() => openAuth('signup')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <span>Start Free in 30s</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  id="hero-live-preview-btn"
                  onClick={handleExplorePreview}
                  aria-pressed={livePreviewExpanded}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition ${
                    livePreviewExpanded
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                      : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{livePreviewExpanded ? 'Interactive Preview Active' : 'Explore Live Preview'}</span>
                </button>
              </div>

              {/* Clean Trust Bar */}
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-200/80 pt-5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                  <Check className="h-3.5 w-3.5" />
                  Free Forever
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                  Private per-user ledger
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe2 className="h-3.5 w-3.5 text-slate-400" />
                  AED, INR &amp; 15+ currencies
                </span>
              </div>
            </div>

            {/* RIGHT: INTERACTIVE MULTI-CURRENCY DASHBOARD PREVIEW FRAME */}
            <div ref={previewRef} className="lg:col-span-6">
              <div className="cp-surface overflow-hidden rounded-2xl shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
                {/* Preview App Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 bg-slate-50/90 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="ml-1.5 text-[11px] font-semibold text-slate-600">
                      Clear Pocket Workspace
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Interactive Currency Switcher */}
                    <div
                      className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
                      role="group"
                      aria-label="Preview currency switcher"
                    >
                      {(['AED', 'INR', 'USD'] as PreviewCurrency[]).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setPreviewCurrency(code)}
                          className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                            previewCurrency === code
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {code === 'INR' ? 'INR ₹' : code}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewMasked((m) => !m)}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:text-slate-800"
                      title={previewMasked ? 'Show preview balances' : 'Mask preview balances'}
                      aria-label={previewMasked ? 'Show preview balances' : 'Mask preview balances'}
                    >
                      {previewMasked ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Preview Body */}
                <div className="space-y-4 p-5">
                  {/* Top KPI Row */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-slate-500">Net Worth</span>
                        <span className="tabular-nums inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <TrendingUp className="h-2.5 w-2.5" />
                          {preview.netWorthDelta}
                        </span>
                      </div>
                      <p className="font-display tabular-nums mt-1.5 text-xl font-extrabold text-slate-950 sm:text-2xl">
                        {maskValue(preview.netWorth)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Banks + Gold &amp; Property − Dues
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <span className="text-[11px] font-medium text-slate-500">Monthly Cashflow</span>
                      <div className="tabular-nums mt-1.5 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Income</span>
                          <span className="font-bold text-emerald-700">
                            {maskValue(preview.monthlyIncome)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Spent</span>
                          <span className="font-bold text-slate-900">
                            {maskValue(preview.monthlySpend)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Due in 7d</span>
                          <span className="font-bold text-amber-700">
                            {maskValue(preview.dueSoon)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Upcoming Payable Alert */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/90 bg-amber-50/70 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {preview.payableTitle}
                        </p>
                        <p className="text-[11px] font-medium text-amber-800">
                          Upcoming payable · {preview.payableCountdown}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 text-xs font-bold text-amber-900">
                      {maskValue(preview.payableAmount)}
                    </span>
                  </div>

                  {/* Expanded Interactive Preview Drawer (when Explore Live Preview is active) */}
                  {livePreviewExpanded && (
                    <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2">
                      <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                          <Building2 className="h-3.5 w-3.5 text-slate-500" />
                          <span className="truncate">{preview.bankLabel}</span>
                        </div>
                        <p className="tabular-nums mt-1 text-sm font-bold text-slate-900">
                          {maskValue(preview.bankBalance)}
                        </p>
                        <p className="mt-1 truncate text-[10px] text-slate-500">
                          {preview.goldLabel}:{' '}
                          <span className="font-semibold text-slate-700">
                            {maskValue(preview.goldValue)}
                          </span>
                        </p>
                      </div>

                      <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                        <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-700">
                          <span className="truncate">{preview.cardLabel}</span>
                          <span className="tabular-nums text-[10px] font-bold text-indigo-600">
                            {preview.cardPct}%
                          </span>
                        </div>
                        <p className="tabular-nums mt-1 text-sm font-bold text-slate-900">
                          {maskValue(preview.cardUsed)}{' '}
                          <span className="text-[10px] font-normal text-slate-400">
                            / {maskValue(preview.cardLimit)}
                          </span>
                        </p>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-600 transition-all"
                            style={{ width: `${preview.cardPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Interactive Nora AI Prompt Bar */}
                  <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Nora AI Financial Advisor</span>
                      </div>
                      <span className="text-[10px] font-medium text-indigo-600/80">
                        Try a question
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {preview.prompts.map((item, idx) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setActivePromptIdx(idx)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            activePromptIdx === idx
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'border border-indigo-200/80 bg-white text-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    <p className="mt-2.5 rounded-lg bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 ring-1 ring-indigo-100">
                      {previewMasked
                        ? 'Balances are hidden by Privacy Mode. Toggle the eye icon above to inspect Nora’s live answer.'
                        : preview.prompts[activePromptIdx]?.answer}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 6 CAPABILITY PILLARS (BENTO GRID) ==================== */}
        <section id="features" className="border-t border-slate-200/80 bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
                Built for real life across borders
              </p>
              <h2 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                Everything you need to know where your money is — and keep it growing.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {CAPABILITY_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="cp-surface cp-surface-hover flex flex-col justify-between rounded-2xl p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.accent}`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-[11px] font-medium text-slate-400">{item.tag}</span>
                      </div>
                      <h3 className="font-display mt-4 text-base font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ==================== 3-STEP STRIP ==================== */}
        <section id="how-it-works" className="border-t border-slate-200/80 bg-[#F7F8FA] py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {THREE_STEPS.map((s) => (
                <div
                  key={s.step}
                  className="cp-surface flex items-start gap-4 rounded-2xl p-5"
                >
                  <span className="font-display tabular-nums flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-xs font-bold text-white">
                    {s.step}
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">{s.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ==================== SECURITY & FINAL CTA ==================== */}
        <section id="security" className="border-t border-slate-200/80 bg-white py-14">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
                <span>Private by architecture · Free Forever</span>
              </div>
              <h2 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                Ready for a calmer financial overview?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Every personal ledger is encrypted in transit and at rest and isolated strictly to
                your authenticated account.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <span>Start Free in 30s</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => openAuth('signin')}
                className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Sign in
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ==================== CLEAN FOOTER ==================== */}
      <footer className="border-t border-slate-200 bg-[#F7F8FA] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-950 text-[10px] font-extrabold text-white">
              CP
            </div>
            <span className="font-semibold text-slate-800">Clear Pocket</span>
            <span>· Personal Finance Manager &amp; Nora AI</span>
          </div>
          <div className="flex items-center gap-5">
            <span>Free Forever · No Card Required</span>
            <button
              type="button"
              onClick={() => openAuth('signin')}
              className="font-semibold text-slate-700 hover:text-indigo-600"
            >
              Sign in
            </button>
          </div>
        </div>
      </footer>

      {/* ==================== LIVE VIDEO PREVIEW MODAL ==================== */}
      {videoPreviewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Clear Pocket Live Video Preview"
          onClick={() => setVideoPreviewOpen(false)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 text-white sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-extrabold">
                  CP
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight">
                    Clear Pocket — Live Video Walkthrough
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    16:9 Full HD · Multi-Currency Ledger, Deadlines, Statements &amp; Nora AI
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href="/onboarding/Clear_Pocket_Complete_User_Manual.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                >
                  <FileText className="h-3.5 w-3.5 text-indigo-400" />
                  <span>User Manual (PDF)</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setVideoPreviewOpen(false);
                    openAuth('signup');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                >
                  <span>Start Free</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setVideoPreviewOpen(false)}
                  aria-label="Close video preview"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="aspect-video w-full bg-black">
              <video
                src="/onboarding/Clear_Pocket_User_Tutorial.mp4"
                controls
                autoPlay
                playsInline
                className="h-full w-full object-contain"
              >
                Your browser does not support HTML5 video.
              </video>
            </div>
          </div>
        </div>
      )}

      {/* ==================== UNIFIED SINGLE-WINDOW AUTH MODAL ==================== */}
      <AuthModal
        isOpen={authOpen}
        initialTab={authTab}
        defaultCurrency={defaultCurrency}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={onAuthSuccess}
        onExternalBrowserNotice={onExternalBrowserNotice}
      />
    </div>
  );
}
