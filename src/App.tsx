import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  Bot,
  CalendarClock,
  Coins,
  CreditCard,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  resetPasswordByEmail,
  signOutUser,
} from './firebase';
import {
  ADMIN_EMAIL,
  BANK_ACCOUNT_TYPES,
  BILL_TYPES,
  computeLedgerSummary,
  DEFAULT_ASSET_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_VISIBLE_FEATURES,
  detectRegionCurrency,
  formatCurrency,
  getCurrentYearMonth,
  getDeadlineInfo,
  getDefaultSettingsForCurrency,
  getTodayIso,
  normalizeCurrencyCode,
  type AssetHoldingRecord,
  type AssistantMessageRecord,
  type BankAccountRecord,
  type BankAccountType,
  type BillFrequency,
  type BudgetMap,
  type CardSummary,
  type CreditCardRecord,
  type Currency,
  type CurrencyViewMode,
  type CustomTrackerRecord,
  type DebtLedgerRecord,
  type FeatureKey,
  type IncomeSourceRecord,
  type PaymentSource,
  type RecurringBillRecord,
  type SubscriptionPlan,
  type SubscriptionStatus,
  type TransactionRecord,
  type UserProfileRecord,
  type UserSettings,
} from './lib/ledger';
import { parseExpenseCsv } from './lib/csv';
import { Dashboard, type NavView } from './components/Dashboard';
import { AssistantPanel } from './components/AssistantPanel';
import { ExpenseModal } from './components/ExpenseModal';
import { CustomizeModal } from './components/CustomizeModal';
import { AuthModal, type AuthModalTab } from './components/AuthModal';
import { LandingAuthPage } from './components/LandingAuthPage';
import { AddCurrencyModal } from './components/AddCurrencyModal';
import { ToolsDrawer } from './components/ToolsDrawer';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authNotice, setAuthNotice] = useState<{
    message: string;
    externalUrl?: string;
  } | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('signin');
  const [isCurrencyModalOpen, setIsCurrencyModalOpen] = useState(false);

  const initialRegionCur = useMemo(() => detectRegionCurrency().code, []);
  const [currencyMode, setCurrencyMode] = useState<CurrencyViewMode>(initialRegionCur);
  const [settings, setSettings] = useState<UserSettings>(() =>
    getDefaultSettingsForCurrency(initialRegionCur)
  );
  const showAllCurrencies = currencyMode === 'ALL';
  const currency: Currency =
    currencyMode === 'ALL'
      ? normalizeCurrencyCode(settings.currency, 'AED')
      : normalizeCurrencyCode(currencyMode, 'AED');
  const [currentProfile, setCurrentProfile] = useState<UserProfileRecord | null>(null);
  const [cloudTransactions, setCloudTransactions] = useState<TransactionRecord[]>([]);
  const [cloudIncomes, setCloudIncomes] = useState<IncomeSourceRecord[]>([]);
  const [cloudAssets, setCloudAssets] = useState<AssetHoldingRecord[]>([]);
  const [cloudCards, setCloudCards] = useState<CreditCardRecord[]>([]);
  const [cloudBanks, setCloudBanks] = useState<BankAccountRecord[]>([]);
  const [cloudBills, setCloudBills] = useState<RecurringBillRecord[]>([]);
  const [cloudDebts, setCloudDebts] = useState<DebtLedgerRecord[]>([]);
  const [cloudTrackers, setCloudTrackers] = useState<CustomTrackerRecord[]>([]);
  const [cloudMessages, setCloudMessages] = useState<AssistantMessageRecord[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfileRecord[]>([]);
  const [previewMessages, setPreviewMessages] = useState<AssistantMessageRecord[]>([]);

  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedPaymentSource, setSelectedPaymentSource] = useState<PaymentSource | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [isToolsDrawerOpen, setIsToolsDrawerOpen] = useState(false);
  const [isNoraDrawerOpen, setIsNoraDrawerOpen] = useState(false);
  const [isRailCollapsed, setIsRailCollapsed] = useState(false);
  const [privacyMasked, setPrivacyMasked] = useState(false);
  const [isSendingNora, setIsSendingNora] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [viewRoleMode, setViewRoleMode] = useState<'admin' | 'user'>('user');

  const isAdmin = Boolean(
    user?.email && user.email.toLowerCase() === ADMIN_EMAIL && user.emailVerified
  );

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  }

  function openAuthModal(tab: AuthModalTab = 'signin') {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }

  function handleChangeViewRoleMode(mode: 'admin' | 'user') {
    if (mode === 'admin' && !isAdmin) {
      setViewRoleMode('user');
      return;
    }
    setViewRoleMode(mode);
    if (mode === 'admin') {
      setActiveView('admin');
      showToast('Switched to Admin View');
    } else {
      if (activeView === 'admin') {
        setActiveView('dashboard');
      }
      showToast('Switched to User View');
    }
  }

  useEffect(() => {
    if (!isAdmin) {
      setViewRoleMode('user');
      setActiveView((prev) => (prev === 'admin' ? 'dashboard' : prev));
    }
  }, [isAdmin]);

  // Normalize 127.0.0.1 -> localhost on load
  useEffect(() => {
    if (window.location.hostname === '127.0.0.1') {
      const nextUrl = new URL(window.location.href);
      nextUrl.hostname = 'localhost';
      window.location.replace(nextUrl.toString());
    }
  }, []);

  // Scoped Firestore listeners gated behind onAuthStateChanged
  useEffect(() => {
    let unsubs: Unsubscribe[] = [];
    const cleanup = () => {
      for (const u of unsubs) u();
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      cleanup();
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setCurrentProfile(null);
        setCloudTransactions([]);
        setCloudIncomes([]);
        setCloudAssets([]);
        setCloudCards([]);
        setCloudBanks([]);
        setCloudBills([]);
        setCloudDebts([]);
        setCloudTrackers([]);
        setCloudMessages([]);
        setAllUsers([]);
        return;
      }

      setAuthNotice(null);

      const userIsAdmin = Boolean(
        currentUser.email &&
          currentUser.email.toLowerCase() === ADMIN_EMAIL &&
          currentUser.emailVerified
      );
      const detectedProvider: 'google' | 'password' = currentUser.providerData.some(
        (p) => p.providerId === 'password'
      )
        ? 'password'
        : 'google';

      // Sync user profile record (create on first login with Free plan; update metadata on repeat login)
      void (async () => {
        const userRef = doc(db, 'users', currentUser.uid);
        try {
          const snap = await getDoc(userRef);
          const safeEmail = (currentUser.email || '').slice(0, 120);
          const safeName = (
            currentUser.displayName ||
            currentUser.email?.split('@')[0] ||
            'Clear Pocket User'
          ).slice(0, 80);
          const safePhoto = (currentUser.photoURL || '').slice(0, 500);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              email: safeEmail,
              displayName: safeName,
              photoURL: safePhoto,
              phone: '',
              preferredCurrency: currency,
              authProvider: detectedProvider,
              role: userIsAdmin ? 'admin' : 'user',
              status: 'active',
              plan: 'free',
              subscriptionStatus: 'active',
              proWaitlist: false,
              createdAt: serverTimestamp(),
              lastLoginAt: serverTimestamp(),
            });
          } else {
            await updateDoc(userRef, {
              email: safeEmail,
              displayName: safeName,
              photoURL: safePhoto,
              authProvider: detectedProvider,
              lastLoginAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Could not sync user profile:', err);
        }
      })();

      // 0a. Current User Profile & Subscription Listener
      unsubs.push(
        onSnapshot(
          doc(db, 'users', currentUser.uid),
          (snap) => {
            if (!snap.exists()) return;
            const data = snap.data();
            setCurrentProfile({
              uid: String(data.uid || currentUser.uid),
              email: String(data.email || currentUser.email || ''),
              displayName: String(data.displayName || currentUser.displayName || 'User'),
              photoURL: String(data.photoURL || ''),
              phone: String(data.phone || ''),
              preferredCurrency: normalizeCurrencyCode(data.preferredCurrency, 'AED'),
              authProvider: data.authProvider === 'password' ? 'password' : 'google',
              role: data.role === 'admin' ? 'admin' : 'user',
              status: data.status === 'suspended' ? 'suspended' : 'active',
              plan: (data.plan === 'pro' ? 'pro' : 'free') as SubscriptionPlan,
              subscriptionStatus: (
                data.subscriptionStatus === 'trial' || data.subscriptionStatus === 'canceled'
                  ? data.subscriptionStatus
                  : 'active'
              ) as SubscriptionStatus,
              proWaitlist: Boolean(data.proWaitlist),
              createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
              lastLoginAtMs: data.lastLoginAt?.toMillis ? data.lastLoginAt.toMillis() : Date.now(),
            });
          },
          (err) => handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`)
        )
      );

      // 0b. Bank Accounts
      unsubs.push(
        onSnapshot(
          query(collection(db, 'banks'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudBanks(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId || currentUser.uid),
                  bankName: String(data.bankName || 'Bank Account'),
                  accountType: (data.accountType as BankAccountType) || 'Savings',
                  openingBalance: Number(data.openingBalance || 0),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
                  createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'banks')
        )
      );

      // 0c. Admin-only Users Directory
      if (userIsAdmin) {
        unsubs.push(
          onSnapshot(
            collection(db, 'users'),
            (snap) => {
              setAllUsers(
                snap.docs
                  .map((d) => {
                    const data = d.data();
                    return {
                      uid: String(data.uid || d.id),
                      email: String(data.email || ''),
                      displayName: String(data.displayName || 'User'),
                      photoURL: String(data.photoURL || ''),
                      phone: String(data.phone || ''),
                      preferredCurrency: normalizeCurrencyCode(data.preferredCurrency, 'AED'),
                      authProvider:
                        data.authProvider === 'password'
                          ? ('password' as const)
                          : ('google' as const),
                      role: data.role === 'admin' ? ('admin' as const) : ('user' as const),
                      status: data.status === 'suspended' ? ('suspended' as const) : ('active' as const),
                      plan: (data.plan === 'pro' ? 'pro' : 'free') as SubscriptionPlan,
                      subscriptionStatus: (
                        data.subscriptionStatus === 'trial' || data.subscriptionStatus === 'canceled'
                          ? data.subscriptionStatus
                          : 'active'
                      ) as SubscriptionStatus,
                      proWaitlist: Boolean(data.proWaitlist),
                      createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : 0,
                      lastLoginAtMs: data.lastLoginAt?.toMillis ? data.lastLoginAt.toMillis() : 0,
                    };
                  })
                  .sort((a, b) => (b.lastLoginAtMs || 0) - (a.lastLoginAtMs || 0))
              );
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'users')
          )
        );
      } else {
        setAllUsers([]);
      }

      // 1. Transactions
      unsubs.push(
        onSnapshot(
          query(collection(db, 'transactions'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudTransactions(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId || currentUser.uid),
                  merchant: String(data.merchant || ''),
                  amount: Number(data.amount || 0),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
                  category: String(data.category || 'Other'),
                  paymentSource: (data.paymentSource as PaymentSource) || 'Bank',
                  paymentAccountId: data.paymentAccountId ? String(data.paymentAccountId) : undefined,
                  paymentAccountName: data.paymentAccountName ? String(data.paymentAccountName) : undefined,
                  date: String(data.date || getTodayIso()),
                  note: String(data.note || ''),
                  source: data.source || 'manual',
                  createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
        )
      );

      // 2. Income Sources
      unsubs.push(
        onSnapshot(
          query(collection(db, 'incomes'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudIncomes(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId || currentUser.uid),
                  name: String(data.name || 'Income'),
                  incomeType: String(data.incomeType || 'Salary'),
                  subCategory: data.subCategory ? String(data.subCategory) : undefined,
                  amount: Number(data.amount || 0),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
                  depositAccountType: data.depositAccountType
                    ? (data.depositAccountType as PaymentSource)
                    : undefined,
                  depositAccountId: data.depositAccountId ? String(data.depositAccountId) : undefined,
                  depositAccountName: data.depositAccountName
                    ? String(data.depositAccountName)
                    : undefined,
                  expectedDay:
                    data.expectedDay !== undefined && Number.isFinite(Number(data.expectedDay))
                      ? Math.round(Math.min(31, Math.max(1, Number(data.expectedDay))))
                      : undefined,
                  reminderEnabled:
                    data.reminderEnabled !== undefined ? Boolean(data.reminderEnabled) : undefined,
                  lastReceivedMonth: data.lastReceivedMonth
                    ? String(data.lastReceivedMonth)
                    : undefined,
                  createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'incomes')
        )
      );

      // 3. Asset Investments
      unsubs.push(
        onSnapshot(
          query(collection(db, 'assets'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudAssets(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId || currentUser.uid),
                  name: String(data.name || 'Asset'),
                  assetType: String(data.assetType || 'Gold'),
                  subCategory: data.subCategory ? String(data.subCategory) : undefined,
                  quantity: String(data.quantity || ''),
                  weightGrams: data.weightGrams !== undefined ? Number(data.weightGrams) : undefined,
                  karat: data.karat ? String(data.karat) : undefined,
                  value: Number(data.value || 0),
                  purchasePrice: data.purchasePrice !== undefined ? Number(data.purchasePrice) : undefined,
                  purchaseDate: data.purchaseDate ? String(data.purchaseDate) : undefined,
                  monthlyRevenue: data.monthlyRevenue !== undefined ? Number(data.monthlyRevenue) : undefined,
                  monthlyExpense: data.monthlyExpense !== undefined ? Number(data.monthlyExpense) : undefined,
                  shareRatio: data.shareRatio !== undefined ? Number(data.shareRatio) : 100,
                  dividendDueDate: data.dividendDueDate ? String(data.dividendDueDate) : undefined,
                  dividendBooked: Boolean(data.dividendBooked),
                  profitBooked: Boolean(data.profitBooked),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
                  note: String(data.note || ''),
                  createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'assets')
        )
      );

      // 4. Credit Cards
      unsubs.push(
        onSnapshot(
          query(collection(db, 'cards'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudCards(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId || currentUser.uid),
                  name: String(data.name || 'Credit Card'),
                  creditLimit: Number(data.creditLimit || 0),
                  openingBalance: Number(data.openingBalance || 0),
                  dueDay: Number(data.dueDay || 15),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
                  createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'cards')
        )
      );

      // 5. Recurring Bills & Subscriptions
      unsubs.push(
        onSnapshot(
          query(collection(db, 'bills'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudBills(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId || currentUser.uid),
                  name: String(data.name || 'Bill'),
                  billType: String(data.billType || 'Subscription'),
                  amount: Number(data.amount || 0),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
                  frequency: (data.frequency as BillFrequency) || 'Monthly',
                  nextDueDate: String(data.nextDueDate || getTodayIso()),
                  paymentSource: (data.paymentSource as PaymentSource) || 'Bank',
                  paymentAccountId: data.paymentAccountId ? String(data.paymentAccountId) : undefined,
                  paymentAccountName: data.paymentAccountName
                    ? String(data.paymentAccountName)
                    : undefined,
                  active: data.active !== false,
                  createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'bills')
        )
      );

      // 6. Accounts Payable & Receivable
      unsubs.push(
        onSnapshot(
          query(collection(db, 'debts'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudDebts(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId || currentUser.uid),
                  kind: data.kind === 'payable' ? 'payable' : 'receivable',
                  personName: String(data.personName || 'Contact'),
                  amount: Number(data.amount || 0),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
                  dueDate: String(data.dueDate || ''),
                  status: data.status === 'settled' ? 'settled' : 'open',
                  note: String(data.note || ''),
                  settledPaymentSource: data.settledPaymentSource
                    ? (data.settledPaymentSource as PaymentSource)
                    : undefined,
                  settledAccountId: data.settledAccountId ? String(data.settledAccountId) : undefined,
                  settledAccountName: data.settledAccountName
                    ? String(data.settledAccountName)
                    : undefined,
                  createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'debts')
        )
      );

      // 7. Custom Trackers
      unsubs.push(
        onSnapshot(
          query(collection(db, 'trackers'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudTrackers(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId || currentUser.uid),
                  title: String(data.title || 'Tracker'),
                  currentAmount: Number(data.currentAmount || 0),
                  targetAmount: Number(data.targetAmount || 1),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
                  createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'trackers')
        )
      );

      // 8. Settings
      unsubs.push(
        onSnapshot(
          doc(db, 'settings', currentUser.uid),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data();
              const activeCur: Currency = normalizeCurrencyCode(data.currency, 'AED');
              const rawRates: Record<string, number> =
                data.currencyRates && typeof data.currencyRates === 'object'
                  ? Object.fromEntries(
                      Object.entries(data.currencyRates as Record<string, unknown>)
                        .filter(([, v]) => Number.isFinite(Number(v)) && Number(v) > 0)
                        .map(([k, v]) => [normalizeCurrencyCode(k, 'AED'), Number(v)])
                    )
                  : {};
              const fallback = getDefaultSettingsForCurrency(activeCur, rawRates);
              const parsedCustomCurrencies =
                Array.isArray(data.customCurrencies) && data.customCurrencies.length > 0
                  ? Array.from(
                      new Set(
                        data.customCurrencies.map((c: unknown) =>
                          normalizeCurrencyCode(String(c || ''), 'AED')
                        )
                      )
                    )
                  : ['AED', 'INR'];
              setSettings({
                currency: activeCur,
                monthlyIncome: Number(data.monthlyIncome ?? fallback.monthlyIncome),
                savingsTarget: Number(data.savingsTarget ?? fallback.savingsTarget),
                fxAedToInr: Number(data.fxAedToInr ?? 23.0),
                budgets:
                  data.budgets && typeof data.budgets === 'object'
                    ? (data.budgets as BudgetMap)
                    : { ...fallback.budgets },
                visibleFeatures: {
                  ...DEFAULT_VISIBLE_FEATURES,
                  ...(data.visibleFeatures || {}),
                },
                customExpenseCategories: Array.isArray(data.customExpenseCategories)
                  ? data.customExpenseCategories.map(String)
                  : [],
                customIncomeCategories: Array.isArray(data.customIncomeCategories)
                  ? data.customIncomeCategories.map(String)
                  : [],
                customIncomeSubCategories: Array.isArray(data.customIncomeSubCategories)
                  ? data.customIncomeSubCategories.map(String)
                  : [],
                customAssetCategories: Array.isArray(data.customAssetCategories)
                  ? data.customAssetCategories.map(String)
                  : [],
                customAssetSubCategories: Array.isArray(data.customAssetSubCategories)
                  ? data.customAssetSubCategories.map(String)
                  : [],
                customBankAccountTypes: Array.isArray(data.customBankAccountTypes)
                  ? data.customBankAccountTypes.map(String)
                  : [],
                customBillTypes: Array.isArray(data.customBillTypes)
                  ? data.customBillTypes.map(String)
                  : [],
                customCurrencies: parsedCustomCurrencies,
                currencyRates: rawRates,
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `settings/${currentUser.uid}`)
        )
      );

      // 9. Nora AI Messages
      unsubs.push(
        onSnapshot(
          query(collection(db, 'messages'), where('ownerId', '==', currentUser.uid)),
          (snap) => {
            setCloudMessages(
              snap.docs
                .map((d) => {
                  const data = d.data();
                  return {
                    id: d.id,
                    ownerId: String(data.ownerId || currentUser.uid),
                    role: data.role === 'user' ? ('user' as const) : ('assistant' as const),
                    content: String(data.content || ''),
                    currency: normalizeCurrencyCode(data.currency, 'AED'),
                    actionTransactionId: data.actionTransactionId
                      ? String(data.actionTransactionId)
                      : undefined,
                    actionSummary: data.actionSummary ? String(data.actionSummary) : undefined,
                    createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                  };
                })
                .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'messages')
        )
      );
    });

    return () => {
      cleanup();
      unsubAuth();
    };
  }, []);

  const activeTransactions = cloudTransactions;
  const activeIncomes = cloudIncomes;
  const activeAssets = cloudAssets;
  const activeCards = cloudCards;
  const activeBanks = cloudBanks;
  const activeBills = cloudBills;
  const activeDebts = cloudDebts;
  const activeTrackers = cloudTrackers;

  const effectiveSettings = useMemo<UserSettings>(
    () => ({ ...settings, currency }),
    [settings, currency]
  );

  const summary = useMemo(
    () =>
      computeLedgerSummary(
        activeTransactions,
        effectiveSettings,
        activeIncomes,
        activeAssets,
        activeCards,
        activeBills,
        activeDebts,
        activeBanks
      ),
    [
      activeTransactions,
      effectiveSettings,
      activeIncomes,
      activeAssets,
      activeCards,
      activeBills,
      activeDebts,
      activeBanks,
    ]
  );

  const expenseCategories = useMemo(
    () =>
      settings.customExpenseCategories && settings.customExpenseCategories.length > 0
        ? Array.from(new Set(settings.customExpenseCategories))
        : [...DEFAULT_EXPENSE_CATEGORIES],
    [settings.customExpenseCategories]
  );
  const incomeCategories = useMemo(
    () =>
      settings.customIncomeCategories && settings.customIncomeCategories.length > 0
        ? Array.from(new Set(settings.customIncomeCategories))
        : [...DEFAULT_INCOME_CATEGORIES],
    [settings.customIncomeCategories]
  );
  const assetCategories = useMemo(
    () =>
      settings.customAssetCategories && settings.customAssetCategories.length > 0
        ? Array.from(new Set(settings.customAssetCategories))
        : [...DEFAULT_ASSET_CATEGORIES],
    [settings.customAssetCategories]
  );
  const bankAccountTypes = useMemo(
    () =>
      Array.from(
        new Set([...BANK_ACCOUNT_TYPES, ...(settings.customBankAccountTypes || [])])
      ).slice(0, 30),
    [settings.customBankAccountTypes]
  );
  const billTypes = useMemo(
    () =>
      Array.from(new Set([...BILL_TYPES, ...(settings.customBillTypes || [])])).slice(0, 30),
    [settings.customBillTypes]
  );

  const enabledCurrencies = useMemo(() => {
    const raw = (settings.customCurrencies || []).map((c) => normalizeCurrencyCode(c, 'AED'));
    const list = Array.from(new Set(raw.filter((c) => c.length === 3)));
    if (list.length > 0) return list.slice(0, 12);
    return Array.from(new Set([initialRegionCur, 'AED', 'INR'])).slice(0, 12);
  }, [initialRegionCur, settings.customCurrencies]);

  // All card & bank summaries across ALL enabled currencies so ExpenseModal can switch seamlessly
  const { allCardSummaries, allBankSummaries } = useMemo(() => {
    const cardsAcc = [];
    const banksAcc = [];
    for (const code of enabledCurrencies) {
      const s = computeLedgerSummary(
        activeTransactions,
        { ...effectiveSettings, currency: code },
        activeIncomes,
        activeAssets,
        activeCards,
        activeBills,
        activeDebts,
        activeBanks
      );
      cardsAcc.push(...s.cardSummaries);
      banksAcc.push(...s.bankSummaries);
    }
    return {
      allCardSummaries: cardsAcc,
      allBankSummaries: banksAcc,
    };
  }, [
    enabledCurrencies,
    activeTransactions,
    effectiveSettings,
    activeIncomes,
    activeAssets,
    activeCards,
    activeBills,
    activeDebts,
    activeBanks,
  ]);

  const activeMessages = useMemo(() => {
    const base = user ? cloudMessages : previewMessages;
    return showAllCurrencies ? base : base.filter((m) => m.currency === currency);
  }, [user, cloudMessages, previewMessages, currency, showAllCurrencies]);

  const existingTransactionIds = useMemo(
    () => new Set(activeTransactions.map((t) => t.id)),
    [activeTransactions]
  );

  async function ensureSignedIn(): Promise<User | null> {
    if (auth.currentUser) return auth.currentUser;
    openAuthModal('signin');
    return null;
  }

  async function handleAuthSuccess(meta?: {
    displayName?: string;
    preferredCurrency?: Currency;
    phone?: string;
    authProvider: 'google' | 'password';
  }) {
    const activeUser = auth.currentUser;
    setAuthNotice(null);
    if (!activeUser) return;
    const chosenCur = normalizeCurrencyCode(meta?.preferredCurrency, currency);
    if (meta?.preferredCurrency) {
      setCurrencyMode(chosenCur);
    }
    const userRef = doc(db, 'users', activeUser.uid);
    try {
      const snap = await getDoc(userRef);
      const safeEmail = (activeUser.email || '').slice(0, 120);
      const safeName = (
        meta?.displayName ||
        activeUser.displayName ||
        activeUser.email?.split('@')[0] ||
        'Clear Pocket User'
      ).slice(0, 80);
      const safePhoto = (activeUser.photoURL || '').slice(0, 500);
      const safePhone = (meta?.phone || '').slice(0, 30);
      const userIsAdmin = Boolean(
        activeUser.email &&
          activeUser.email.toLowerCase() === ADMIN_EMAIL &&
          activeUser.emailVerified
      );
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: activeUser.uid,
          email: safeEmail,
          displayName: safeName,
          photoURL: safePhoto,
          phone: safePhone,
          preferredCurrency: chosenCur,
          authProvider: meta?.authProvider || 'google',
          role: userIsAdmin ? 'admin' : 'user',
          status: 'active',
          plan: 'free',
          subscriptionStatus: 'active',
          proWaitlist: false,
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        });
      } else if (meta?.displayName || meta?.phone || meta?.preferredCurrency) {
        await updateDoc(userRef, {
          email: safeEmail,
          displayName: safeName,
          phone: safePhone,
          preferredCurrency: chosenCur,
          authProvider: meta?.authProvider || 'google',
          lastLoginAt: serverTimestamp(),
        });
      }
      showToast(`Signed in as ${safeName} · Free Plan Active`);
    } catch (err) {
      console.warn('Could not save profile after sign-in:', err);
    }
  }

  async function handleUpdateProfileDetails(updates: {
    displayName: string;
    phone: string;
    preferredCurrency: Currency;
    proWaitlist: boolean;
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const normCur = normalizeCurrencyCode(updates.preferredCurrency, 'AED');
    try {
      await updateDoc(doc(db, 'users', activeUser.uid), {
        email: (activeUser.email || '').slice(0, 120),
        displayName: updates.displayName.trim().slice(0, 80),
        phone: updates.phone.trim().slice(0, 30),
        preferredCurrency: normCur,
        proWaitlist: Boolean(updates.proWaitlist),
        lastLoginAt: serverTimestamp(),
      });
      await handleAddCurrency(normCur);
      showToast('Account details & subscription preferences saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${activeUser.uid}`);
    }
  }

  async function persistSettings(targetUser: User, next: UserSettings) {
    const ref = doc(db, 'settings', targetUser.uid);
    const cleanedRates: Record<string, number> = {};
    if (next.currencyRates) {
      for (const [k, v] of Object.entries(next.currencyRates).slice(0, 20)) {
        const code = normalizeCurrencyCode(k, '');
        if (code.length === 3 && Number.isFinite(Number(v)) && Number(v) > 0) {
          cleanedRates[code] = Number(v);
        }
      }
    }
    const rawCurrencies = (next.customCurrencies || []).map((c) =>
      normalizeCurrencyCode(c, 'AED')
    );
    const cleanedCurrencies = Array.from(
      new Set(rawCurrencies.length > 0 ? rawCurrencies : [normalizeCurrencyCode(next.currency, 'AED')])
    ).slice(0, 12);
    const cleanedBudgets: BudgetMap = {};
    for (const [k, v] of Object.entries(next.budgets || {}).slice(0, 40)) {
      const key = k.trim().slice(0, 40);
      const val = Number(v);
      if (key && Number.isFinite(val) && val >= 0) {
        cleanedBudgets[key] = Math.round(val * 100) / 100;
      }
    }
    try {
      await setDoc(
        ref,
        {
          ownerId: targetUser.uid,
          currency: normalizeCurrencyCode(next.currency, 'AED'),
          monthlyIncome: next.monthlyIncome,
          savingsTarget: next.savingsTarget,
          fxAedToInr: next.fxAedToInr,
          budgets: cleanedBudgets,
          visibleFeatures: next.visibleFeatures,
          customExpenseCategories: (next.customExpenseCategories || []).slice(0, 30),
          customIncomeCategories: (next.customIncomeCategories || []).slice(0, 30),
          customIncomeSubCategories: (next.customIncomeSubCategories || []).slice(0, 40),
          customAssetCategories: (next.customAssetCategories || []).slice(0, 30),
          customAssetSubCategories: (next.customAssetSubCategories || []).slice(0, 40),
          customBankAccountTypes: (next.customBankAccountTypes || []).slice(0, 30),
          customBillTypes: (next.customBillTypes || []).slice(0, 30),
          customCurrencies: cleanedCurrencies,
          currencyRates: cleanedRates,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `settings/${targetUser.uid}`);
    }
  }

  async function handleCurrencyModeSwitch(nextMode: CurrencyViewMode) {
    setCurrencyMode(nextMode);
    setSelectedCategory(null);
    setSelectedPaymentSource(null);
    if (nextMode !== 'ALL') {
      const code = normalizeCurrencyCode(nextMode, 'AED');
      const defaults = getDefaultSettingsForCurrency(code, settings.currencyRates);
      const hasBudgets = Object.keys(settings.budgets || {}).length > 0;
      const nextSettings: UserSettings = {
        ...settings,
        currency: code,
        savingsTarget: settings.savingsTarget > 0 ? settings.savingsTarget : defaults.savingsTarget,
        budgets: hasBudgets ? settings.budgets : { ...defaults.budgets },
      };
      setSettings(nextSettings);
      if (auth.currentUser) {
        await persistSettings(auth.currentUser, nextSettings);
      }
    }
  }

  async function handleAddCurrency(rawCode: string, ratePerAed?: number) {
    const code = normalizeCurrencyCode(rawCode, 'AED');
    const nextCurrencies = Array.from(
      new Set([...enabledCurrencies, code])
    ).slice(0, 12);
    const nextRates = { ...(settings.currencyRates || {}) };
    if (ratePerAed && Number.isFinite(ratePerAed) && ratePerAed > 0) {
      nextRates[code] = ratePerAed;
    }
    const defaults = getDefaultSettingsForCurrency(code, nextRates);
    const hasBudgets = Object.keys(settings.budgets || {}).length > 0;
    const nextSettings: UserSettings = {
      ...settings,
      currency: code,
      savingsTarget: settings.savingsTarget > 0 ? settings.savingsTarget : defaults.savingsTarget,
      budgets: hasBudgets ? settings.budgets : { ...defaults.budgets },
      customCurrencies: nextCurrencies,
      currencyRates: nextRates,
    };
    setCurrencyMode(code);
    setSettings(nextSettings);
    if (auth.currentUser) {
      await persistSettings(auth.currentUser, nextSettings);
    }
    showToast(`Active currency set to ${code}`);
  }

  async function handleRemoveCurrency(rawCode: string) {
    const code = normalizeCurrencyCode(rawCode, 'AED');
    if (enabledCurrencies.length <= 1) {
      showToast('Keep at least one active currency');
      return;
    }
    const nextCurrencies = enabledCurrencies.filter((c) => c !== code);
    if (nextCurrencies.length === 0) return;
    const nextActive = currency === code ? nextCurrencies[0] : currency;
    if (currencyMode === code) {
      setCurrencyMode(nextActive);
    }
    const nextSettings: UserSettings = {
      ...settings,
      currency: nextActive,
      customCurrencies: nextCurrencies,
    };
    setSettings(nextSettings);
    if (auth.currentUser) {
      await persistSettings(auth.currentUser, nextSettings);
    }
    showToast(`Removed currency ${code}`);
  }

  async function handleUpdateBudgets(nextBudgets: BudgetMap) {
    const sanitized: BudgetMap = {};
    for (const [k, v] of Object.entries(nextBudgets).slice(0, 40)) {
      const key = k.trim().slice(0, 40);
      const val = Number(v);
      if (key && Number.isFinite(val) && val >= 0) {
        sanitized[key] = Math.round(val * 100) / 100;
      }
    }
    const nextSettings: UserSettings = { ...settings, budgets: sanitized };
    setSettings(nextSettings);
    if (auth.currentUser) {
      await persistSettings(auth.currentUser, nextSettings);
    }
    showToast('Monthly category budgets saved');
  }

  async function handleToggleFeature(key: FeatureKey) {
    const nextVisible = {
      ...settings.visibleFeatures,
      [key]: !settings.visibleFeatures[key],
    };
    const nextSettings: UserSettings = { ...settings, visibleFeatures: nextVisible };
    setSettings(nextSettings);
    if (auth.currentUser) {
      await persistSettings(auth.currentUser, nextSettings);
    }
  }

  async function handleAddCustomCategory(
    kind: 'expense' | 'income' | 'asset',
    catName: string
  ) {
    const cleaned = catName.trim().slice(0, 40);
    if (!cleaned) return;
    const field =
      kind === 'expense'
        ? 'customExpenseCategories'
        : kind === 'income'
        ? 'customIncomeCategories'
        : 'customAssetCategories';
    const baseList =
      kind === 'expense'
        ? expenseCategories
        : kind === 'income'
        ? incomeCategories
        : assetCategories;
    if (baseList.some((c) => c.toLowerCase() === cleaned.toLowerCase())) return;
    const nextList = [...baseList, cleaned].slice(0, 30);
    const nextBudgets =
      kind === 'expense'
        ? { ...settings.budgets, [cleaned]: settings.budgets[cleaned] ?? 0 }
        : settings.budgets;
    const nextSettings: UserSettings = {
      ...settings,
      [field]: nextList,
      budgets: nextBudgets,
    };
    setSettings(nextSettings);
    const activeUser = await ensureSignedIn();
    if (activeUser) {
      await persistSettings(activeUser, nextSettings);
    }
    showToast(`Added category "${cleaned}"`);
  }

  async function handleRenameCategory(
    kind: 'expense' | 'income' | 'asset',
    oldName: string,
    newName: string
  ) {
    const cleaned = newName.trim().slice(0, 40);
    if (!cleaned || cleaned === oldName) return;
    const field =
      kind === 'expense'
        ? 'customExpenseCategories'
        : kind === 'income'
        ? 'customIncomeCategories'
        : 'customAssetCategories';
    const baseList =
      kind === 'expense'
        ? expenseCategories
        : kind === 'income'
        ? incomeCategories
        : assetCategories;
    const nextList = Array.from(
      new Set(baseList.map((c) => (c === oldName ? cleaned : c)))
    ).slice(0, 30);
    const nextBudgets = { ...settings.budgets };
    if (kind === 'expense' && Object.prototype.hasOwnProperty.call(nextBudgets, oldName)) {
      nextBudgets[cleaned] = nextBudgets[oldName];
      delete nextBudgets[oldName];
    }
    const nextSettings: UserSettings = {
      ...settings,
      [field]: nextList,
      budgets: nextBudgets,
    };
    setSettings(nextSettings);
    if (selectedCategory === oldName) {
      setSelectedCategory(cleaned);
    }
    const activeUser = await ensureSignedIn();
    if (activeUser) {
      await persistSettings(activeUser, nextSettings);
      try {
        const batch = writeBatch(db);
        let ops = 0;
        if (kind === 'expense') {
          for (const tx of activeTransactions) {
            if (tx.category === oldName && ops < 400) {
              batch.update(doc(db, 'transactions', tx.id), { category: cleaned });
              ops++;
            }
          }
        } else if (kind === 'income') {
          for (const inc of activeIncomes) {
            if (inc.incomeType === oldName && ops < 400) {
              batch.update(doc(db, 'incomes', inc.id), { incomeType: cleaned });
              ops++;
            }
          }
        } else {
          for (const asset of activeAssets) {
            if (asset.assetType === oldName && ops < 400) {
              batch.update(doc(db, 'assets', asset.id), { assetType: cleaned });
              ops++;
            }
          }
        }
        if (ops > 0) {
          await batch.commit();
        }
      } catch (err) {
        console.warn('Could not cascade category rename to existing records:', err);
      }
    }
    showToast(`Renamed "${oldName}" to "${cleaned}"`);
  }

  async function handleDeleteCategory(
    kind: 'expense' | 'income' | 'asset',
    catName: string
  ) {
    const field =
      kind === 'expense'
        ? 'customExpenseCategories'
        : kind === 'income'
        ? 'customIncomeCategories'
        : 'customAssetCategories';
    const baseList =
      kind === 'expense'
        ? expenseCategories
        : kind === 'income'
        ? incomeCategories
        : assetCategories;
    if (baseList.length <= 1) {
      showToast('Keep at least one category');
      return;
    }
    const nextList = baseList.filter((c) => c !== catName);
    const nextBudgets = { ...settings.budgets };
    if (kind === 'expense' && Object.prototype.hasOwnProperty.call(nextBudgets, catName)) {
      delete nextBudgets[catName];
    }
    const nextSettings: UserSettings = {
      ...settings,
      [field]: nextList,
      budgets: nextBudgets,
    };
    setSettings(nextSettings);
    if (selectedCategory === catName) {
      setSelectedCategory(null);
    }
    const activeUser = await ensureSignedIn();
    if (activeUser) {
      await persistSettings(activeUser, nextSettings);
    }
    showToast(`Removed category "${catName}"`);
  }

  async function handleAddAssetSubCategory(subName: string) {
    const cleaned = subName.trim().slice(0, 40);
    if (!cleaned) return;
    const current = settings.customAssetSubCategories || [];
    if (current.some((s) => s.toLowerCase() === cleaned.toLowerCase())) return;
    const nextSettings: UserSettings = {
      ...settings,
      customAssetSubCategories: [...current, cleaned].slice(0, 40),
    };
    setSettings(nextSettings);
    const activeUser = await ensureSignedIn();
    if (activeUser) {
      await persistSettings(activeUser, nextSettings);
    }
    showToast(`Added investment subcategory "${cleaned}"`);
  }

  async function handleAddIncomeSubCategory(subName: string) {
    const cleaned = subName.trim().slice(0, 40);
    if (!cleaned) return;
    const current = settings.customIncomeSubCategories || [];
    if (current.some((s) => s.toLowerCase() === cleaned.toLowerCase())) return;
    const nextSettings: UserSettings = {
      ...settings,
      customIncomeSubCategories: [...current, cleaned].slice(0, 40),
    };
    setSettings(nextSettings);
    const activeUser = await ensureSignedIn();
    if (activeUser) {
      await persistSettings(activeUser, nextSettings);
    }
    showToast(`Added income subcategory "${cleaned}"`);
  }

  async function handleAddBankAccountType(typeName: string) {
    const cleaned = typeName.trim().slice(0, 40);
    if (!cleaned) return;
    if (bankAccountTypes.some((t) => t.toLowerCase() === cleaned.toLowerCase())) return;
    const current = settings.customBankAccountTypes || [];
    const nextSettings: UserSettings = {
      ...settings,
      customBankAccountTypes: [...current, cleaned].slice(0, 30),
    };
    setSettings(nextSettings);
    const activeUser = await ensureSignedIn();
    if (activeUser) {
      await persistSettings(activeUser, nextSettings);
    }
    showToast(`Added account type "${cleaned}"`);
  }

  async function handleAddBillType(typeName: string) {
    const cleaned = typeName.trim().slice(0, 40);
    if (!cleaned) return;
    if (billTypes.some((t) => t.toLowerCase() === cleaned.toLowerCase())) return;
    const current = settings.customBillTypes || [];
    const nextSettings: UserSettings = {
      ...settings,
      customBillTypes: [...current, cleaned].slice(0, 30),
    };
    setSettings(nextSettings);
    const activeUser = await ensureSignedIn();
    if (activeUser) {
      await persistSettings(activeUser, nextSettings);
    }
    showToast(`Added bill type "${cleaned}"`);
  }

  async function handleAddExpense(data: {
    merchant: string;
    amount: number;
    currency?: Currency;
    category: string;
    paymentSource: PaymentSource;
    paymentAccountId?: string;
    paymentAccountName?: string;
    date: string;
    note: string;
    source?: 'manual' | 'nora' | 'csv' | 'bill';
  }): Promise<string | null> {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return null;
    const txCur = data.currency || currency;
    try {
      const ref = await addDoc(collection(db, 'transactions'), {
        ownerId: activeUser.uid,
        merchant: data.merchant.trim().slice(0, 80),
        amount: Math.round(data.amount * 100) / 100,
        currency: txCur,
        category: data.category.trim().slice(0, 40) || expenseCategories[0] || 'Other',
        paymentSource: data.paymentSource,
        paymentAccountId: (data.paymentAccountId || '').slice(0, 128),
        paymentAccountName: (data.paymentAccountName || '').slice(0, 80),
        date: data.date,
        note: data.note.trim().slice(0, 200),
        source: data.source || 'manual',
        createdAt: serverTimestamp(),
      });
      await persistSettings(activeUser, effectiveSettings);
      showToast(
        `Saved ${formatCurrency(data.amount, txCur)} (${data.category}${
          data.paymentAccountName ? ` · ${data.paymentAccountName}` : ''
        })`
      );
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'transactions');
    }
  }

  async function handleDeleteTransaction(txId: string) {
    if (!user) {
      await ensureSignedIn();
      return;
    }
    try {
      await deleteDoc(doc(db, 'transactions', txId));
      showToast('Expense removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `transactions/${txId}`);
    }
  }

  async function handleAddIncomeSource(data: {
    name: string;
    incomeType: string;
    subCategory?: string;
    amount: number;
    currency: Currency;
    depositAccountType?: PaymentSource;
    depositAccountId?: string;
    depositAccountName?: string;
    expectedDay?: number;
    reminderEnabled?: boolean;
    lastReceivedMonth?: string;
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      const payload: Record<string, unknown> = {
        ownerId: activeUser.uid,
        name: data.name.trim().slice(0, 80),
        incomeType: data.incomeType.trim().slice(0, 40),
        subCategory: (data.subCategory || '').trim().slice(0, 40),
        amount: Math.round(data.amount * 100) / 100,
        currency: data.currency,
        expectedDay: Math.round(Math.min(31, Math.max(1, Number(data.expectedDay || 1)))),
        reminderEnabled: data.reminderEnabled !== false,
        lastReceivedMonth: data.lastReceivedMonth || '',
        createdAt: serverTimestamp(),
      };
      if (data.depositAccountType) {
        payload.depositAccountType = data.depositAccountType;
        payload.depositAccountId = (data.depositAccountId || '').slice(0, 128);
        payload.depositAccountName = (data.depositAccountName || '').slice(0, 80);
      }
      await addDoc(collection(db, 'incomes'), payload);
      showToast(
        `Added ${data.incomeType}: ${formatCurrency(data.amount, data.currency)}${
          data.depositAccountName ? ` → ${data.depositAccountName}` : ''
        }`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'incomes');
    }
  }

  async function handleUpdateIncomeSource(
    id: string,
    updates: {
      name: string;
      incomeType: string;
      subCategory?: string;
      amount: number;
      currency: Currency;
      depositAccountType?: PaymentSource;
      depositAccountId?: string;
      depositAccountName?: string;
      expectedDay?: number;
      reminderEnabled?: boolean;
      lastReceivedMonth?: string;
    }
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      const payload: Record<string, unknown> = {
        name: updates.name.trim().slice(0, 80),
        incomeType: updates.incomeType.trim().slice(0, 40),
        subCategory: (updates.subCategory || '').trim().slice(0, 40),
        amount: Math.round(updates.amount * 100) / 100,
        currency: updates.currency,
        expectedDay: Math.round(Math.min(31, Math.max(1, Number(updates.expectedDay || 1)))),
        reminderEnabled: updates.reminderEnabled !== false,
      };
      if (updates.lastReceivedMonth !== undefined) {
        payload.lastReceivedMonth = updates.lastReceivedMonth;
      }
      if (updates.depositAccountType) {
        payload.depositAccountType = updates.depositAccountType;
        payload.depositAccountId = (updates.depositAccountId || '').slice(0, 128);
        payload.depositAccountName = (updates.depositAccountName || '').slice(0, 80);
      }
      await updateDoc(doc(db, 'incomes', id), payload);
      showToast(`Updated ${updates.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `incomes/${id}`);
    }
  }

  async function handleMarkIncomeReceived(inc: IncomeSourceRecord, received: boolean) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const ym = getCurrentYearMonth();
    try {
      await updateDoc(doc(db, 'incomes', inc.id), {
        lastReceivedMonth: received ? ym : '',
      });
      showToast(
        received
          ? `Marked ${inc.name} received for ${ym}`
          : `Reset monthly update for ${inc.name}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `incomes/${inc.id}`);
    }
  }

  async function handleDeleteIncomeSource(id: string) {
    if (!user) {
      await ensureSignedIn();
      return;
    }
    try {
      await deleteDoc(doc(db, 'incomes', id));
      showToast('Income source removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `incomes/${id}`);
    }
  }

  async function handleAddAsset(data: {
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
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await addDoc(collection(db, 'assets'), {
        ownerId: activeUser.uid,
        name: data.name.trim().slice(0, 80),
        assetType: data.assetType.trim().slice(0, 40),
        subCategory: (data.subCategory || '').trim().slice(0, 40),
        quantity: data.quantity.trim().slice(0, 40),
        weightGrams: data.weightGrams,
        karat: data.karat.trim().slice(0, 20),
        value: data.value,
        purchasePrice: data.purchasePrice,
        purchaseDate: data.purchaseDate,
        monthlyRevenue: data.monthlyRevenue,
        monthlyExpense: data.monthlyExpense,
        shareRatio: data.shareRatio,
        dividendDueDate: (data.dividendDueDate || '').trim(),
        dividendBooked: Boolean(data.dividendBooked),
        profitBooked: Boolean(data.profitBooked),
        currency: data.currency,
        note: data.note.trim().slice(0, 200),
        createdAt: serverTimestamp(),
      });
      showToast(`Added ${data.assetType}: ${data.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'assets');
    }
  }

  async function handleUpdateAsset(
    id: string,
    updates: Partial<Omit<AssetHoldingRecord, 'id' | 'ownerId' | 'createdAtMs'>>
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await updateDoc(doc(db, 'assets', id), updates);
      showToast('Investment updated');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `assets/${id}`);
    }
  }

  async function handleDeleteAsset(id: string) {
    if (!user) {
      await ensureSignedIn();
      return;
    }
    try {
      await deleteDoc(doc(db, 'assets', id));
      showToast('Investment removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `assets/${id}`);
    }
  }

  async function handleAddBank(data: {
    bankName: string;
    accountType: BankAccountType;
    openingBalance: number;
    currency: Currency;
  }): Promise<string | null> {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return null;
    try {
      const ref = await addDoc(collection(db, 'banks'), {
        ownerId: activeUser.uid,
        bankName: data.bankName.trim().slice(0, 80),
        accountType: data.accountType,
        openingBalance: Math.max(0, Math.round(data.openingBalance * 100) / 100),
        currency: data.currency,
        createdAt: serverTimestamp(),
      });
      showToast(`Added bank account: ${data.bankName}`);
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'banks');
    }
  }

  async function handleUpdateBank(
    id: string,
    updates: {
      bankName: string;
      accountType: BankAccountType;
      openingBalance: number;
      currency: Currency;
    }
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await updateDoc(doc(db, 'banks', id), {
        bankName: updates.bankName.trim().slice(0, 80),
        accountType: updates.accountType,
        openingBalance: Math.max(0, Math.round(updates.openingBalance * 100) / 100),
        currency: updates.currency,
      });
      showToast(`Updated bank account: ${updates.bankName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `banks/${id}`);
    }
  }

  async function handleDeleteBank(id: string) {
    if (!user) {
      await ensureSignedIn();
      return;
    }
    try {
      await deleteDoc(doc(db, 'banks', id));
      showToast('Bank account removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `banks/${id}`);
    }
  }

  async function handleToggleUserStatus(profile: UserProfileRecord) {
    if (!user || !isAdmin || profile.role === 'admin') return;
    const nextStatus = profile.status === 'active' ? 'suspended' : 'active';
    try {
      await updateDoc(doc(db, 'users', profile.uid), { status: nextStatus });
      showToast(`${profile.displayName} marked ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    }
  }

  async function handleAddCard(data: {
    name: string;
    creditLimit: number;
    openingBalance: number;
    dueDay: number;
    currency: Currency;
  }): Promise<string | null> {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return null;
    try {
      const ref = await addDoc(collection(db, 'cards'), {
        ownerId: activeUser.uid,
        ...data,
        dueDay: Math.round(Math.min(31, Math.max(1, data.dueDay))),
        createdAt: serverTimestamp(),
      });
      showToast(`Added card: ${data.name}`);
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cards');
    }
  }

  async function handleUpdateCard(
    id: string,
    updates: {
      name: string;
      creditLimit: number;
      openingBalance: number;
      dueDay: number;
      currency: Currency;
    }
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await updateDoc(doc(db, 'cards', id), {
        name: updates.name.trim().slice(0, 80),
        creditLimit: Math.round(updates.creditLimit * 100) / 100,
        openingBalance: Math.max(0, Math.round(updates.openingBalance * 100) / 100),
        dueDay: Math.round(Math.min(31, Math.max(1, updates.dueDay))),
        currency: updates.currency,
      });
      showToast(`Updated card: ${updates.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cards/${id}`);
    }
  }

  async function handleDeleteCard(id: string) {
    if (!user) {
      await ensureSignedIn();
      return;
    }
    try {
      await deleteDoc(doc(db, 'cards', id));
      showToast('Credit card removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cards/${id}`);
    }
  }

  async function handlePayCardBalance(
    cs: CardSummary,
    payment: { paymentSource: PaymentSource; accountId?: string; accountName?: string }
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const payAmount = Math.round(cs.totalUsed * 100) / 100;
    if (payAmount <= 0) {
      showToast(`${cs.card.name} has no balance due`);
      return;
    }
    const billCategory =
      expenseCategories.find((c) => c.toLowerCase().includes('bill')) ||
      expenseCategories[0] ||
      'Other';
    await handleAddExpense({
      merchant: `Card Payment — ${cs.card.name}`,
      amount: payAmount,
      currency: cs.card.currency,
      category: billCategory,
      paymentSource: payment.paymentSource,
      paymentAccountId: payment.accountId,
      paymentAccountName: payment.accountName,
      date: getTodayIso(),
      note: `Credit card statement paid for ${cs.card.name}`,
      source: 'bill',
    });
    if (cs.card.openingBalance > 0) {
      try {
        await updateDoc(doc(db, 'cards', cs.card.id), { openingBalance: 0 });
      } catch (err) {
        console.warn('Could not clear card opening balance:', err);
      }
    }
    showToast(
      `Paid ${formatCurrency(payAmount, cs.card.currency)} toward ${cs.card.name}${
        payment.accountName ? ` from ${payment.accountName}` : ''
      }`
    );
  }

  async function handleAddBill(data: {
    name: string;
    billType: string;
    amount: number;
    currency: Currency;
    frequency: BillFrequency;
    nextDueDate: string;
    paymentSource: PaymentSource;
    paymentAccountId?: string;
    paymentAccountName?: string;
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await addDoc(collection(db, 'bills'), {
        ownerId: activeUser.uid,
        name: data.name.trim().slice(0, 80),
        billType: data.billType.trim().slice(0, 40),
        amount: Math.round(data.amount * 100) / 100,
        currency: data.currency,
        frequency: data.frequency,
        nextDueDate: data.nextDueDate,
        paymentSource: data.paymentSource,
        paymentAccountId: (data.paymentAccountId || '').slice(0, 128),
        paymentAccountName: (data.paymentAccountName || '').slice(0, 80),
        active: true,
        createdAt: serverTimestamp(),
      });
      showToast(`Scheduled bill: ${data.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'bills');
    }
  }

  async function handleUpdateBill(
    id: string,
    updates: {
      name: string;
      billType: string;
      amount: number;
      currency: Currency;
      frequency: BillFrequency;
      nextDueDate: string;
      paymentSource: PaymentSource;
      paymentAccountId?: string;
      paymentAccountName?: string;
    }
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await updateDoc(doc(db, 'bills', id), {
        name: updates.name.trim().slice(0, 80),
        billType: updates.billType.trim().slice(0, 40),
        amount: Math.round(updates.amount * 100) / 100,
        currency: updates.currency,
        frequency: updates.frequency,
        nextDueDate: updates.nextDueDate,
        paymentSource: updates.paymentSource,
        paymentAccountId: (updates.paymentAccountId || '').slice(0, 128),
        paymentAccountName: (updates.paymentAccountName || '').slice(0, 80),
      });
      showToast(`Updated bill: ${updates.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bills/${id}`);
    }
  }

  async function handleRecordBillPaid(bill: RecurringBillRecord) {
    const subCategory =
      expenseCategories.find((c) => c.toLowerCase().includes('sub')) ||
      expenseCategories[0] ||
      'Subscriptions';
    await handleAddExpense({
      merchant: bill.name,
      amount: bill.amount,
      currency: bill.currency,
      category: subCategory,
      paymentSource: bill.paymentSource,
      paymentAccountId: bill.paymentAccountId,
      paymentAccountName: bill.paymentAccountName,
      date: getTodayIso(),
      note: `${bill.billType} (${bill.frequency}) bill paid`,
      source: 'bill',
    });
  }

  async function handleDeleteBill(id: string) {
    if (!user) {
      await ensureSignedIn();
      return;
    }
    try {
      await deleteDoc(doc(db, 'bills', id));
      showToast('Bill removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `bills/${id}`);
    }
  }

  async function handleAddDebt(data: {
    kind: 'receivable' | 'payable';
    personName: string;
    amount: number;
    currency: Currency;
    dueDate: string;
    note: string;
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await addDoc(collection(db, 'debts'), {
        ownerId: activeUser.uid,
        ...data,
        status: 'open',
        createdAt: serverTimestamp(),
      });
      showToast(`Added ${data.kind}: ${data.personName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'debts');
    }
  }

  async function handleToggleDebtStatus(
    debt: DebtLedgerRecord,
    settlement?: {
      paymentSource: PaymentSource;
      accountId?: string;
      accountName?: string;
    }
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const nextStatus = debt.status === 'open' ? 'settled' : 'open';
    try {
      if (nextStatus === 'settled') {
        const updatePayload: Record<string, unknown> = { status: 'settled' };
        if (settlement?.paymentSource) {
          updatePayload.settledPaymentSource = settlement.paymentSource;
          updatePayload.settledAccountId = (settlement.accountId || '').slice(0, 128);
          updatePayload.settledAccountName = (settlement.accountName || '').slice(0, 80);
        }
        await updateDoc(doc(db, 'debts', debt.id), updatePayload);
        showToast(
          `Marked ${debt.personName} ${debt.kind === 'payable' ? 'paid' : 'received'}${
            settlement?.accountName
              ? ` (${settlement.accountName})`
              : settlement?.paymentSource
              ? ` (${settlement.paymentSource})`
              : ''
          }`
        );
      } else {
        await updateDoc(doc(db, 'debts', debt.id), {
          status: 'open',
          settledPaymentSource: deleteField(),
          settledAccountId: deleteField(),
          settledAccountName: deleteField(),
        });
        showToast(`Reopened ${debt.personName}`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `debts/${debt.id}`);
    }
  }

  async function handleDeleteDebt(id: string) {
    if (!user) {
      await ensureSignedIn();
      return;
    }
    try {
      await deleteDoc(doc(db, 'debts', id));
      showToast('Ledger entry removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `debts/${id}`);
    }
  }

  async function handleAddCustomTracker(data: {
    title: string;
    currentAmount: number;
    targetAmount: number;
    currency?: Currency;
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const goalCur = normalizeCurrencyCode(data.currency, currency);
    try {
      await addDoc(collection(db, 'trackers'), {
        ownerId: activeUser.uid,
        title: data.title.trim().slice(0, 60),
        currentAmount: Math.max(0, Math.round(data.currentAmount * 100) / 100),
        targetAmount: Math.max(1, Math.round(data.targetAmount * 100) / 100),
        currency: goalCur,
        createdAt: serverTimestamp(),
      });
      showToast(`Added ${goalCur} goal: ${data.title}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'trackers');
    }
  }

  async function handleUpdateCustomTracker(
    id: string,
    updates: { title: string; currentAmount: number; targetAmount: number; currency: Currency }
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await updateDoc(doc(db, 'trackers', id), {
        title: updates.title.trim().slice(0, 60),
        currentAmount: Math.max(0, Math.round(updates.currentAmount * 100) / 100),
        targetAmount: Math.max(1, Math.round(updates.targetAmount * 100) / 100),
        currency: normalizeCurrencyCode(updates.currency, currency),
      });
      showToast(
        updates.currentAmount >= updates.targetAmount
          ? `Goal achieved: ${updates.title}`
          : `Updated goal: ${updates.title}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trackers/${id}`);
    }
  }

  async function handleDeleteTracker(id: string) {
    if (!user) {
      await ensureSignedIn();
      return;
    }
    try {
      await deleteDoc(doc(db, 'trackers', id));
      showToast('Custom tracker removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `trackers/${id}`);
    }
  }

  const [isClearingSample, setIsClearingSample] = useState(false);

  const sampleSeedSets = useMemo(
    () => ({
      cards: new Set([
        'Emirates NBD Titanium',
        'FAB Cashback Visa',
        'HDFC Regalia Gold',
        'ICICI Amazon Pay',
      ]),
      banks: new Set([
        'Emirates NBD Salary',
        'ADCB Everyday Savings',
        'HDFC Imperia Salary',
        'ICICI NRE / Savings',
      ]),
      bills: new Set([
        'du Home Fiber & Mobile',
        'Auto Loan EMI',
        'Netflix + Spotify',
        'JioFiber & Postpaid',
        'Car Loan EMI',
        'Netflix + YouTube Premium',
      ]),
      debts: new Set([
        'Tariq (Shared Trip)',
        'Building Maintenance Deposit',
        'Rohan (Consulting Split)',
        'Interior Contractor',
      ]),
      incomes: new Set([
        'Primary Salary (UAE)',
        'Marina Studio Rental',
        'ETF Dividends',
        'India Consulting Retainer',
        '2BHK Rental (Kochi)',
      ]),
      assets: new Set([
        '24K Gold Bullion',
        'Fine Silver Coins',
        'Boutique Highway Hotel (40% Share)',
        '22K Gold Sovereign Coins',
      ]),
    }),
    []
  );

  const hasSampleData = useMemo(
    () =>
      activeTransactions.some((t) => t.source === 'sample') ||
      activeCards.some((c) => sampleSeedSets.cards.has(c.name)) ||
      activeBanks.some((b) => sampleSeedSets.banks.has(b.bankName)) ||
      activeBills.some((b) => sampleSeedSets.bills.has(b.name)) ||
      activeDebts.some((d) => sampleSeedSets.debts.has(d.personName)) ||
      activeIncomes.some((i) => sampleSeedSets.incomes.has(i.name)) ||
      activeAssets.some((a) => sampleSeedSets.assets.has(a.name)),
    [
      activeTransactions,
      activeCards,
      activeBanks,
      activeBills,
      activeDebts,
      activeIncomes,
      activeAssets,
      sampleSeedSets,
    ]
  );

  async function commitBatchDeletes(refs: ReturnType<typeof doc>[]) {
    for (let i = 0; i < refs.length; i += 350) {
      const chunk = refs.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const r of chunk) {
        batch.delete(r);
      }
      await batch.commit();
    }
  }

  async function handleClearSampleData() {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      setIsClearingSample(true);
      const refs: ReturnType<typeof doc>[] = [];
      for (const t of activeTransactions) {
        if (t.source === 'sample') refs.push(doc(db, 'transactions', t.id));
      }
      for (const c of activeCards) {
        if (sampleSeedSets.cards.has(c.name)) refs.push(doc(db, 'cards', c.id));
      }
      for (const b of activeBanks) {
        if (sampleSeedSets.banks.has(b.bankName)) refs.push(doc(db, 'banks', b.id));
      }
      for (const b of activeBills) {
        if (sampleSeedSets.bills.has(b.name)) refs.push(doc(db, 'bills', b.id));
      }
      for (const d of activeDebts) {
        if (sampleSeedSets.debts.has(d.personName)) refs.push(doc(db, 'debts', d.id));
      }
      for (const i of activeIncomes) {
        if (sampleSeedSets.incomes.has(i.name)) refs.push(doc(db, 'incomes', i.id));
      }
      for (const a of activeAssets) {
        if (sampleSeedSets.assets.has(a.name)) refs.push(doc(db, 'assets', a.id));
      }
      if (refs.length > 0) {
        await commitBatchDeletes(refs);
        showToast(`Removed ${refs.length} sample records from your workspace`);
      } else {
        showToast('No sample records found');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'transactions');
    } finally {
      setIsClearingSample(false);
    }
  }

  async function handleResetWorkspaceData() {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      setIsClearingSample(true);
      const refs: ReturnType<typeof doc>[] = [
        ...activeTransactions.map((t) => doc(db, 'transactions', t.id)),
        ...activeIncomes.map((i) => doc(db, 'incomes', i.id)),
        ...activeAssets.map((a) => doc(db, 'assets', a.id)),
        ...activeCards.map((c) => doc(db, 'cards', c.id)),
        ...activeBanks.map((b) => doc(db, 'banks', b.id)),
        ...activeBills.map((b) => doc(db, 'bills', b.id)),
        ...activeDebts.map((d) => doc(db, 'debts', d.id)),
        ...activeTrackers.map((t) => doc(db, 'trackers', t.id)),
        ...cloudMessages.map((m) => doc(db, 'messages', m.id)),
      ];
      if (refs.length > 0) {
        await commitBatchDeletes(refs);
      }
      showToast('All workspace records cleared. Your account is now clean.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'transactions');
    } finally {
      setIsClearingSample(false);
    }
  }

  async function handleUpdateSavingsTarget(target: number) {
    const next = { ...effectiveSettings, savingsTarget: target };
    setSettings(next);
    if (auth.currentUser) {
      await persistSettings(auth.currentUser, next);
    }
  }

  async function handleImportCsvText(csvText: string) {
    const rows = parseExpenseCsv(csvText);
    if (rows.length === 0) {
      throw new Error('No valid rows found. Expected columns: date, merchant, category, amount');
    }
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      const batch = writeBatch(db);
      for (const row of rows) {
        batch.set(doc(collection(db, 'transactions')), {
          ownerId: activeUser.uid,
          merchant: row.merchant,
          amount: row.amount,
          currency,
          category: row.category,
          paymentSource: row.paymentSource,
          paymentAccountId: '',
          paymentAccountName: '',
          date: row.date,
          note: row.note,
          source: 'csv',
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast(`Imported ${rows.length} ${currency} expenses`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'transactions');
    }
  }

  async function handleSendNoraMessage(text: string) {
    try {
      setIsSendingNora(true);
      const snapshot = {
        currency,
        enabledCurrencies,
        today: getTodayIso(),
        monthlyIncome: summary.monthlyIncome,
        totalSpent: summary.totalSpent,
        safeToSpend: summary.safeToSpend,
        savingsTarget: summary.savingsTarget,
        totalBankBalances: summary.totalBankBalances,
        totalCardBalances: summary.totalCardBalances,
        totalNetWorth: summary.totalNetWorth,
        totalAssetsValue: summary.totalAssetsValue,
        goldAndSilverValue: summary.goldAndSilverValue,
        totalGoldGrams: summary.totalGoldGrams,
        totalReceivablesOpen: summary.totalReceivablesOpen,
        totalPayablesOpen: summary.totalPayablesOpen,
        totalMonthlyBills: summary.totalMonthlyBills,
        controlAlerts: summary.controlAlerts,
        multiCurrency: summary.multiCurrency,
        categories: summary.categories,
        paymentSources: summary.paymentSources,
        trackers: activeTrackers
          .filter((t) => t.currency === currency)
          .map((t) => ({
            title: t.title,
            currentAmount: t.currentAmount,
            targetAmount: t.targetAmount,
          })),
        cardSummaries: summary.cardSummaries.map((cs) => ({
          id: cs.card.id,
          name: cs.card.name,
          creditLimit: cs.card.creditLimit,
          monthlySpend: cs.monthlySpend,
          totalUsed: cs.totalUsed,
          availableCredit: cs.availableCredit,
          dueDay: cs.card.dueDay,
        })),
        bankSummaries: summary.bankSummaries.map((bs) => ({
          id: bs.bank.id,
          bankName: bs.bank.bankName,
          accountType: bs.bank.accountType,
          openingBalance: bs.bank.openingBalance,
          monthlySpend: bs.monthlySpend,
          currentBalance: bs.currentBalance,
        })),
        debts: activeDebts
          .filter((d) => d.currency === currency)
          .map((d) => ({
            kind: d.kind,
            personName: d.personName,
            amount: d.amount,
            dueDate: d.dueDate,
            status: d.status,
            deadlineLabel: getDeadlineInfo(d.dueDate).label,
          })),
        bills: activeBills
          .filter((b) => b.currency === currency)
          .map((b) => ({ name: b.name, amount: b.amount, frequency: b.frequency, nextDueDate: b.nextDueDate })),
        assets: activeAssets.map((a) => ({
          name: a.name,
          assetType: a.assetType,
          currency: a.currency,
          weightGrams: a.weightGrams || 0,
          karat: a.karat || '',
          value: a.value,
          monthlyRevenue: a.monthlyRevenue || 0,
          monthlyExpense: a.monthlyExpense || 0,
          shareRatio: a.shareRatio ?? 100,
        })),
      };

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      }

      const resp = await fetch('/api/assistant', {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: text, snapshot }),
      });

      const payload = await resp.json();
      if (!resp.ok) throw new Error(payload.error || 'Nora could not answer right now.');

      const replyText = String(payload.reply || '');
      const action = payload.action;

      if (action && action.type === 'add_transaction') {
        const activeUser = await ensureSignedIn();
        if (!activeUser) {
          setPreviewMessages((prev) => [
            ...prev,
            {
              id: `local-u-${Date.now()}`,
              ownerId: 'preview',
              role: 'user',
              content: text,
              currency,
              createdAtMs: Date.now(),
            },
            {
              id: `local-a-${Date.now() + 1}`,
              ownerId: 'preview',
              role: 'assistant',
              content: `Sign in with Google to save "${action.merchant || action.category}" (${formatCurrency(
                Number(action.amount),
                currency
              )}) to your personal ledger.`,
              currency,
              createdAtMs: Date.now() + 1,
            },
          ]);
          return;
        }

        const txId = await handleAddExpense({
          merchant: String(action.merchant || ''),
          amount: Number(action.amount),
          currency,
          category: String(action.category || 'Other'),
          paymentSource: (action.paymentSource as PaymentSource) || 'Bank',
          paymentAccountId: String(action.paymentAccountId || ''),
          paymentAccountName: String(action.paymentAccountName || ''),
          date: String(action.date || getTodayIso()),
          note: String(action.note || text),
          source: 'nora',
        });

        const actionSummary = `Logged ${formatCurrency(Number(action.amount), currency)} · ${
          action.merchant || action.category
        } (${action.paymentAccountName || action.paymentSource || 'Bank'})`;

        try {
          await addDoc(collection(db, 'messages'), {
            ownerId: activeUser.uid,
            role: 'user',
            content: text.slice(0, 2000),
            currency,
            createdAt: serverTimestamp(),
          });
          await addDoc(collection(db, 'messages'), {
            ownerId: activeUser.uid,
            role: 'assistant',
            content: replyText.slice(0, 2000),
            currency,
            actionTransactionId: txId || '',
            actionSummary: actionSummary.slice(0, 200),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'messages');
        }
        return;
      }

      if (auth.currentUser) {
        try {
          await addDoc(collection(db, 'messages'), {
            ownerId: auth.currentUser.uid,
            role: 'user',
            content: text.slice(0, 2000),
            currency,
            createdAt: serverTimestamp(),
          });
          await addDoc(collection(db, 'messages'), {
            ownerId: auth.currentUser.uid,
            role: 'assistant',
            content: replyText.slice(0, 2000),
            currency,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'messages');
        }
      } else {
        setPreviewMessages((prev) => [
          ...prev,
          {
            id: `preview-u-${Date.now()}`,
            ownerId: 'preview',
            role: 'user',
            content: text,
            currency,
            createdAtMs: Date.now(),
          },
          {
            id: `preview-a-${Date.now() + 1}`,
            ownerId: 'preview',
            role: 'assistant',
            content: replyText,
            currency,
            createdAtMs: Date.now() + 1,
          },
        ]);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to reach Nora right now.');
    } finally {
      setIsSendingNora(false);
    }
  }

  async function handleAskNoraSavingsPlan() {
    if (!settings.visibleFeatures.noraAssistant) {
      await handleToggleFeature('noraAssistant');
    }
    setIsNoraDrawerOpen(true);
    await handleSendNoraMessage(
      `Build a quick savings plan so I can hit my ${formatCurrency(
        settings.savingsTarget,
        currency
      )} monthly savings target.`
    );
  }

  const firstName = user?.displayName?.split(' ')[0] || 'Welcome';

  const coreNavItems: { id: NavView; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'expenses', label: 'Cashflow', icon: Receipt },
    { id: 'modes', label: 'Cards & Accounts', icon: CreditCard },
    { id: 'payables', label: 'Deadlines', icon: Scale },
    { id: 'investments', label: 'Investments', icon: Coins },
    { id: 'bills', label: 'Bills & Subs', icon: CalendarClock },
    { id: 'goals', label: 'Goals', icon: Target },
    { id: 'statements', label: 'Statements', icon: FileSpreadsheet },
  ];

  function openNoraAssistant() {
    if (!settings.visibleFeatures.noraAssistant) {
      void handleToggleFeature('noraAssistant');
    }
    setIsNoraDrawerOpen(true);
  }

  async function handleSignOut() {
    await signOutUser();
    setActiveView('dashboard');
    setViewRoleMode('user');
    showToast('Signed out');
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F8FA] px-4 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm">
          <span className="font-display text-sm font-extrabold tracking-tight">CP</span>
        </div>
        <p className="mt-3 text-xs font-semibold text-slate-600">Loading Clear Pocket...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingAuthPage
        defaultCurrency={currency}
        authNotice={authNotice}
        onAuthSuccess={(meta) => {
          void handleAuthSuccess(meta);
        }}
        onExternalBrowserNotice={(notice) => setAuthNotice(notice)}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-slate-900">
      {/* ==================== COLLAPSIBLE LEFT NAVIGATION RAIL (DESKTOP) ==================== */}
      <aside
        className={`hidden shrink-0 flex-col justify-between border-r border-slate-200/90 bg-white py-4 transition-all duration-200 lg:flex ${
          isRailCollapsed ? 'w-[72px] px-2.5' : 'w-[244px] px-3.5'
        }`}
      >
        <div>
          {/* Brand + Collapse Toggle */}
          <div
            className={`mb-5 flex items-center ${
              isRailCollapsed ? 'flex-col gap-2.5' : 'justify-between px-1.5'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-white shadow-2xs">
                <span className="font-display text-xs font-extrabold tracking-tight">CP</span>
              </div>
              {!isRailCollapsed && (
                <span className="font-display text-sm font-extrabold tracking-tight text-slate-950">
                  Clear Pocket
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsRailCollapsed((v) => !v)}
              title={isRailCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isRailCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              {isRailCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Core Group */}
          {!isRailCollapsed && (
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
          )}
          <nav className="space-y-0.5" aria-label="Primary navigation">
            {coreNavItems.map((item) => {
              const Icon = item.icon;
              const active =
                activeView === item.id ||
                (item.id === 'expenses' && activeView === 'income');
              return (
                <button
                  key={item.id}
                  type="button"
                  title={isRailCollapsed ? item.label : undefined}
                  onClick={() => setActiveView(item.id)}
                  className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold transition ${
                    isRailCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
                  } ${
                    active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-950'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isRailCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Intelligence & Tools Group */}
          {!isRailCollapsed && (
            <p className="mb-1.5 mt-5 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              AI &amp; Tools
            </p>
          )}
          <div className={`space-y-0.5 ${isRailCollapsed ? 'mt-4 border-t border-slate-100 pt-3' : ''}`}>
            <button
              type="button"
              title={isRailCollapsed ? 'Nora AI' : undefined}
              onClick={() => {
                if (!settings.visibleFeatures.noraAssistant) {
                  void handleToggleFeature('noraAssistant');
                }
                setActiveView('nora');
              }}
              className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold transition ${
                isRailCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
              } ${
                activeView === 'nora'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-950'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Bot className="h-4 w-4 shrink-0 text-indigo-600" />
                {!isRailCollapsed && <span>Nora AI</span>}
              </span>
              {!isRailCollapsed && (
                <span className="rounded-md bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  AI
                </span>
              )}
            </button>

            <button
              type="button"
              title={isRailCollapsed ? 'Import & Simulator' : undefined}
              onClick={() => setIsToolsDrawerOpen(true)}
              className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-950 ${
                isRailCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
              }`}
            >
              <Upload className="h-4 w-4 shrink-0" />
              {!isRailCollapsed && <span>Import &amp; Simulator</span>}
            </button>

            <button
              type="button"
              title={isRailCollapsed ? 'Customize Features' : undefined}
              onClick={() => setIsCustomizeOpen(true)}
              className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-950 ${
                isRailCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              {!isRailCollapsed && <span>Customize</span>}
            </button>

            <button
              type="button"
              title={isRailCollapsed ? 'Free Plan & Account' : undefined}
              onClick={() => setActiveView('subscription')}
              className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold transition ${
                isRailCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
              } ${
                activeView === 'subscription'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-950'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Crown className="h-4 w-4 shrink-0 text-emerald-600" />
                {!isRailCollapsed && <span>Plan &amp; Account</span>}
              </span>
              {!isRailCollapsed && (
                <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                  Free
                </span>
              )}
            </button>

            {isAdmin && (
              <button
                type="button"
                title={isRailCollapsed ? 'Admin & Roles' : undefined}
                onClick={() => setActiveView('admin')}
                className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold transition ${
                  isRailCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                } ${
                  activeView === 'admin'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-950'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
                  {!isRailCollapsed && <span>Admin &amp; Roles</span>}
                </span>
                {!isRailCollapsed && (
                  <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    Admin
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Bottom Utility Actions */}
        <div className="space-y-1 border-t border-slate-100 pt-3">
          <button
            type="button"
            title={isRailCollapsed ? 'Sign Out' : undefined}
            onClick={() => void handleSignOut()}
            className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 ${
              isRailCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!isRailCollapsed && <span>Sign Out</span>}
          </button>
          {!isRailCollapsed && (
            <p className="px-2.5 pt-1 text-[10px] font-medium text-slate-400">
              Clear Pocket · v2.3
            </p>
          )}
        </div>
      </aside>

      {/* ==================== MAIN WORKSPACE COLUMN ==================== */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-10">
        {/* TOP UTILITY BAR */}
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            {/* Left: Greeting + Account Badge (Admin switcher ONLY for verified admin) */}
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-white lg:hidden">
                <span className="font-display text-xs font-extrabold">CP</span>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display truncate text-base font-extrabold tracking-tight text-slate-950 sm:text-lg">
                    Hi, {currentProfile?.displayName?.split(' ')[0] || firstName}
                  </h1>
                  {isAdmin ? (
                    <div
                      className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                      role="group"
                      aria-label="Switch between User View and Admin View"
                    >
                      <button
                        type="button"
                        onClick={() => handleChangeViewRoleMode('user')}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                          viewRoleMode === 'user'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <UserCheck className="h-3 w-3" />
                        User
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeViewRoleMode('admin')}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                          viewRoleMode === 'admin'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        Admin
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                      <UserCheck className="h-2.5 w-2.5" />
                      User Account
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Currency Switcher, Search, Privacy Mask, + Quick Add Exp, Avatar & Sign Out */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Currency Switcher */}
              <div
                className="no-scrollbar inline-flex max-w-[220px] items-center gap-0.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-0.5 sm:max-w-none"
                role="group"
                aria-label="Currency selector"
              >
                {enabledCurrencies.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleCurrencyModeSwitch(code)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      currencyMode === code
                        ? 'bg-white text-slate-950 shadow-2xs ring-1 ring-slate-200/80'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {code === 'INR' ? 'INR ₹' : code}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleCurrencyModeSwitch('ALL')}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    currencyMode === 'ALL'
                      ? 'bg-white text-slate-950 shadow-2xs ring-1 ring-slate-200/80'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setIsCurrencyModalOpen(true)}
                  title="Add or Remove Currencies"
                  aria-label="Add or Remove Currencies"
                  className="inline-flex shrink-0 items-center justify-center rounded-lg px-1.5 py-1 text-indigo-600 transition hover:bg-indigo-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Search */}
              <div className="relative hidden md:block">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ledger..."
                  className="w-40 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-8 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white lg:w-48"
                />
                <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>

              {/* Privacy Mask Toggle */}
              <button
                type="button"
                onClick={() => setPrivacyMasked((m) => !m)}
                aria-pressed={privacyMasked}
                title={privacyMasked ? 'Show financial amounts' : 'Mask financial amounts'}
                aria-label={privacyMasked ? 'Show financial amounts' : 'Mask financial amounts'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                  privacyMasked
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {privacyMasked ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>

              {/* + Quick Add Exp Primary CTA */}
              <button
                type="button"
                id="header-quick-add-btn"
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Quick Add Exp</span>
              </button>

              {/* User Avatar */}
              <button
                type="button"
                onClick={() => setActiveView('subscription')}
                title={`Signed in as ${currentProfile?.displayName || user.displayName || user.email} · Account & Plan`}
                className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account avatar'}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  (currentProfile?.displayName || user.displayName || user.email || 'U')
                    .charAt(0)
                    .toUpperCase()
                )}
              </button>

              {/* Always-Visible Sign Out Button */}
              <button
                type="button"
                id="header-signout-btn"
                onClick={() => void handleSignOut()}
                title="Sign Out"
                aria-label="Sign Out"
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Auth Notice if any */}
        {authNotice && (
          <div className="mx-auto mt-3 w-full max-w-7xl px-4 sm:px-6">
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
            >
              <span>{authNotice.message}</span>
              {authNotice.externalUrl && (
                <a
                  href={authNotice.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white"
                >
                  Open in Browser to Sign In
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Previously Loaded Sample Data Cleanup Banner */}
        {user && hasSampleData && (
          <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
              <div>
                <p className="font-bold text-amber-950">
                  Previously loaded sample data detected in your account
                </p>
                <p className="text-[11px] text-amber-800">
                  Click Remove Sample Data to delete all sample banks, cards, transactions, bills, debts, incomes &amp; assets in one click.
                </p>
              </div>
              <button
                type="button"
                disabled={isClearingSample}
                onClick={() => void handleClearSampleData()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-amber-700 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isClearingSample ? 'Removing...' : 'Remove Sample Data'}
              </button>
            </div>
          </div>
        )}

        {/* First-Time Empty Workspace Quick-Start Banner (clean, no sample data) */}
        {user && activeTransactions.length === 0 && activeIncomes.length === 0 && (
          <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6">
            <div className="cp-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
              <div>
                <p className="font-display text-sm font-bold text-slate-900">
                  Your private workspace is ready
                </p>
                <p className="text-xs text-slate-500">
                  Start clean by adding your bank accounts, credit cards, monthly income, or first expense.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Quick Add Exp
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('expenses')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Income
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('modes')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Add Bank / Card
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MAIN VIEWPORT */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 sm:px-6">
          {activeView === 'nora' ? (
            <AssistantPanel
              currency={currency}
              messages={activeMessages}
              isSending={isSendingNora}
              onSendMessage={handleSendNoraMessage}
              onUndoTransaction={handleDeleteTransaction}
              existingTransactionIds={existingTransactionIds}
              fullHeight
            />
          ) : (
            <Dashboard
              activeView={activeView}
              showAllCurrencies={showAllCurrencies}
              enabledCurrencies={enabledCurrencies}
              privacyMasked={privacyMasked}
              onOpenAddCurrency={() => setIsCurrencyModalOpen(true)}
              onRemoveCurrency={handleRemoveCurrency}
              onOpenToolsDrawer={() => setIsToolsDrawerOpen(true)}
              searchQuery={searchQuery}
              settings={effectiveSettings}
              summary={summary}
              transactions={activeTransactions}
              incomes={activeIncomes}
              assets={activeAssets}
              bills={activeBills}
              debts={activeDebts}
              trackers={activeTrackers}
              allBankSummaries={allBankSummaries}
              allCardSummaries={allCardSummaries}
              messages={activeMessages}
              isSendingNora={isSendingNora}
              existingTransactionIds={existingTransactionIds}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              assetCategories={assetCategories}
              bankAccountTypes={bankAccountTypes}
              billTypes={billTypes}
              selectedCategory={selectedCategory}
              selectedPaymentSource={selectedPaymentSource}
              currentProfile={currentProfile}
              currentUserEmail={user?.email || null}
              isAdmin={isAdmin}
              viewRoleMode={viewRoleMode}
              onChangeViewRoleMode={handleChangeViewRoleMode}
              allUsers={allUsers}
              onOpenAuth={openAuthModal}
              onSignOut={handleSignOut}
              onUpdateProfileDetails={handleUpdateProfileDetails}
              onSendPasswordReset={resetPasswordByEmail}
              onToggleUserStatus={handleToggleUserStatus}
              onSelectCategory={setSelectedCategory}
              onSelectPaymentSource={setSelectedPaymentSource}
              onNavigateView={setActiveView}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onDeleteTransaction={handleDeleteTransaction}
              onUpdateBudgets={handleUpdateBudgets}
              onAddExpenseCategory={(name) => handleAddCustomCategory('expense', name)}
              onRenameCategory={handleRenameCategory}
              onDeleteCategory={handleDeleteCategory}
              onAddIncomeCategory={(name) => handleAddCustomCategory('income', name)}
              onAddIncomeSubCategory={handleAddIncomeSubCategory}
              onAddIncomeSource={handleAddIncomeSource}
              onUpdateIncomeSource={handleUpdateIncomeSource}
              onMarkIncomeReceived={handleMarkIncomeReceived}
              onDeleteIncomeSource={handleDeleteIncomeSource}
              onAddAssetCategory={(name) => handleAddCustomCategory('asset', name)}
              onAddAssetSubCategory={handleAddAssetSubCategory}
              onAddAsset={handleAddAsset}
              onUpdateAsset={handleUpdateAsset}
              onDeleteAsset={handleDeleteAsset}
              onAddBankAccountType={handleAddBankAccountType}
              onAddBank={handleAddBank}
              onUpdateBank={handleUpdateBank}
              onDeleteBank={handleDeleteBank}
              onAddCard={handleAddCard}
              onUpdateCard={handleUpdateCard}
              onDeleteCard={handleDeleteCard}
              onPayCardBalance={handlePayCardBalance}
              onAddBillType={handleAddBillType}
              onAddBill={handleAddBill}
              onUpdateBill={handleUpdateBill}
              onRecordBillPaid={handleRecordBillPaid}
              onDeleteBill={handleDeleteBill}
              onAddDebt={handleAddDebt}
              onToggleDebtStatus={handleToggleDebtStatus}
              onDeleteDebt={handleDeleteDebt}
              onAddTracker={handleAddCustomTracker}
              onUpdateTracker={handleUpdateCustomTracker}
              onDeleteTracker={handleDeleteTracker}
              onToggleFeature={handleToggleFeature}
              onOpenCustomize={() => setIsCustomizeOpen(true)}
              onUpdateSavingsTarget={handleUpdateSavingsTarget}
              onImportCsvText={handleImportCsvText}
              onSendNoraMessage={async (prompt) => {
                setIsNoraDrawerOpen(true);
                await handleSendNoraMessage(prompt);
              }}
              onAskNoraSavingsPlan={handleAskNoraSavingsPlan}
              hasSampleData={hasSampleData}
              onClearSampleData={handleClearSampleData}
              onResetWorkspaceData={handleResetWorkspaceData}
            />
          )}
        </main>
      </div>

      {/* ==================== FLOATING NORA AI LAUNCHER ==================== */}
      {!isNoraDrawerOpen && activeView !== 'nora' && (
        <button
          type="button"
          onClick={openNoraAssistant}
          aria-label="Open Nora AI Assistant"
          className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-indigo-600 py-2.5 pl-3 pr-4 text-white shadow-lg ring-2 ring-white transition hover:bg-indigo-700 lg:bottom-16 lg:right-6"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/15">
            <Bot className="h-4 w-4" />
            <Sparkles className="absolute -right-0.5 -top-0.5 h-3 w-3 text-amber-300" />
          </span>
          <span className="text-xs font-bold">Nora AI</span>
        </button>
      )}

      {/* Nora Slide-Over Drawer */}
      {isNoraDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-xs"
          onClick={() => setIsNoraDrawerOpen(false)}
        >
          <div className="h-full w-full max-w-md p-3 sm:p-4" onClick={(e) => e.stopPropagation()}>
            <AssistantPanel
              currency={currency}
              messages={activeMessages}
              isSending={isSendingNora}
              onSendMessage={handleSendNoraMessage}
              onUndoTransaction={handleDeleteTransaction}
              existingTransactionIds={existingTransactionIds}
              onClose={() => setIsNoraDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Mobile Sticky Action Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[10px] font-semibold ${
              activeView === 'dashboard' || activeView === 'expenses' || activeView === 'income'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-500'
            }`}
          >
            <LayoutDashboard className="mb-0.5 h-4 w-4" />
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveView('modes')}
            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[10px] font-semibold ${
              activeView === 'modes' || activeView === 'bills' || activeView === 'investments'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-500'
            }`}
          >
            <CreditCard className="mb-0.5 h-4 w-4" />
            Accounts
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex min-h-[44px] flex-col items-center justify-center rounded-xl bg-indigo-600 text-[10px] font-bold text-white shadow-2xs"
          >
            <Plus className="mb-0.5 h-4 w-4" />
            Add Exp
          </button>
          <button
            type="button"
            onClick={() => setActiveView('goals')}
            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[10px] font-semibold ${
              activeView === 'goals' || activeView === 'payables'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-500'
            }`}
          >
            <Target className="mb-0.5 h-4 w-4" />
            Goals
          </button>
          <button
            type="button"
            onClick={() => setActiveView('nora')}
            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[10px] font-semibold ${
              activeView === 'nora' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500'
            }`}
          >
            <Bot className="mb-0.5 h-4 w-4" />
            Nora AI
          </button>
        </div>
      </nav>

      {/* Modals & Drawers */}
      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        defaultCurrency={currency}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(meta) => {
          void handleAuthSuccess(meta);
        }}
        onExternalBrowserNotice={(notice) => setAuthNotice(notice)}
      />

      <AddCurrencyModal
        isOpen={isCurrencyModalOpen}
        enabledCurrencies={enabledCurrencies}
        onClose={() => setIsCurrencyModalOpen(false)}
        onAddCurrency={handleAddCurrency}
        onRemoveCurrency={handleRemoveCurrency}
      />

      <ToolsDrawer
        isOpen={isToolsDrawerOpen}
        settings={effectiveSettings}
        trackers={activeTrackers}
        privacyMasked={privacyMasked}
        onClose={() => setIsToolsDrawerOpen(false)}
        onUpdateSavingsTarget={handleUpdateSavingsTarget}
        onAskNoraSavingsPlan={handleAskNoraSavingsPlan}
        onImportCsvText={handleImportCsvText}
        onDeleteTracker={handleDeleteTracker}
        onOpenCustomize={() => setIsCustomizeOpen(true)}
      />

      <ExpenseModal
        currency={currency}
        enabledCurrencies={enabledCurrencies}
        categories={expenseCategories}
        cardSummaries={allCardSummaries}
        bankSummaries={allBankSummaries}
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddCategory={(name) => handleAddCustomCategory('expense', name)}
        onRenameCategory={(oldName, newName) => handleRenameCategory('expense', oldName, newName)}
        onDeleteCategory={(name) => handleDeleteCategory('expense', name)}
        onQuickAddCard={handleAddCard}
        onQuickAddBank={handleAddBank}
        onSubmit={async (data) => {
          await handleAddExpense({ ...data, source: 'manual' });
        }}
      />

      <CustomizeModal
        isOpen={isCustomizeOpen}
        currency={currency}
        visibleFeatures={settings.visibleFeatures}
        onClose={() => setIsCustomizeOpen(false)}
        onToggleFeature={handleToggleFeature}
        onAddCustomTracker={handleAddCustomTracker}
      />

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white shadow-lg lg:bottom-6">
          {toast}
        </div>
      )}
    </div>
  );
}
