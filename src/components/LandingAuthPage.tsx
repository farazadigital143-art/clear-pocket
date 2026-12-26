import { useState, type FormEvent } from 'react';
import {
  Bot,
  Building,
  CalendarClock,
  CheckCircle2,
  Coins,
  CreditCard,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  Lock,
  Mail,
  Scale,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import {
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  type SignInOutcome,
} from '../firebase';
import type { Currency } from '../lib/ledger';
import type { AuthModalTab } from './AuthModal';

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

const WHY_USE_ITEMS = [
  {
    icon: Globe2,
    iconBg: 'bg-[#EEF0FF] text-[#525CEB]',
    title: 'AED + INR Dual-Currency Clarity',
    desc: 'Track UAE Dirham and Indian Rupee income, expenses, and investments side-by-side with one combined net-worth snapshot.',
  },
  {
    icon: Bot,
    iconBg: 'bg-indigo-100 text-[#434CD8]',
    title: 'Nora AI Financial Assistant',
    desc: 'Log expenses in plain English, check card due dates, and ask affordability questions grounded in your real numbers.',
  },
  {
    icon: CreditCard,
    iconBg: 'bg-rose-50 text-rose-600',
    title: 'Multiple Banks & Credit Cards',
    desc: 'Monitor balances across all your bank accounts and credit cards with credit limits, utilization, and monthly due days.',
  },
  {
    icon: Scale,
    iconBg: 'bg-amber-50 text-amber-700',
    title: 'Payable & Receivable Deadlines',
    desc: 'Track money you owe and money owed to you with explicit deadlines and live pending-days / overdue alerts.',
  },
  {
    icon: Coins,
    iconBg: 'bg-purple-50 text-purple-700',
    title: 'Gold, Land & Hotel Profit Share',
    desc: 'Top up Gold in grams & karats and track property or hotel revenue, expenses, and your exact ownership share ratio.',
  },
  {
    icon: CalendarClock,
    iconBg: 'bg-emerald-50 text-emerald-700',
    title: 'Bills, Subscriptions & Free Forever',
    desc: 'Track recurring bills (telephone, loans, Netflix) in a private personal workspace — 100% Free with zero card required.',
  },
];

export function LandingAuthPage({
  defaultCurrency,
  authNotice,
  onAuthSuccess,
  onExternalBrowserNotice,
}: LandingAuthPageProps) {
  const [tab, setTab] = useState<AuthModalTab>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredCurrency, setPreferredCurrency] = useState<Currency>(defaultCurrency);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  function switchTab(next: AuthModalTab) {
    setTab(next);
    setErrorMsg('');
    setSuccessMsg('');
  }

  async function handleGoogleAuth() {
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const outcome: SignInOutcome = await signInWithGoogle();
      if (outcome.user) {
        onAuthSuccess({ authProvider: 'google', preferredCurrency });
        return;
      }
      if (outcome.needsExternalBrowser && outcome.errorMessage) {
        onExternalBrowserNotice({
          message: outcome.errorMessage,
          externalUrl: outcome.standaloneUrl,
        });
        setErrorMsg(outcome.errorMessage);
      } else if (outcome.errorMessage) {
        setErrorMsg(outcome.errorMessage);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    if (tab === 'forgot') {
      setBusy(true);
      try {
        const res = await resetPasswordByEmail(cleanEmail);
        if (res.ok) setSuccessMsg(res.message);
        else setErrorMsg(res.message);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (tab === 'signup') {
      if (!fullName.trim()) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
      setBusy(true);
      try {
        const outcome = await signUpWithEmail(fullName.trim(), cleanEmail, password);
        if (outcome.user) {
          onAuthSuccess({
            displayName: fullName.trim().slice(0, 80),
            preferredCurrency,
            phone: phone.trim().slice(0, 30),
            authProvider: 'password',
          });
          return;
        }
        setErrorMsg(outcome.errorMessage || 'Could not create account.');
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const outcome = await signInWithEmail(cleanEmail, password);
      if (outcome.user) {
        onAuthSuccess({ authProvider: 'password' });
        return;
      }
      setErrorMsg(outcome.errorMessage || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F4F9] via-[#F7F8FD] to-[#EEF0FF] text-slate-900">
      {/* ==================== TOP BRAND BAR ==================== */}
      <header className="sticky top-0 z-20 border-b border-[#E4E7F2] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#525CEB] to-[#6C63FF] text-white shadow-sm">
              <span className="text-sm font-black tracking-tighter">CP</span>
            </div>
            <div>
              <span className="block text-sm font-black uppercase tracking-wider text-slate-900">
                Clear Pocket
              </span>
              <span className="block text-[10px] font-semibold text-slate-500">
                Personal Finance Manager + Nora AI
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200 sm:inline-flex">
              <Crown className="h-3.5 w-3.5" />
              100% Free Plan · Multi-Currency
            </span>
            <button
              type="button"
              onClick={() => switchTab('signin')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                tab === 'signin'
                  ? 'bg-[#EEF0FF] text-[#525CEB]'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchTab('signup')}
              className="rounded-xl bg-[#525CEB] px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-[#434CD8]"
            >
              Sign Up Free
            </button>
          </div>
        </div>
      </header>

      {/* ==================== MAIN SPLIT: WHY USE + LOGIN CARD ==================== */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* LEFT: WHY USE CLEAR POCKET */}
          <section className="space-y-6 lg:col-span-7">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D8DDF8] bg-white px-3 py-1 text-xs font-bold text-[#525CEB] shadow-2xs">
                <Sparkles className="h-3.5 w-3.5" />
                AED, INR &amp; World Currencies · AI Financial Advisor
              </div>
              <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl lg:leading-[1.15]">
                See your true balance, cards, deadlines &amp; investments{' '}
                <span className="text-[#525CEB]">in 5 seconds.</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Stop switching between multiple banking apps, credit card statements, spreadsheets,
                and mental notes. Clear Pocket unifies your daily spends, banks, receivables,
                Gold/property assets, and <strong>Nora AI</strong> in one private workspace.
              </p>
            </div>

            {/* Why Use Grid */}
            <div>
              <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Why Use Clear Pocket?
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {WHY_USE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-[#E4E7F4] bg-white p-4 shadow-[0_2px_10px_rgba(30,41,59,0.03)]"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}
                        >
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <div>
                          <h3 className="text-xs font-extrabold text-slate-900">{item.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3-Step Onboarding Strip */}
            <div className="rounded-2xl border border-[#DCE1F9] bg-white/90 p-4 shadow-2xs">
              <p className="mb-2.5 text-xs font-extrabold text-slate-800">
                How it works — free to start in under 30 seconds:
              </p>
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#525CEB] text-[11px] font-black text-white">
                    1
                  </span>
                  <span className="text-slate-600">
                    <strong className="text-slate-900">Sign in free</strong> with Google or email
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#525CEB] text-[11px] font-black text-white">
                    2
                  </span>
                  <span className="text-slate-600">
                    <strong className="text-slate-900">Add banks, cards</strong> &amp; income streams
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">
                    3
                  </span>
                  <span className="text-slate-600">
                    <strong className="text-slate-900">Chat with Nora AI</strong> &amp; stay on target
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT: DEDICATED LOGIN / SIGN UP / FORGOT PASSWORD CARD */}
          <section className="lg:sticky lg:top-24 lg:col-span-5">
            <div className="rounded-2xl border border-[#D8DDF8] bg-white p-5 shadow-[0_14px_40px_rgba(82,92,235,0.10)] sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {tab === 'signin'
                      ? 'Sign in to your workspace'
                      : tab === 'signup'
                      ? 'Create your free account'
                      : 'Reset your password'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Private personal ledger · Sign in to access your dashboard
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#525CEB]">
                  <Building className="h-5 w-5" />
                </div>
              </div>

              {/* Free Subscription Pill */}
              <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/75 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-900">
                  <Crown className="h-4 w-4 text-emerald-600" />
                  <span className="font-bold">Free Subscription Included</span>
                </div>
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                  AED 0 / ₹0
                </span>
              </div>

              {/* 3 Auth Tabs */}
              <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-[#F3F4F9] p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => switchTab('signin')}
                  className={`rounded-lg py-2 transition ${
                    tab === 'signin'
                      ? 'bg-white text-[#525CEB] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('signup')}
                  className={`rounded-lg py-2 transition ${
                    tab === 'signup'
                      ? 'bg-white text-[#525CEB] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('forgot')}
                  className={`rounded-lg py-2 transition ${
                    tab === 'forgot'
                      ? 'bg-white text-[#525CEB] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Forgot
                </button>
              </div>

              {/* Alerts */}
              {errorMsg && (
                <div
                  role="alert"
                  className="mb-3.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800"
                >
                  {errorMsg}
                </div>
              )}
              {authNotice?.externalUrl && (
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                  <span>{authNotice.message}</span>
                  <a
                    href={authNotice.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-900 px-2.5 py-1 font-semibold text-white"
                  >
                    Open in Browser to Sign In
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
              {successMsg && (
                <div className="mb-3.5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Primary Instant Google Sign-In */}
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleAuth}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-[#D8DDF8] bg-[#F8F9FF] py-2.5 text-xs font-extrabold text-[#434CD8] shadow-2xs transition hover:border-[#525CEB] hover:bg-[#EEF0FF] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4 text-[#525CEB]" />
                <span>Continue with Google (Instant Access)</span>
              </button>

              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-semibold uppercase text-slate-400">
                  or with email
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              {/* Email / Password / Reset Form */}
              <form onSubmit={handleSubmit} className="space-y-3">
                {tab === 'signup' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Full Name
                      </label>
                      <div className="relative">
                        <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          maxLength={80}
                          placeholder="e.g., Faraz Ahmed"
                          className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#525CEB] focus:ring-2 focus:ring-[#525CEB]/15"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Currency (Default / Region)
                        </label>
                        <select
                          value={preferredCurrency}
                          onChange={(e) => setPreferredCurrency(e.target.value as Currency)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-[#525CEB]"
                        >
                          {['AED', 'INR', 'USD', 'EUR', 'GBP', 'SAR', 'QAR', 'KWD', 'OMR', 'BHD', 'CAD', 'AUD', 'SGD', 'PKR', 'PHP'].map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Mobile (Optional)
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          maxLength={30}
                          placeholder="+971 / +91"
                          className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#525CEB]"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={120}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#525CEB] focus:ring-2 focus:ring-[#525CEB]/15"
                      required
                    />
                  </div>
                </div>

                {tab !== 'forgot' && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700">Password</label>
                      {tab === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchTab('forgot')}
                          className="text-[11px] font-bold text-[#525CEB] hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        minLength={6}
                        placeholder="At least 6 characters"
                        autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                        className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-10 text-sm text-slate-900 outline-none focus:border-[#525CEB] focus:ring-2 focus:ring-[#525CEB]/15"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {tab === 'signup' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        minLength={6}
                        placeholder="Re-enter password"
                        autoComplete="new-password"
                        className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#525CEB] focus:ring-2 focus:ring-[#525CEB]/15"
                        required
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#525CEB] py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#434CD8] disabled:opacity-60"
                >
                  {busy
                    ? 'Please wait...'
                    : tab === 'signin'
                    ? 'Sign In to Dashboard'
                    : tab === 'signup'
                    ? 'Create Free Account'
                    : 'Send Password Reset Link'}
                </button>
              </form>

              <p className="mt-4 text-center text-[11px] text-slate-500">
                Your financial records are isolated privately to your account. Free forever during
                launch — no credit card required.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
