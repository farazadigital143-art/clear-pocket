import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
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

const WORLD_CURRENCIES = [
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

function GoogleGlyph() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4.01-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77z"
      />
    </svg>
  );
}

export function AuthModal({
  isOpen,
  initialTab = 'signin',
  defaultCurrency,
  onClose,
  onAuthSuccess,
  onExternalBrowserNotice,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalTab>(initialTab);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [preferredCurrency, setPreferredCurrency] = useState<Currency>(defaultCurrency);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(initialTab);
      setPreferredCurrency(defaultCurrency);
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [isOpen, initialTab, defaultCurrency]);

  if (!isOpen) return null;

  function switchMode(next: AuthModalTab) {
    setMode(next);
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

    if (mode === 'forgot') {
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

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      setBusy(true);
      try {
        const outcome = await signUpWithEmail(fullName.trim(), cleanEmail, password);
        if (outcome.user) {
          onAuthSuccess({
            displayName: fullName.trim().slice(0, 80),
            preferredCurrency,
            authProvider: 'password',
          });
          onClose();
          return;
        }
        setErrorMsg(outcome.errorMessage || 'Could not create your account.');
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-[420px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close sign in dialog"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top: Brand Mark + Free Forever Badge */}
        <div className="mb-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-white shadow-xs">
              <span className="font-display text-xs font-extrabold tracking-tight">CP</span>
            </div>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
              Free Forever • No Card Required
            </span>
          </div>

          <h2
            id="auth-modal-title"
            className="font-display mt-4 text-xl font-bold tracking-tight text-slate-900"
          >
            {mode === 'signin'
              ? 'Sign in to Clear Pocket'
              : mode === 'signup'
              ? 'Create your free account'
              : 'Reset your password'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {mode === 'forgot'
              ? 'Enter your email and we will send a secure reset link.'
              : 'Access your private multi-currency ledger and Nora AI in seconds.'}
          </p>
        </div>

        {/* Error / Success feedback */}
        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-800"
          >
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Primary Action: Continue with Google */}
        {mode !== 'forgot' && (
          <>
            <button
              type="button"
              id="auth-google-btn"
              disabled={busy}
              onClick={handleGoogleAuth}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
            >
              <GoogleGlyph />
              <span>Continue with Google</span>
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-medium text-slate-400">or continue with email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
          </>
        )}

        {/* Single-Window Email Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="auth-fullname"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Full name
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    maxLength={80}
                    placeholder="Faraz Ahmed"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
                    required
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="auth-currency"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Currency
                </label>
                <select
                  id="auth-currency"
                  value={preferredCurrency}
                  onChange={(e) => setPreferredCurrency(e.target.value as Currency)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-600"
                >
                  {WORLD_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-slate-700">
              Email address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={120}
                placeholder="you@domain.com"
                autoComplete="email"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
                required
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="auth-password" className="text-xs font-medium text-slate-700">
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  placeholder={mode === 'signup' ? 'Create a password (6+ chars)' : 'Enter password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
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

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'signin'
              ? 'Sign in'
              : mode === 'signup'
              ? 'Create free account'
              : 'Send reset link'}
          </button>
        </form>

        {/* Inline Mode Switcher (No Tabs) */}
        <div className="mt-4 text-center text-xs text-slate-600">
          {mode === 'signin' ? (
            <>
              New here?{' '}
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
              >
                Create free account
              </button>
            </>
          ) : mode === 'signup' ? (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
              >
                Sign in
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </button>
          )}
        </div>

        {/* Compact Privacy Reassurance */}
        <div className="mt-5 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>Encrypted &amp; isolated privately to your account. Free forever.</span>
        </div>
      </div>
    </div>
  );
}
