import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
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
  Database,
  ExternalLink,
  Eye,
  EyeOff,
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
  computeLedgerSummary,
  DEFAULT_ASSET_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_VISIBLE_FEATURES,
  detectRegionCurrency,
  formatCurrency,
  getDeadlineInfo,
  getDefaultSettingsForCurrency,
  getSampleAssets,
  getSampleBanks,
  getSampleBills,
  getSampleCards,
  getSampleDebts,
  getSampleIncomes,
  getSampleTransactions,
  getTodayIso,
  normalizeCurrencyCode,
  type AssetHoldingRecord,
  type AssistantMessageRecord,
  type BankAccountRecord,
  type BankAccountType,
  type BillFrequency,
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
  const [isSeeding, setIsSeeding] = useState(false);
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
                  amount: Number(data.amount || 0),
                  currency: normalizeCurrencyCode(data.currency, 'AED'),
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
                  quantity: String(data.quantity || ''),
                  weightGrams: data.weightGrams !== undefined ? Number(data.weightGrams) : undefined,
                  karat: data.karat ? String(data.karat) : undefined,
                  value: Number(data.value || 0),
                  purchasePrice: data.purchasePrice !== undefined ? Number(data.purchasePrice) : undefined,
                  purchaseDate: data.purchaseDate ? String(data.purchaseDate) : undefined,
                  monthlyRevenue: data.monthlyRevenue !== undefined ? Number(data.monthlyRevenue) : undefined,
                  monthlyExpense: data.monthlyExpense !== undefined ? Number(data.monthlyExpense) : undefined,
                  shareRatio: data.shareRatio !== undefined ? Number(data.shareRatio) : 100,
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
              const parsedCustomCurrencies = Array.isArray(data.customCurrencies)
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
                budgets: { ...fallback.budgets, ...(data.budgets || {}) },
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
                customAssetCategories: Array.isArray(data.customAssetCategories)
                  ? data.customAssetCategories.map(String)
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

  const activeTransactions = useMemo(
    () => (user ? cloudTransactions : getSampleTransactions('preview')),
    [user, cloudTransactions]
  );
  const activeIncomes = useMemo(
    () => (user ? cloudIncomes : getSampleIncomes('preview')),
    [user, cloudIncomes]
  );
  const activeAssets = useMemo(
    () => (user ? cloudAssets : getSampleAssets('preview')),
    [user, cloudAssets]
  );
  const activeCards = useMemo(
    () => (user ? cloudCards : getSampleCards('preview')),
    [user, cloudCards]
  );
  const activeBanks = useMemo(
    () => (user ? cloudBanks : getSampleBanks('preview')),
    [user, cloudBanks]
  );
  const activeBills = useMemo(
    () => (user ? cloudBills : getSampleBills('preview')),
    [user, cloudBills]
  );
  const activeDebts = useMemo(
    () => (user ? cloudDebts : getSampleDebts('preview')),
    [user, cloudDebts]
  );
  const activeTrackers = useMemo(() => (user ? cloudTrackers : []), [user, cloudTrackers]);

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
      Array.from(
        new Set([...DEFAULT_EXPENSE_CATEGORIES, ...(settings.customExpenseCategories || [])])
      ),
    [settings.customExpenseCategories]
  );
  const incomeCategories = useMemo(
    () =>
      Array.from(
        new Set([...DEFAULT_INCOME_CATEGORIES, ...(settings.customIncomeCategories || [])])
      ),
    [settings.customIncomeCategories]
  );
  const assetCategories = useMemo(
    () =>
      Array.from(
        new Set([...DEFAULT_ASSET_CATEGORIES, ...(settings.customAssetCategories || [])])
      ),
    [settings.customAssetCategories]
  );

  const enabledCurrencies = useMemo(
    () =>
      Array.from(
        new Set<string>([
          'AED',
          'INR',
          initialRegionCur,
          currency,
          ...(settings.customCurrencies || []).map((c) => normalizeCurrencyCode(c, 'AED')),
        ])
      ).slice(0, 12),
    [initialRegionCur, currency, settings.customCurrencies]
  );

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
    const cleanedCurrencies = Array.from(
      new Set([
        'AED',
        'INR',
        normalizeCurrencyCode(next.currency, 'AED'),
        ...(next.customCurrencies || []).map((c) => normalizeCurrencyCode(c, 'AED')),
      ])
    ).slice(0, 12);
    try {
      await setDoc(
        ref,
        {
          ownerId: targetUser.uid,
          currency: normalizeCurrencyCode(next.currency, 'AED'),
          monthlyIncome: next.monthlyIncome,
          savingsTarget: next.savingsTarget,
          fxAedToInr: next.fxAedToInr,
          budgets: next.budgets,
          visibleFeatures: next.visibleFeatures,
          customExpenseCategories: next.customExpenseCategories.slice(0, 30),
          customIncomeCategories: next.customIncomeCategories.slice(0, 30),
          customAssetCategories: next.customAssetCategories.slice(0, 30),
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
      const nextSettings: UserSettings = {
        ...settings,
        currency: code,
        savingsTarget: defaults.savingsTarget,
        budgets: { ...defaults.budgets },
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
      new Set([...(settings.customCurrencies || ['AED', 'INR']), code])
    ).slice(0, 12);
    const nextRates = { ...(settings.currencyRates || {}) };
    if (ratePerAed && Number.isFinite(ratePerAed) && ratePerAed > 0) {
      nextRates[code] = ratePerAed;
    }
    const defaults = getDefaultSettingsForCurrency(code, nextRates);
    const nextSettings: UserSettings = {
      ...settings,
      currency: code,
      savingsTarget: defaults.savingsTarget,
      budgets: { ...defaults.budgets },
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
    const currentList = settings[field] || [];
    if (currentList.includes(cleaned)) return;
    const nextSettings: UserSettings = {
      ...settings,
      [field]: [...currentList, cleaned].slice(0, 30),
    };
    setSettings(nextSettings);
    const activeUser = await ensureSignedIn();
    if (activeUser) {
      await persistSettings(activeUser, nextSettings);
    }
    showToast(`Added category "${cleaned}"`);
  }

  async function handleLoadSampleMonth() {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      setIsSeeding(true);
      const batch = writeBatch(db);
      const accountIdMap = new Map<string, string>();

      for (const card of getSampleCards(activeUser.uid)) {
        const ref = doc(collection(db, 'cards'));
        accountIdMap.set(card.id, ref.id);
        batch.set(ref, {
          ownerId: activeUser.uid,
          name: card.name,
          creditLimit: card.creditLimit,
          openingBalance: card.openingBalance,
          dueDay: Math.round(card.dueDay),
          currency: card.currency,
          createdAt: serverTimestamp(),
        });
      }

      for (const bank of getSampleBanks(activeUser.uid)) {
        const ref = doc(collection(db, 'banks'));
        accountIdMap.set(bank.id, ref.id);
        batch.set(ref, {
          ownerId: activeUser.uid,
          bankName: bank.bankName,
          accountType: bank.accountType,
          openingBalance: bank.openingBalance,
          currency: bank.currency,
          createdAt: serverTimestamp(),
        });
      }

      for (const tx of getSampleTransactions(activeUser.uid)) {
        batch.set(doc(collection(db, 'transactions')), {
          ownerId: activeUser.uid,
          merchant: tx.merchant,
          amount: tx.amount,
          currency: tx.currency,
          category: tx.category,
          paymentSource: tx.paymentSource,
          paymentAccountId: tx.paymentAccountId ? accountIdMap.get(tx.paymentAccountId) || '' : '',
          paymentAccountName: tx.paymentAccountName || '',
          date: tx.date,
          note: tx.note,
          source: 'sample',
          createdAt: serverTimestamp(),
        });
      }

      for (const inc of getSampleIncomes(activeUser.uid)) {
        batch.set(doc(collection(db, 'incomes')), {
          ownerId: activeUser.uid,
          name: inc.name,
          incomeType: inc.incomeType,
          amount: inc.amount,
          currency: inc.currency,
          createdAt: serverTimestamp(),
        });
      }

      for (const asset of getSampleAssets(activeUser.uid)) {
        batch.set(doc(collection(db, 'assets')), {
          ownerId: activeUser.uid,
          name: asset.name,
          assetType: asset.assetType,
          quantity: asset.quantity,
          weightGrams: asset.weightGrams || 0,
          karat: asset.karat || '',
          value: asset.value,
          purchasePrice: asset.purchasePrice || 0,
          purchaseDate: asset.purchaseDate || '',
          monthlyRevenue: asset.monthlyRevenue || 0,
          monthlyExpense: asset.monthlyExpense || 0,
          shareRatio: asset.shareRatio ?? 100,
          currency: asset.currency,
          note: asset.note,
          createdAt: serverTimestamp(),
        });
      }

      for (const bill of getSampleBills(activeUser.uid)) {
        batch.set(doc(collection(db, 'bills')), {
          ownerId: activeUser.uid,
          name: bill.name,
          billType: bill.billType,
          amount: bill.amount,
          currency: bill.currency,
          frequency: bill.frequency,
          nextDueDate: bill.nextDueDate,
          paymentSource: bill.paymentSource,
          active: true,
          createdAt: serverTimestamp(),
        });
      }

      for (const debt of getSampleDebts(activeUser.uid)) {
        batch.set(doc(collection(db, 'debts')), {
          ownerId: activeUser.uid,
          kind: debt.kind,
          personName: debt.personName,
          amount: debt.amount,
          currency: debt.currency,
          dueDate: debt.dueDate,
          status: debt.status,
          note: debt.note,
          createdAt: serverTimestamp(),
        });
      }

      batch.set(
        doc(db, 'settings', activeUser.uid),
        {
          ownerId: activeUser.uid,
          currency: effectiveSettings.currency,
          monthlyIncome: effectiveSettings.monthlyIncome,
          savingsTarget: effectiveSettings.savingsTarget,
          fxAedToInr: effectiveSettings.fxAedToInr,
          budgets: effectiveSettings.budgets,
          visibleFeatures: effectiveSettings.visibleFeatures,
          customExpenseCategories: effectiveSettings.customExpenseCategories,
          customIncomeCategories: effectiveSettings.customIncomeCategories,
          customAssetCategories: effectiveSettings.customAssetCategories,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await batch.commit();
      showToast('Loaded full AED + INR sample data (cards, bills, payables, Gold & Hotel)');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'transactions');
    } finally {
      setIsSeeding(false);
    }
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
        category: data.category.trim().slice(0, 40) || 'Other',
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
    amount: number;
    currency: Currency;
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await addDoc(collection(db, 'incomes'), {
        ownerId: activeUser.uid,
        name: data.name,
        incomeType: data.incomeType,
        amount: data.amount,
        currency: data.currency,
        createdAt: serverTimestamp(),
      });
      showToast(`Added ${data.incomeType}: ${formatCurrency(data.amount, data.currency)}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'incomes');
    }
  }

  async function handleUpdateIncomeSource(
    id: string,
    updates: { name: string; incomeType: string; amount: number; currency: Currency }
  ) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await updateDoc(doc(db, 'incomes', id), updates);
      showToast(`Updated ${updates.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `incomes/${id}`);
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
    quantity: string;
    weightGrams: number;
    karat: string;
    value: number;
    purchasePrice: number;
    purchaseDate: string;
    monthlyRevenue: number;
    monthlyExpense: number;
    shareRatio: number;
    currency: Currency;
    note: string;
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await addDoc(collection(db, 'assets'), {
        ownerId: activeUser.uid,
        ...data,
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

  async function handleAddBill(data: {
    name: string;
    billType: string;
    amount: number;
    currency: Currency;
    frequency: BillFrequency;
    nextDueDate: string;
    paymentSource: PaymentSource;
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await addDoc(collection(db, 'bills'), {
        ownerId: activeUser.uid,
        ...data,
        active: true,
        createdAt: serverTimestamp(),
      });
      showToast(`Scheduled bill: ${data.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'bills');
    }
  }

  async function handleRecordBillPaid(bill: RecurringBillRecord) {
    await handleAddExpense({
      merchant: bill.name,
      amount: bill.amount,
      currency: bill.currency,
      category: 'Subscriptions',
      paymentSource: bill.paymentSource,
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

  async function handleToggleDebtStatus(debt: DebtLedgerRecord) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const nextStatus = debt.status === 'open' ? 'settled' : 'open';
    try {
      await updateDoc(doc(db, 'debts', debt.id), { status: nextStatus });
      showToast(nextStatus === 'settled' ? `Marked ${debt.personName} settled` : `Reopened ${debt.personName}`);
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
  }) {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await addDoc(collection(db, 'trackers'), {
        ownerId: activeUser.uid,
        title: data.title.trim().slice(0, 60),
        currentAmount: data.currentAmount,
        targetAmount: data.targetAmount,
        currency,
        createdAt: serverTimestamp(),
      });
      showToast(`Added tracker: ${data.title}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'trackers');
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
              {!isRailCollapsed && <span>Import &amp; Goals</span>}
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
            disabled={isSeeding}
            title={isRailCollapsed ? 'Load Sample Data' : undefined}
            onClick={handleLoadSampleMonth}
            className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 ${
              isRailCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            }`}
          >
            <Database className="h-4 w-4 shrink-0" />
            {!isRailCollapsed && <span>{isSeeding ? 'Loading...' : 'Load Sample Data'}</span>}
          </button>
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

            {/* Right: Currency Switcher, Search, Privacy Mask, + Quick Add, Avatar & Sign Out */}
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
                  title="Add Currency or Use Region Default"
                  aria-label="Add Currency"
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

              {/* + Quick Add Primary CTA */}
              <button
                type="button"
                id="header-quick-add-btn"
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Quick Add</span>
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

        {/* First-Time Empty Workspace Quick-Start Banner */}
        {user && activeTransactions.length === 0 && activeIncomes.length === 0 && (
          <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6">
            <div className="cp-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
              <div>
                <p className="font-display text-sm font-bold text-slate-900">
                  Your private workspace is ready
                </p>
                <p className="text-xs text-slate-500">
                  Load sample AED &amp; INR banks, credit cards, payables, Gold &amp; property data in one click — or log your first expense.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSeeding}
                  onClick={handleLoadSampleMonth}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Database className="h-3.5 w-3.5" />
                  {isSeeding ? 'Loading...' : 'Load Sample Month'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Quick Add Expense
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
              messages={activeMessages}
              isSendingNora={isSendingNora}
              existingTransactionIds={existingTransactionIds}
              incomeCategories={incomeCategories}
              assetCategories={assetCategories}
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
              onAddIncomeCategory={(name) => handleAddCustomCategory('income', name)}
              onAddIncomeSource={handleAddIncomeSource}
              onUpdateIncomeSource={handleUpdateIncomeSource}
              onDeleteIncomeSource={handleDeleteIncomeSource}
              onAddAssetCategory={(name) => handleAddCustomCategory('asset', name)}
              onAddAsset={handleAddAsset}
              onUpdateAsset={handleUpdateAsset}
              onDeleteAsset={handleDeleteAsset}
              onAddBank={handleAddBank}
              onUpdateBank={handleUpdateBank}
              onDeleteBank={handleDeleteBank}
              onAddCard={handleAddCard}
              onUpdateCard={handleUpdateCard}
              onDeleteCard={handleDeleteCard}
              onAddBill={handleAddBill}
              onRecordBillPaid={handleRecordBillPaid}
              onDeleteBill={handleDeleteBill}
              onAddDebt={handleAddDebt}
              onToggleDebtStatus={handleToggleDebtStatus}
              onDeleteDebt={handleDeleteDebt}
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
            Add
          </button>
          <button
            type="button"
            onClick={() => setActiveView('payables')}
            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[10px] font-semibold ${
              activeView === 'payables' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500'
            }`}
          >
            <Scale className="mb-0.5 h-4 w-4" />
            Deadlines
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
