import { useEffect, useState, type FormEvent } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Crown,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import type { Currency, UserProfileRecord } from '../lib/ledger';

interface SubscriptionPanelProps {
  currency: Currency;
  currentProfile: UserProfileRecord | null;
  currentUserEmail: string | null;
  isAdmin: boolean;
  hasSampleData?: boolean;
  onOpenAuth: (tab: 'signin' | 'signup' | 'forgot') => void;
  onSignOut: () => Promise<void>;
  onUpdateProfileDetails: (updates: {
    displayName: string;
    phone: string;
    preferredCurrency: Currency;
    proWaitlist: boolean;
  }) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  onClearSampleData?: () => Promise<void>;
  onResetWorkspaceData?: () => Promise<void>;
}

const FREE_FEATURES = [
  'Unlimited multi-currency (AED, INR & world currencies) tracking',
  'Nora AI Financial Advisor (spending control, net worth & goals)',
  'Multiple Bank Accounts & Multiple Credit Cards',
  'Accounts Payable & Receivable with deadline countdowns',
  'Recurring Bills & Subscriptions tracker',
  'Gold (grams & karats), Land & Hotel profit-share investments',
  'Custom categories, custom currencies & CSV import',
];

const PRO_UPCOMING_FEATURES = [
  'Everything in Clear Pocket Free',
  'Smart receipt & invoice photo scanning',
  'Automated monthly PDF financial & tax reports',
  'Multi-currency live FX auto-refresh',
  'Priority AI forecasting & goal alerts',
];

const BUSINESS_UPCOMING_FEATURES = [
  'Shared family or partner finance workspaces',
  'Multi-property hotel & rental investor statements',
  'Accountant read-only export links',
  'Dedicated onboarding & custom rules',
];

export function SubscriptionPanel({
  currency,
  currentProfile,
  currentUserEmail,
  isAdmin,
  hasSampleData = false,
  onOpenAuth,
  onSignOut,
  onUpdateProfileDetails,
  onSendPasswordReset,
  onClearSampleData,
  onResetWorkspaceData,
}: SubscriptionPanelProps) {
  const [displayName, setDisplayName] = useState(currentProfile?.displayName || '');
  const [phone, setPhone] = useState(currentProfile?.phone || '');
  const [preferredCurrency, setPreferredCurrency] = useState<Currency>(
    currentProfile?.preferredCurrency || currency
  );
  const [proWaitlist, setProWaitlist] = useState<boolean>(Boolean(currentProfile?.proWaitlist));
  const [saving, setSaving] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [sendingReset, setSendingReset] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [clearingData, setClearingData] = useState(false);

  useEffect(() => {
    if (currentProfile) {
      setDisplayName(currentProfile.displayName || '');
      setPhone(currentProfile.phone || '');
      setPreferredCurrency(currentProfile.preferredCurrency || currency);
      setProWaitlist(Boolean(currentProfile.proWaitlist));
    }
  }, [currentProfile, currency]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!currentUserEmail) {
      onOpenAuth('signin');
      return;
    }
    const cleanName = displayName.trim().slice(0, 80);
    if (!cleanName) return;
    try {
      setSaving(true);
      await onUpdateProfileDetails({
        displayName: cleanName,
        phone: phone.trim().slice(0, 30),
        preferredCurrency,
        proWaitlist,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleWaitlist() {
    if (!currentUserEmail) {
      onOpenAuth('signup');
      return;
    }
    const nextVal = !proWaitlist;
    setProWaitlist(nextVal);
    try {
      setSaving(true);
      await onUpdateProfileDetails({
        displayName: (displayName || currentProfile?.displayName || 'User').trim().slice(0, 80),
        phone: phone.trim().slice(0, 30),
        preferredCurrency,
        proWaitlist: nextVal,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPasswordClick() {
    if (!currentUserEmail) {
      onOpenAuth('forgot');
      return;
    }
    try {
      setSendingReset(true);
      const result = await onSendPasswordReset(currentUserEmail);
      setResetFeedback(result);
    } finally {
      setSendingReset(false);
    }
  }

  const memberSince = currentProfile?.createdAtMs
    ? new Date(currentProfile.createdAtMs).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Today';

  return (
    <div className="space-y-5">
      {/* ==================== CURRENT SUBSCRIPTION BANNER ==================== */}
      <section className="rounded-2xl border border-[#DCE1F9] bg-gradient-to-r from-[#EEF0FF] via-white to-[#ECFDF5] p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#525CEB] to-emerald-500 text-white shadow-sm">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900">
                  Clear Pocket Subscription — Free Plan
                </h2>
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                  Active · Free
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                All Clear Pocket features are currently <span className="font-bold text-emerald-700">100% Free</span> (AED 0 / ₹0 per month). No payment card required.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentUserEmail ? (
              <div className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-right">
                <p className="text-[10px] font-semibold uppercase text-slate-400">Billing Cycle</p>
                <p className="tabular-nums text-xs font-extrabold text-emerald-700">
                  {currency === 'INR' ? '₹0 / month' : 'AED 0 / month'} · Active
                </p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8DDF8] bg-white px-3.5 py-2 text-xs font-bold text-[#525CEB] hover:bg-[#EEF0FF]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#525CEB] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#434CD8]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Sign Up Free
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ==================== PLAN CARDS (FREE ACTIVE + UPCOMING TIERS) ==================== */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Free Plan (Current Active) */}
        <div className="flex flex-col justify-between rounded-2xl border-2 border-[#525CEB] bg-white p-5 shadow-[0_6px_24px_rgba(82,92,235,0.08)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF0FF] px-2.5 py-1 text-[11px] font-extrabold text-[#525CEB]">
                <Sparkles className="h-3.5 w-3.5" />
                Current Plan
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                FREE NOW
              </span>
            </div>
            <h3 className="mt-3 text-lg font-extrabold text-slate-900">Free Starter</h3>
            <p className="tabular-nums mt-1 text-2xl font-black text-slate-900">
              {currency === 'INR' ? '₹0' : 'AED 0'}
              <span className="text-xs font-semibold text-slate-400"> / month</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Complete personal finance workspace unlocked free for all signed-in accounts.
            </p>

            <ul className="mt-4 space-y-2">
              {FREE_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2 text-xs text-slate-700">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5">
            {currentUserEmail ? (
              <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2.5 text-xs font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                Active on Your Account
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="w-full rounded-xl bg-[#525CEB] py-2.5 text-xs font-bold text-white hover:bg-[#434CD8]"
              >
                Create Free Account
              </button>
            )}
          </div>
        </div>

        {/* Pro Plan (Coming Soon — Free During Launch) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                Coming Soon
              </span>
              <span className="text-[10px] font-bold text-slate-400">FUTURE TIER</span>
            </div>
            <h3 className="mt-3 text-lg font-extrabold text-slate-900">Clear Pocket Pro</h3>
            <p className="tabular-nums mt-1 text-2xl font-black text-slate-900">
              Free
              <span className="text-xs font-semibold text-slate-400"> during early access</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Advanced automation and AI forecasting tools—currently free while we launch.
            </p>

            <ul className="mt-4 space-y-2">
              {PRO_UPCOMING_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2 text-xs text-slate-600">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#525CEB]" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleToggleWaitlist}
            className={`mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
              proWaitlist
                ? 'bg-[#EEF0FF] text-[#525CEB] ring-1 ring-indigo-200'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-[#525CEB] hover:text-[#525CEB]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            {proWaitlist ? 'Joined Pro Early Access Waitlist' : 'Notify Me When Pro Launches'}
          </button>
        </div>

        {/* Family / Business Plan */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700">
                Roadmap
              </span>
              <span className="text-[10px] font-bold text-slate-400">TEAMS &amp; INVESTORS</span>
            </div>
            <h3 className="mt-3 text-lg font-extrabold text-slate-900">Family &amp; Business</h3>
            <p className="tabular-nums mt-1 text-2xl font-black text-slate-900">
              Free
              <span className="text-xs font-semibold text-slate-400"> beta preview</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Built for families and multi-asset investors sharing hotel, land &amp; rental returns.
            </p>

            <ul className="mt-4 space-y-2">
              {BUSINESS_UPCOMING_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2 text-xs text-slate-600">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-600" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 rounded-xl bg-slate-50 py-2.5 text-center text-xs font-semibold text-slate-500">
            Included Free During Launch
          </div>
        </div>
      </section>

      {/* ==================== ACCOUNT DETAILS & AUTHENTICATION SECURITY ==================== */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)] lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#525CEB]">
                <UserIcon className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Account Profile Details</h3>
                <p className="text-xs text-slate-500">
                  Manage your personal profile, preferred currency &amp; contact number.
                </p>
              </div>
            </div>
            {currentUserEmail && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                Member since {memberSince}
              </span>
            )}
          </div>

          {!currentUserEmail ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-[#FAFBFD] p-5 text-center">
              <p className="text-xs font-semibold text-slate-700">
                Sign in or create a free account to save your profile and subscription preferences.
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-[#525CEB] hover:text-[#525CEB]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#525CEB] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#434CD8]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Sign Up Free
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={80}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#525CEB]"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={currentUserEmail}
                      disabled
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mobile Number (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      maxLength={30}
                      placeholder="+971 / +91"
                      className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-[#525CEB]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Default Currency
                  </label>
                  <select
                    value={preferredCurrency}
                    onChange={(e) => setPreferredCurrency(e.target.value as Currency)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#525CEB]"
                  >
                    {Array.from(
                      new Set([
                        preferredCurrency,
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
                      ])
                    ).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#525CEB] px-4 py-2 text-xs font-bold text-white hover:bg-[#434CD8] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Account Details'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Security & Password Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E6E9F4] bg-white p-5 shadow-[0_2px_10px_rgba(30,41,59,0.03)] lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Authentication &amp; Security</h3>
                <p className="text-xs text-slate-500">Password reset &amp; session controls</p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-100 bg-[#FAFBFD] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Account Role</span>
                <span className="font-bold text-slate-900">{isAdmin ? 'Admin' : 'Standard User'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Subscription</span>
                <span className="font-bold text-emerald-700">Free Plan (Active)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Sign-in Method</span>
                <span className="font-bold text-slate-800">
                  {currentProfile?.authProvider === 'password'
                    ? 'Email & Password'
                    : currentUserEmail
                    ? 'Google Sign-In'
                    : 'Not signed in'}
                </span>
              </div>
            </div>

            {resetFeedback && (
              <div
                className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${
                  resetFeedback.ok
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {resetFeedback.message}
              </div>
            )}
          </div>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              disabled={sendingReset}
              onClick={handleResetPasswordClick}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 hover:border-[#525CEB] hover:text-[#525CEB]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {sendingReset
                ? 'Sending Reset Email...'
                : currentUserEmail
                ? 'Send Password Reset Email'
                : 'Forgot Password? Reset Here'}
            </button>

            {currentUserEmail && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/50 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Workspace Data Cleanup & App Version */}
      {currentUserEmail && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-22px_rgba(15,23,42,0.18)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Workspace Data &amp; App Version</h3>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  Clear Pocket v2.2
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Remove previously loaded sample data or clear all records in your private account to start fresh.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh App
              </button>

              {hasSampleData && onClearSampleData && (
                <button
                  type="button"
                  disabled={clearingData}
                  onClick={async () => {
                    try {
                      setClearingData(true);
                      await onClearSampleData();
                    } finally {
                      setClearingData(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {clearingData ? 'Removing...' : 'Remove Sample Data'}
                </button>
              )}

              {onResetWorkspaceData && !confirmResetAll && (
                <button
                  type="button"
                  disabled={clearingData}
                  onClick={() => setConfirmResetAll(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All My Data
                </button>
              )}
            </div>
          </div>

          {confirmResetAll && onResetWorkspaceData && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-900">
              <span>
                This permanently deletes all transactions, banks, cards, bills, debts, investments, and goals in your account. Continue?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(false)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={clearingData}
                  onClick={async () => {
                    try {
                      setClearingData(true);
                      await onResetWorkspaceData();
                      setConfirmResetAll(false);
                    } finally {
                      setClearingData(false);
                    }
                  }}
                  className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {clearingData ? 'Clearing...' : 'Yes, Clear Everything'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
