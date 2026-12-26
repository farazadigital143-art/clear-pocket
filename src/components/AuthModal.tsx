import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  type SignInOutcome,
} from '../firebase';
import type { Currency } from '../lib/ledger';

export type AuthModalTab = 'signin' | 'signup' | 'forgot';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: AuthModalTab;
  defaultCurrency: Currency;
  onClose: () => void;
  onAuthSuccess: (meta?: {
    displayName?: string;
    preferredCurrency?: Currency;
    phone?: string;
    authProvider: 'google' | 'password';
  }) => void;
  onExternalBrowserNotice: (notice: { message: string; externalUrl?: string }) => void;
}

export function AuthModal({
  isOpen,
  initialTab = 'signin',
  defaultCurrency,
  onClose,
  onAuthSuccess,
  onExternalBrowserNotice,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthModalTab>(initialTab);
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

  if (!isOpen) return null;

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
        onClose();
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
        if (res.ok) {
          setSuccessMsg(res.message);
        } else {
          setErrorMsg(res.message);
        }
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
          onClose();
          return;
        }
        setErrorMsg(outcome.errorMessage || 'Could not create account.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Sign in
    setBusy(true);
    try {
      const outcome = await signInWithEmail(cleanEmail, password);
      if (outcome.user) {
        onAuthSuccess({ authProvider: 'password' });
        onClose();
        return;
      }
      setErrorMsg(outcome.errorMessage || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#DCE1F9] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#525CEB] to-[#6C63FF] text-white shadow-sm">
              <span className="text-sm font-black tracking-tighter">CP</span>
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-base font-extrabold text-slate-900">
                {tab === 'signin'
                  ? 'Sign in to Clear Pocket'
                  : tab === 'signup'
                  ? 'Create Free Account'
                  : 'Reset Your Password'}
              </h2>
              <p className="text-xs text-slate-500">
                Personal Finance Manager · Free Plan Included
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close authentication modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Subscription Callout */}
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-900">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <span className="font-semibold">Clear Pocket Free Subscription</span>
          </div>
          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
            AED 0 / ₹0
          </span>
        </div>

        {/* Tabs */}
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
        {successMsg && (
          <div className="mb-3.5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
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
                    Preferred Currency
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
              ? 'Sign In'
              : tab === 'signup'
              ? 'Create Free Account'
              : 'Send Reset Link'}
          </button>
        </form>

        {/* Divider */}
        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-[11px] font-semibold uppercase text-slate-400">or</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {/* Google Auth Button */}
        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleAuth}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-[#525CEB] hover:bg-[#F8F9FF] disabled:opacity-60"
        >
          <ShieldCheck className="h-4 w-4 text-[#525CEB]" />
          <span>Continue with Google (Instant Sign-In)</span>
        </button>

        <p className="mt-3 text-center text-[11px] text-slate-500">
          All features are currently <span className="font-bold text-emerald-700">100% Free</span> — no credit card required.
        </p>
      </div>
    </div>
  );
}
