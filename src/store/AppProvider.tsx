import type { User } from '@supabase/supabase-js';
import { parseISO } from 'date-fns';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cloudStoreFor, deleteCloudState } from '../lib/cloud';
import {
  accountTransactionsCount,
  advanceRecurringDate,
  processRecurring,
  recordRateSnapshot,
  todayISO,
} from '../lib/finance';
import { fetchLiveRates } from '../lib/rates';
import { clearAllReceipts, deleteReceipt } from '../lib/receipts';
import { createDemoState, createEmptyState, normalizeAppData } from '../lib/seed';
import {
  clearCachedState,
  loadCachedState,
  loadSyncBase,
  loadTheme,
  saveCachedState,
  saveTheme,
} from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { reconcile, type SyncBase, sameData, syncState } from '../lib/sync';
import { convert, formatMoney, roundTo, uid } from '../lib/utils';
import type {
  AccountScope,
  AccountType,
  AppData,
  CasheaData,
  CasheaInstallment,
  CategoryType,
  CommissionMethod,
  DebtType,
  Frequency,
  PaymentProfile,
  Settings,
  SyncStatus,
  ThemeMode,
  Transaction,
  TxType,
  Warranty,
} from '../types';

/* ------------------------------- Tipos de entrada ------------------------------- */

export interface AccountInput {
  name: string;
  type: AccountType;
  scope?: AccountScope;
  bankId?: string;
  currency: string;
  initialBalance: number;
  color: string;
  icon: string;
  includeInNetWorth: boolean;
}

export interface TransactionInput {
  type: TxType;
  amount: number;
  currency: string;
  fee?: number;
  feeMethod?: CommissionMethod;
  accountId: string;
  toAccountId?: string;
  toAmount?: number;
  toCurrency?: string;
  categoryId?: string;
  date: string;
  note?: string;
  hasReceipt?: boolean;
  warranty?: WarrantyInput | null;
}

export interface WarrantyInput {
  product: string;
  store?: string;
  purchaseDate: string;
  months: number;
  expiresAt: string;
  serialOrInvoice?: string;
  amount?: number;
  currency?: string;
  notes?: string;
  transactionId?: string;
}

export interface PaymentProfileInput {
  label: string;
  bank?: string;
  documentId?: string;
  phone?: string;
  accountNumber?: string;
  extraNote?: string;
}

export interface CategoryInput {
  name: string;
  type: CategoryType;
  emoji: string;
  color: string;
}

export interface BudgetInput {
  categoryId: string;
  limit: number;
  currency: string;
}

export interface GoalInput {
  name: string;
  target: number;
  currency: string;
  deadline?: string;
  emoji: string;
  color: string;
}

export interface GoalContributionInput {
  amount: number;
  date: string;
  note?: string;
}

export interface DebtInput {
  type: DebtType;
  person: string;
  description?: string;
  amount: number;
  currency: string;
  date: string;
  dueDate?: string;
}

export interface DebtPaymentInput {
  amount: number;
  date: string;
  note?: string;
  accountId?: string;
}

export interface RecurringInput {
  name: string;
  type: 'income' | 'expense';
  accountId: string;
  categoryId?: string;
  amount: number;
  currency: string;
  frequency: Frequency;
  nextDate: string;
  anchorDay?: number;
  autoPost: boolean;
  active: boolean;
  domain?: string;
  note?: string;
}

export interface ShoppingListInput {
  name: string;
  currency: string;
  budget?: number;
}

export interface ShoppingItemInput {
  name: string;
  qty: number;
  unit?: string;
  price: number;
}

export interface CasheaPurchaseInput {
  store: string;
  description?: string;
  currency: string;
  totalAmount: number;
  initialAmount: number;
  initialPaid: boolean;
  initialAccountId?: string;
  purchaseDate: string;
  installmentCount: number;
  installments: CasheaInstallment[];
  categoryId?: string;
}

export interface CasheaInstallmentPayInput {
  paidDate: string;
  accountId?: string;
  customAccountAmount?: number;
  note?: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface AppContextValue {
  // Estado general
  state: AppData | null;
  loading: boolean;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toasts: ToastItem[];
  toast: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;

  // Nube / auth
  cloudEnabled: boolean;
  user: User | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  cloudLoadError: string | null;
  authReady: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signInWithGoogle: () => Promise<string | null>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  retryLoad: () => void;

  // Onboarding / datos
  completeOnboarding: (name: string, baseCurrency: string, withDemo: boolean) => void;
  resetAll: () => Promise<void>;
  loadDemo: () => void;
  importState: (raw: unknown) => boolean;

  // Ajustes
  updateProfile: (patch: {
    name?: string;
    email?: string;
    phone?: string;
    birthDate?: string;
  }) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setHideBalances: (hide: boolean) => void;
  refreshRates: (opts?: { silent?: boolean }) => Promise<boolean>;
  addCurrency: (currency: {
    code: string;
    name: string;
    symbol: string;
    usdRate: number;
    vesRate?: number;
    suffix?: boolean;
    decimals?: number;
  }) => boolean;
  updateCurrency: (
    code: string,
    patch: Partial<{
      name: string;
      symbol: string;
      usdRate: number;
      vesRate?: number;
      enabled: boolean;
      suffix: boolean;
      decimals: number;
    }>,
  ) => boolean;
  removeCurrency: (code: string) => boolean;

  // Cuentas
  saveAccount: (input: AccountInput, id?: string) => void;
  deleteAccount: (id: string) => boolean;
  setAccountArchived: (id: string, archived: boolean) => void;

  // Transacciones
  saveTransaction: (input: TransactionInput, id?: string) => string;
  deleteTransaction: (id: string) => void;
  setTransactionHasReceipt: (id: string, hasReceipt: boolean) => void;

  // Garantías y datos de pago
  saveWarranty: (input: WarrantyInput, id?: string) => string;
  deleteWarranty: (id: string) => void;
  savePaymentProfile: (input: PaymentProfileInput, id?: string) => string;
  deletePaymentProfile: (id: string) => void;

  // Categorías
  saveCategory: (input: CategoryInput, id?: string) => void;
  deleteCategory: (id: string) => boolean;

  // Presupuestos
  saveBudget: (input: BudgetInput, id?: string) => void;
  deleteBudget: (id: string) => void;

  // Metas
  saveGoal: (input: GoalInput, id?: string) => void;
  deleteGoal: (id: string) => void;
  addGoalContribution: (goalId: string, input: GoalContributionInput) => boolean;

  // Deudas
  saveDebt: (input: DebtInput, id?: string) => void;
  deleteDebt: (id: string) => void;
  addDebtPayment: (debtId: string, input: DebtPaymentInput) => boolean;

  // Recurrentes
  saveRecurring: (input: RecurringInput, id?: string) => void;
  deleteRecurring: (id: string) => void;
  postRecurring: (id: string) => boolean;
  setRecurringActive: (id: string, active: boolean) => void;

  // Listas de compras
  saveShoppingList: (input: ShoppingListInput, id?: string) => string;
  deleteShoppingList: (id: string) => void;
  addShoppingItem: (listId: string, input: ShoppingItemInput) => void;
  updateShoppingItem: (
    listId: string,
    itemId: string,
    patch: Partial<ShoppingItemInput & { checked: boolean }>,
  ) => void;
  toggleShoppingItem: (listId: string, itemId: string) => void;
  deleteShoppingItem: (listId: string, itemId: string) => void;
  clearCheckedShoppingItems: (listId: string) => void;
  checkoutShoppingList: (listId: string, accountId: string, categoryId?: string) => boolean;

  // Cashea
  updateCasheaSettings: (patch: Partial<Pick<CasheaData, 'creditLimit' | 'level'>>) => void;
  saveCasheaPurchase: (input: CasheaPurchaseInput, id?: string) => string;
  deleteCasheaPurchase: (id: string) => void;
  payCasheaInstallments: (
    purchaseId: string,
    installmentIds: string[],
    input: CasheaInstallmentPayInput,
  ) => boolean;
  unpayCasheaInstallment: (purchaseId: string, installmentId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function authErrorEs(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('email not confirmed'))
    return 'Debes confirmar tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.';
  if (m.includes('user already registered') || m.includes('already been registered'))
    return 'Ese correo ya está registrado. Inicia sesión.';
  if (m.includes('password should be at least') || m.includes('password is too short'))
    return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('unable to validate email') || m.includes('invalid email'))
    return 'El correo no es válido.';
  if (m.includes('email rate limit') || m.includes('too many requests'))
    return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
  if (m.includes('signups not allowed'))
    return 'El registro de nuevos usuarios está desactivado en tu proyecto de Supabase.';
  if (m.includes('provider is not enabled') || m.includes('unsupported provider'))
    return 'El inicio de sesión con Google aún no está habilitado en Supabase.';
  if (m.includes('failed to fetch') || m.includes('networkerror'))
    return 'No se pudo conectar con Supabase. Revisa tu conexión.';
  return message;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const cloudEnabled = isSupabaseConfigured;

  const [state, setState] = useState<AppData | null>(null);
  const stateRef = useRef<AppData | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<ThemeMode>(() => loadTheme());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  const [authReady, setAuthReady] = useState(!cloudEnabled);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(cloudEnabled ? 'idle' : 'disabled');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudLoadError, setCloudLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncBaseRef = useRef<SyncBase | null>(null);
  const syncInFlightRef = useRef<Promise<string | null> | null>(null);
  const pushErrorToastShownRef = useRef(false);
  const refreshingRatesRef = useRef(false);
  const lastRatesAttemptRef = useRef(0);
  const localInitRef = useRef(false);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  /* ------------------------------- Toasts ------------------------------- */

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = 'success') => {
      const id = uid();
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      const timer = setTimeout(() => dismissToast(id), 4200);
      toastTimers.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = toastTimers.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  /* ------------------------------- Tema ------------------------------- */

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    saveTheme(next);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', dark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', dark ? '#091326' : '#f5f8fd');
    };
    apply();
    if (theme === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
  }, [theme]);

  /* ------------------------------- Persistencia + nube ------------------------------- */

  const commit = useCallback((next: AppData) => {
    stateRef.current = next;
    setState(next);
    saveCachedState(userRef.current?.id ?? null, next, syncBaseRef.current);
  }, []);

  /** Registra los recurrentes vencidos y avisa si creó movimientos. */
  const postDueRecurring = useCallback(
    (data: AppData): AppData => {
      const { data: processed, created } = processRecurring(data);
      if (created > 0) {
        toast(
          `Se registraron ${created} movimiento${created === 1 ? '' : 's'} recurrente${created === 1 ? '' : 's'}.`,
          'info',
        );
      }
      return processed;
    },
    [toast],
  );

  /**
   * Sincroniza hasta que la nube y este dispositivo coincidan. Con `refresh` lee la nube aunque
   * aquí no haya cambios. Devuelve el mensaje de error, o null si terminó bien.
   */
  const syncWithCloud = useCallback(
    async (refresh = false): Promise<string | null> => {
      // Una sincronización a la vez; la siguiente recoge lo que haya cambiado mientras tanto.
      while (syncInFlightRef.current) await syncInFlightRef.current;
      const userId = userRef.current?.id;
      if (!cloudEnabled || !userId || !stateRef.current) return null;

      const hasPendingChanges = () =>
        Boolean(
          stateRef.current &&
            !(syncBaseRef.current && sameData(stateRef.current, syncBaseRef.current.data)),
        );
      const isActive = () => userRef.current?.id === userId && stateRef.current !== null;

      const run = async (): Promise<string | null> => {
        const cloud = cloudStoreFor(userId);
        let pullFirst = refresh;
        try {
          while (pullFirst || hasPendingChanges()) {
            const snapshot: AppData = stateRef.current!;
            setSyncStatus('syncing');
            const result = await syncState(cloud, snapshot, syncBaseRef.current, pullFirst);
            if (!isActive()) return null;
            syncBaseRef.current = result.base;
            // Lo que el usuario cambió mientras se guardaba se aplica sobre el resultado.
            const current: AppData = stateRef.current!;
            const merged =
              current === snapshot ? result.state : reconcile(snapshot, current, result.state)!;
            const next = pullFirst ? postDueRecurring(merged) : merged;
            commit(sameData(next, current) ? current : next);
            pullFirst = false;
          }
          setSyncStatus('synced');
          setSyncError(null);
          setLastSyncedAt(new Date().toISOString());
          pushErrorToastShownRef.current = false;
          return null;
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Error al sincronizar.';
          if (isActive()) {
            // Sin cambios pendientes no hay nada en riesgo: se reintenta al volver a la app.
            const pending = hasPendingChanges();
            setSyncStatus(pending ? 'error' : 'synced');
            setSyncError(pending ? message : null);
          }
          return message;
        }
      };

      const promise = run();
      syncInFlightRef.current = promise;
      const error = await promise;
      syncInFlightRef.current = null;
      return error;
    },
    [commit, postDueRecurring],
  );

  const schedulePush = useCallback(() => {
    if (!cloudEnabled || !userRef.current) return;
    if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(async () => {
      pushTimerRef.current = null;
      const error = await syncWithCloud();
      if (error && !pushErrorToastShownRef.current) {
        pushErrorToastShownRef.current = true;
        toast(`No se pudo guardar en la nube: ${error}`, 'error');
      }
    }, 700);
  }, [syncWithCloud, toast]);

  // Al volver a la app o recuperar la conexión, trae lo que se registró en otros dispositivos.
  useEffect(() => {
    if (!cloudEnabled) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void syncWithCloud(true);
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [syncWithCloud]);

  const setAndPersist = useCallback(
    (next: AppData) => {
      commit(next);
      schedulePush();
    },
    [commit, schedulePush],
  );

  const mutate = useCallback(
    (updater: (draft: AppData) => void) => {
      const current = stateRef.current;
      if (!current) return;
      const draft = structuredClone(current);
      updater(draft);
      draft.updatedAt = new Date().toISOString();
      setAndPersist(draft);
    },
    [setAndPersist],
  );

  /* ------------------------------- Inicialización local ------------------------------- */

  useEffect(() => {
    if (cloudEnabled) return;
    if (localInitRef.current) return;
    localInitRef.current = true;

    const cached = loadCachedState(null);
    if (cached) {
      commit(postDueRecurring(cached));
    }
    setLoading(false);
  }, [commit, postDueRecurring]);

  /* ------------------------------- Auth (Supabase) ------------------------------- */

  useEffect(() => {
    if (!cloudEnabled || !supabase) return;
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const u = data.session?.user ?? null;
        userRef.current = u;
        setUser(u);
        setAuthReady(true);
      })
      .catch(() => {
        if (!active) return;
        setAuthReady(true);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const u = session?.user ?? null;
      userRef.current = u;
      setUser(u);
      setAuthReady(true);
      if (event === 'SIGNED_OUT' || !u) {
        if (pushTimerRef.current) {
          clearTimeout(pushTimerRef.current);
          pushTimerRef.current = null;
        }
        stateRef.current = null;
        syncBaseRef.current = null;
        setState(null);
        setLoading(false);
        setCloudLoadError(null);
        setSyncError(null);
        setSyncStatus('idle');
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  /* ------------------------------- Cargar datos del usuario ------------------------------- */

  // biome-ignore lint/correctness/useExhaustiveDependencies: reloadKey se usa como disparador para reintentar la carga
  useEffect(() => {
    if (!cloudEnabled) return;
    if (!authReady) return;
    const userId = user?.id ?? null;
    if (!userId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setCloudLoadError(null);
    setSyncStatus('syncing');

    (async () => {
      const cached = loadCachedState(userId);
      syncBaseRef.current = loadSyncBase(userId);
      try {
        const remote = await cloudStoreFor(userId).pull();
        if (cancelled) return;

        const merged = reconcile(syncBaseRef.current?.data ?? null, cached, remote.data);
        syncBaseRef.current =
          remote.data && remote.version ? { version: remote.version, data: remote.data } : null;
        if (merged) {
          setAndPersist(postDueRecurring(merged));
          setSyncStatus('synced');
          setSyncError(null);
          setLastSyncedAt(new Date().toISOString());
        } else {
          stateRef.current = null;
          setState(null);
          setSyncStatus('idle');
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'No se pudieron cargar tus datos.';
        setCloudLoadError(msg);
        setSyncStatus('error');
        setSyncError(msg);
        if (cached) {
          commit(postDueRecurring(cached));
        } else {
          stateRef.current = null;
          setState(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user?.id, reloadKey, commit, postDueRecurring, setAndPersist]);

  useEffect(() => {
    return () => {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    };
  }, []);

  const retryLoad = useCallback(() => {
    setCloudLoadError(null);
    setReloadKey((k) => k + 1);
  }, []);

  /* ------------------------------- Auth actions ------------------------------- */

  const signIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    if (!supabase) return 'Supabase no está configurado.';
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? authErrorEs(error.message) : null;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<string | null> => {
    if (!supabase) return 'Supabase no está configurado.';
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return error ? authErrorEs(error.message) : null;
  }, []);

  const signUp = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<{ error: string | null; needsConfirmation: boolean }> => {
      if (!supabase) return { error: 'Supabase no está configurado.', needsConfirmation: false };
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) return { error: authErrorEs(error.message), needsConfirmation: false };
      return { error: null, needsConfirmation: !data.session };
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  const syncNow = useCallback(async () => {
    if (!cloudEnabled) {
      toast('Estás en modo local. Configura Supabase para sincronizar.', 'info');
      return;
    }
    if (!stateRef.current) return;
    const error = await syncWithCloud(true);
    if (error) toast(error, 'error');
    else toast('Datos sincronizados.', 'success');
  }, [syncWithCloud, toast]);

  /* ------------------------------- Onboarding / datos ------------------------------- */

  const completeOnboarding = useCallback(
    (name: string, baseCurrency: string, withDemo: boolean) => {
      const next = withDemo
        ? createDemoState(name, baseCurrency)
        : createEmptyState(name, baseCurrency);
      if (userRef.current?.email) next.profile.email = userRef.current.email ?? undefined;
      next.updatedAt = new Date().toISOString();
      setAndPersist(next);
      setCloudLoadError(null);
      setLoading(false);
    },
    [setAndPersist],
  );

  const resetAll = useCallback(async () => {
    const userId = userRef.current?.id ?? null;
    if (cloudEnabled && userId) {
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      // Un guardado en curso volvería a crear los datos después de borrarlos.
      while (syncInFlightRef.current) await syncInFlightRef.current;
      try {
        await deleteCloudState(userId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'No se pudieron restablecer los datos.';
        toast(msg, 'error');
        schedulePush();
        return;
      }
    }
    syncBaseRef.current = null;
    pushErrorToastShownRef.current = false;
    clearCachedState(userId);
    void clearAllReceipts();
    stateRef.current = null;
    setState(null);
    setSyncStatus(cloudEnabled ? 'idle' : 'disabled');
    setSyncError(null);
    setLastSyncedAt(null);
    setCloudLoadError(null);
  }, [schedulePush, toast]);

  const loadDemo = useCallback(() => {
    const current = stateRef.current;
    const name = current?.profile.name ?? '';
    const base = current?.settings.baseCurrency ?? 'USD';
    const demo = createDemoState(name, base);
    if (userRef.current?.email) demo.profile.email = userRef.current.email ?? undefined;
    setAndPersist(demo);
    toast('Datos de ejemplo cargados.', 'success');
  }, [setAndPersist, toast]);

  const importState = useCallback(
    (raw: unknown): boolean => {
      const normalized = normalizeAppData(raw);
      if (!normalized) {
        toast('El archivo no tiene un formato válido de respaldo de Marea.', 'error');
        return false;
      }
      const { data: processed, created } = processRecurring(normalized);
      if (userRef.current?.email) processed.profile.email = userRef.current.email ?? undefined;
      processed.updatedAt = new Date().toISOString();
      setAndPersist(processed);
      toast(
        created > 0
          ? `Datos importados. Se registraron ${created} recurrente${created === 1 ? '' : 's'}.`
          : 'Datos importados correctamente.',
        'success',
      );
      return true;
    },
    [setAndPersist, toast],
  );

  /* ------------------------------- Ajustes ------------------------------- */

  const updateProfile = useCallback(
    (patch: { name?: string; email?: string; phone?: string; birthDate?: string }) => {
      mutate((d) => {
        if (patch.name !== undefined) d.profile.name = patch.name.trim();
        if (patch.email !== undefined) d.profile.email = patch.email.trim() || undefined;
        if (patch.phone !== undefined) d.profile.phone = patch.phone.trim() || undefined;
        if (patch.birthDate !== undefined) {
          d.profile.birthDate = patch.birthDate.trim() || undefined;
        }
      });
    },
    [mutate],
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      mutate((d) => {
        d.settings = { ...d.settings, ...patch };
      });
    },
    [mutate],
  );

  const setHideBalances = useCallback(
    (hide: boolean) => {
      mutate((d) => {
        d.settings.hideBalances = hide;
      });
    },
    [mutate],
  );

  const refreshRates = useCallback(
    async (opts?: { silent?: boolean }): Promise<boolean> => {
      if (refreshingRatesRef.current) return false;
      refreshingRatesRef.current = true;
      try {
        const rates = await fetchLiveRates();
        if (!rates) {
          if (!opts?.silent) {
            toast(
              'No se pudieron obtener las tasas. Revisa tu conexión e inténtalo de nuevo.',
              'error',
            );
          }
          return false;
        }
        mutate((d) => {
          d.settings.lastRatesUpdate = new Date().toISOString();
          for (const c of d.settings.currencies) {
            if (c.code === 'VES' && rates.VES > 0) c.usdRate = roundTo(rates.VES, 6);
            if (c.code === 'EUR' && rates.EUR && rates.EUR > 0) c.usdRate = roundTo(rates.EUR, 6);
            if (c.code === 'USDT' && rates.USDT_VES && rates.USDT_VES > 0) {
              c.usdRate = 1;
              c.vesRate = roundTo(rates.USDT_VES, 4);
            }
          }
          d.rateHistory = recordRateSnapshot(d.rateHistory, d.settings.currencies);
        });
        if (!opts?.silent) toast('Tasas actualizadas desde ve.dolarapi.com.', 'success');
        return true;
      } finally {
        refreshingRatesRef.current = false;
      }
    },
    [mutate, toast],
  );

  // Autoactualización de tasas al cargar (cada 4 h o si USDT aún no tiene tasa en Bs.)
  useEffect(() => {
    if (!state?.settings.autoUpdateRates) return;
    const last = state.settings.lastRatesUpdate
      ? new Date(state.settings.lastRatesUpdate).getTime()
      : 0;
    const usdt = state.settings.currencies.find((c) => c.code === 'USDT' && c.enabled);
    const needsUsdtSync = Boolean(usdt && !(usdt.vesRate && usdt.vesRate > 0));
    const stale = Date.now() - last > 4 * 60 * 60 * 1000;
    if (!stale && !needsUsdtSync) return;
    if (Date.now() - lastRatesAttemptRef.current < 30 * 60 * 1000) return;
    lastRatesAttemptRef.current = Date.now();
    void refreshRates({ silent: true });
  }, [state, refreshRates]);

  const addCurrency = useCallback(
    (currency: {
      code: string;
      name: string;
      symbol: string;
      usdRate: number;
      vesRate?: number;
      suffix?: boolean;
      decimals?: number;
    }): boolean => {
      const code = currency.code.trim().toUpperCase();
      if (!code) {
        toast('Escribe un código de moneda.', 'error');
        return false;
      }
      if (!/^[A-Z0-9]{2,8}$/.test(code)) {
        toast('El código debe tener entre 2 y 8 letras o números (ej. COP, BTC).', 'error');
        return false;
      }
      if (stateRef.current?.settings.currencies.some((c) => c.code === code)) {
        toast(`La moneda ${code} ya existe.`, 'error');
        return false;
      }
      if (!(currency.usdRate > 0)) {
        toast('La tasa debe ser mayor que cero.', 'error');
        return false;
      }
      mutate((d) => {
        d.settings.currencies.push({
          code,
          name: currency.name.trim() || code,
          symbol: currency.symbol.trim() || code,
          usdRate: currency.usdRate,
          ...(currency.vesRate && currency.vesRate > 0 ? { vesRate: currency.vesRate } : {}),
          enabled: true,
          suffix: currency.suffix,
          decimals: currency.decimals ?? 2,
        });
      });
      toast(`Moneda ${code} agregada.`, 'success');
      return true;
    },
    [mutate, toast],
  );

  const updateCurrency = useCallback(
    (
      code: string,
      patch: Partial<{
        name: string;
        symbol: string;
        usdRate: number;
        vesRate?: number;
        enabled: boolean;
        suffix: boolean;
        decimals: number;
      }>,
    ): boolean => {
      const current = stateRef.current;
      if (!current) return false;
      const currency = current.settings.currencies.find((c) => c.code === code);
      if (!currency) return false;
      if (patch.enabled === false) {
        if (code === current.settings.baseCurrency) {
          toast('No puedes desactivar la moneda base. Cambia primero la moneda base.', 'error');
          return false;
        }
        const usedInAccounts = current.accounts.some((a) => a.currency === code && !a.archived);
        if (usedInAccounts) {
          toast('No puedes desactivar una moneda que tienes en cuentas activas.', 'error');
          return false;
        }
      }
      if (patch.usdRate !== undefined && !(patch.usdRate > 0)) {
        toast('La tasa debe ser mayor que cero.', 'error');
        return false;
      }
      if (patch.vesRate !== undefined && !(patch.vesRate > 0)) {
        toast('La tasa en bolívares debe ser mayor que cero.', 'error');
        return false;
      }
      mutate((d) => {
        const c = d.settings.currencies.find((x) => x.code === code);
        if (!c) return;
        Object.assign(c, patch);
        if (c.code === 'USD' || c.code === 'USDT') c.usdRate = 1;
        d.rateHistory = recordRateSnapshot(d.rateHistory, d.settings.currencies);
      });
      return true;
    },
    [mutate, toast],
  );

  const removeCurrency = useCallback(
    (code: string): boolean => {
      const current = stateRef.current;
      if (!current) return false;
      if (code === current.settings.baseCurrency) {
        toast('No puedes eliminar la moneda base.', 'error');
        return false;
      }
      const inUse =
        current.accounts.some((a) => a.currency === code) ||
        current.budgets.some((b) => b.currency === code) ||
        current.goals.some((g) => g.currency === code) ||
        current.debts.some((x) => x.currency === code) ||
        current.recurring.some((r) => r.currency === code) ||
        current.shoppingLists?.some((l) => l.currency === code);
      if (inUse) {
        toast('No puedes eliminar una moneda que está en uso. Desactívala en su lugar.', 'error');
        return false;
      }
      mutate((d) => {
        d.settings.currencies = d.settings.currencies.filter((c) => c.code !== code);
      });
      return true;
    },
    [mutate, toast],
  );

  /* ------------------------------- Cuentas ------------------------------- */

  const saveAccount = useCallback(
    (input: AccountInput, id?: string) => {
      mutate((d) => {
        if (id) {
          const acc = d.accounts.find((a) => a.id === id);
          if (acc) Object.assign(acc, input);
        } else {
          d.accounts.push({
            ...input,
            id: uid(),
            archived: false,
            createdAt: new Date().toISOString(),
          });
        }
      });
    },
    [mutate],
  );

  const deleteAccount = useCallback(
    (id: string): boolean => {
      const current = stateRef.current;
      if (!current) return false;
      const count = accountTransactionsCount(id, current);
      const acc = current.accounts.find((a) => a.id === id);
      if (!acc) return false;
      if (count > 0) {
        toast(
          'Esta cuenta tiene movimientos. Archívala para ocultarla sin perder el historial.',
          'error',
        );
        return false;
      }
      const recCount = current.recurring.filter((r) => r.accountId === id).length;
      mutate((d) => {
        d.accounts = d.accounts.filter((a) => a.id !== id);
        d.recurring = d.recurring.filter((r) => r.accountId !== id);
      });
      if (recCount > 0) {
        toast(
          `Cuenta eliminada. También se eliminaron ${recCount} recurrente${recCount === 1 ? '' : 's'} asociado${recCount === 1 ? '' : 's'}.`,
          'info',
        );
      }
      return true;
    },
    [mutate, toast],
  );

  const setAccountArchived = useCallback(
    (id: string, archived: boolean) => {
      mutate((d) => {
        const acc = d.accounts.find((a) => a.id === id);
        if (!acc) return;
        acc.archived = archived;
        if (archived) {
          for (const r of d.recurring) {
            if (r.accountId === id) r.active = false;
          }
        }
      });
    },
    [mutate],
  );

  /* ------------------------------- Transacciones ------------------------------- */

  const saveTransaction = useCallback(
    (input: TransactionInput, id?: string): string => {
      const targetId = id ?? uid();
      const now = new Date().toISOString();
      mutate((d) => {
        if (!Array.isArray(d.warranties)) d.warranties = [];
        const hasCommission =
          input.type !== 'income' && typeof input.fee === 'number' && input.fee > 0;
        const base: Omit<Transaction, 'id' | 'createdAt'> = {
          type: input.type,
          amount: roundTo(input.amount, 2),
          currency: input.currency,
          fee: hasCommission ? roundTo(input.fee!, 2) : undefined,
          feeMethod: hasCommission || input.type !== 'income' ? input.feeMethod : undefined,
          accountId: input.accountId,
          categoryId: input.type === 'transfer' ? undefined : input.categoryId,
          date: input.date,
          note: input.note?.trim() || undefined,
          toAccountId: input.type === 'transfer' ? input.toAccountId : undefined,
          toAmount:
            input.type === 'transfer' ? roundTo(input.toAmount ?? input.amount, 2) : undefined,
          toCurrency: input.type === 'transfer' ? input.toCurrency : undefined,
        };

        let warrantyId: string | undefined;
        if (id) {
          const existing = d.transactions.find((t) => t.id === id);
          if (existing) {
            warrantyId = existing.warrantyId;
            if (input.type === 'expense' && input.warranty) {
              const existingWar = warrantyId
                ? d.warranties.find((w) => w.id === warrantyId)
                : undefined;
              if (existingWar) {
                Object.assign(existingWar, {
                  product: input.warranty.product.trim(),
                  store: input.warranty.store?.trim() || undefined,
                  purchaseDate: input.warranty.purchaseDate,
                  months: input.warranty.months,
                  expiresAt: input.warranty.expiresAt,
                  serialOrInvoice: input.warranty.serialOrInvoice?.trim() || undefined,
                  amount: roundTo(input.amount, 2),
                  currency: input.currency,
                  notes: input.warranty.notes?.trim() || undefined,
                  transactionId: existing.id,
                });
              } else {
                warrantyId = uid();
                d.warranties.push({
                  id: warrantyId,
                  product: input.warranty.product.trim(),
                  store: input.warranty.store?.trim() || undefined,
                  purchaseDate: input.warranty.purchaseDate,
                  months: input.warranty.months,
                  expiresAt: input.warranty.expiresAt,
                  serialOrInvoice: input.warranty.serialOrInvoice?.trim() || undefined,
                  amount: roundTo(input.amount, 2),
                  currency: input.currency,
                  notes: input.warranty.notes?.trim() || undefined,
                  transactionId: existing.id,
                  createdAt: now,
                });
              }
            } else if (input.warranty === null && warrantyId) {
              d.warranties = d.warranties.filter((w) => w.id !== warrantyId);
              warrantyId = undefined;
            }

            const preserved = {
              id: existing.id,
              createdAt: existing.createdAt,
              recurringId: existing.recurringId,
              debtId: existing.debtId,
              goalId: existing.goalId,
              casheaPurchaseId: existing.casheaPurchaseId,
              warrantyId,
              hasReceipt: input.hasReceipt !== undefined ? input.hasReceipt : existing.hasReceipt,
            };
            Object.assign(existing, base, preserved);
          }
        } else {
          if (input.type === 'expense' && input.warranty) {
            warrantyId = uid();
            d.warranties.push({
              id: warrantyId,
              product: input.warranty.product.trim(),
              store: input.warranty.store?.trim() || undefined,
              purchaseDate: input.warranty.purchaseDate,
              months: input.warranty.months,
              expiresAt: input.warranty.expiresAt,
              serialOrInvoice: input.warranty.serialOrInvoice?.trim() || undefined,
              amount: roundTo(input.amount, 2),
              currency: input.currency,
              notes: input.warranty.notes?.trim() || undefined,
              transactionId: targetId,
              createdAt: now,
            });
          }
          d.transactions.push({
            ...base,
            id: targetId,
            createdAt: now,
            warrantyId,
            hasReceipt: input.hasReceipt,
          });
        }
      });
      return targetId;
    },
    [mutate],
  );

  const setTransactionHasReceipt = useCallback(
    (id: string, hasReceipt: boolean) => {
      mutate((d) => {
        const tx = d.transactions.find((t) => t.id === id);
        if (tx) tx.hasReceipt = hasReceipt;
      });
    },
    [mutate],
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      void deleteReceipt(id);
      mutate((d) => {
        const target = d.transactions.find((t) => t.id === id);
        if (target?.warrantyId && Array.isArray(d.warranties)) {
          const w = d.warranties.find((item) => item.id === target.warrantyId);
          if (w && w.transactionId === id) w.transactionId = undefined;
        }
        d.transactions = d.transactions.filter((t) => t.id !== id);
      });
    },
    [mutate],
  );

  /* ------------------------------- Garantías y datos de pago ------------------------------- */

  const saveWarranty = useCallback(
    (input: WarrantyInput, id?: string): string => {
      const targetId = id ?? uid();
      const now = new Date().toISOString();
      mutate((d) => {
        if (!Array.isArray(d.warranties)) d.warranties = [];
        const clean: Omit<Warranty, 'id' | 'createdAt'> = {
          product: input.product.trim(),
          store: input.store?.trim() || undefined,
          purchaseDate: input.purchaseDate,
          months: input.months,
          expiresAt: input.expiresAt,
          serialOrInvoice: input.serialOrInvoice?.trim() || undefined,
          amount: input.amount && input.amount > 0 ? roundTo(input.amount, 2) : undefined,
          currency: input.currency || undefined,
          notes: input.notes?.trim() || undefined,
          transactionId: input.transactionId || undefined,
        };
        if (id) {
          const existing = d.warranties.find((w) => w.id === id);
          if (existing) Object.assign(existing, clean);
        } else {
          d.warranties.push({
            ...clean,
            id: targetId,
            createdAt: now,
          });
        }
      });
      return targetId;
    },
    [mutate],
  );

  const deleteWarranty = useCallback(
    (id: string) => {
      mutate((d) => {
        d.warranties = (d.warranties ?? []).filter((w) => w.id !== id);
        for (const t of d.transactions) {
          if (t.warrantyId === id) t.warrantyId = undefined;
        }
      });
    },
    [mutate],
  );

  const savePaymentProfile = useCallback(
    (input: PaymentProfileInput, id?: string): string => {
      const targetId = id ?? uid();
      mutate((d) => {
        if (!Array.isArray(d.settings.paymentProfiles)) d.settings.paymentProfiles = [];
        const clean: PaymentProfile = {
          id: targetId,
          label: input.label.trim(),
          bank: input.bank?.trim() || undefined,
          documentId: input.documentId?.trim() || undefined,
          phone: input.phone?.trim() || undefined,
          accountNumber: input.accountNumber?.trim() || undefined,
          extraNote: input.extraNote?.trim() || undefined,
        };
        if (id) {
          const existing = d.settings.paymentProfiles.find((p) => p.id === id);
          if (existing) Object.assign(existing, clean, { id: existing.id });
        } else {
          d.settings.paymentProfiles.push(clean);
        }
      });
      return targetId;
    },
    [mutate],
  );

  const deletePaymentProfile = useCallback(
    (id: string) => {
      mutate((d) => {
        d.settings.paymentProfiles = (d.settings.paymentProfiles ?? []).filter((p) => p.id !== id);
      });
    },
    [mutate],
  );

  /* ------------------------------- Categorías ------------------------------- */

  const saveCategory = useCallback(
    (input: CategoryInput, id?: string) => {
      mutate((d) => {
        if (id) {
          const cat = d.categories.find((c) => c.id === id);
          if (cat) Object.assign(cat, input);
        } else {
          d.categories.push({ ...input, id: uid() });
        }
      });
    },
    [mutate],
  );

  const deleteCategory = useCallback(
    (id: string): boolean => {
      const current = stateRef.current;
      if (!current) return false;
      const cat = current.categories.find((c) => c.id === id);
      if (!cat) return false;
      const sameType = current.categories.filter((c) => c.type === cat.type && c.id !== id);
      const fallback =
        sameType.find((c) => c.name.toLowerCase().startsWith('otros')) ?? sameType[0];
      if (!fallback) {
        toast('Necesitas al menos otra categoría de este tipo antes de eliminar esta.', 'error');
        return false;
      }
      mutate((d) => {
        for (const t of d.transactions) {
          if (t.categoryId === id) t.categoryId = fallback.id;
        }
        for (const r of d.recurring) {
          if (r.categoryId === id) r.categoryId = fallback.id;
        }
        const remapped: typeof d.budgets = [];
        for (const b of d.budgets) {
          if (b.categoryId !== id) {
            remapped.push(b);
          } else {
            const duplicate = d.budgets.some((x) => x.id !== id && x.categoryId === fallback.id);
            if (!duplicate) remapped.push({ ...b, categoryId: fallback.id });
          }
        }
        d.budgets = remapped;
        d.categories = d.categories.filter((c) => c.id !== id);
      });
      return true;
    },
    [mutate, toast],
  );

  /* ------------------------------- Presupuestos ------------------------------- */

  const saveBudget = useCallback(
    (input: BudgetInput, id?: string) => {
      mutate((d) => {
        if (id) {
          const b = d.budgets.find((x) => x.id === id);
          if (b) Object.assign(b, input);
        } else {
          const existing = d.budgets.find((x) => x.categoryId === input.categoryId);
          if (existing) Object.assign(existing, input);
          else d.budgets.push({ ...input, id: uid(), createdAt: new Date().toISOString() });
        }
      });
    },
    [mutate],
  );

  const deleteBudget = useCallback(
    (id: string) => {
      mutate((d) => {
        d.budgets = d.budgets.filter((b) => b.id !== id);
      });
    },
    [mutate],
  );

  /* ------------------------------- Metas ------------------------------- */

  const saveGoal = useCallback(
    (input: GoalInput, id?: string) => {
      mutate((d) => {
        if (id) {
          const g = d.goals.find((x) => x.id === id);
          if (g) Object.assign(g, input, { deadline: input.deadline || undefined });
        } else {
          d.goals.push({
            ...input,
            deadline: input.deadline || undefined,
            id: uid(),
            contributions: [],
            createdAt: new Date().toISOString(),
          });
        }
      });
    },
    [mutate],
  );

  const deleteGoal = useCallback(
    (id: string) => {
      mutate((d) => {
        d.goals = d.goals.filter((g) => g.id !== id);
      });
    },
    [mutate],
  );

  const addGoalContribution = useCallback(
    (goalId: string, input: GoalContributionInput): boolean => {
      const current = stateRef.current;
      if (!current) return false;
      const goal = current.goals.find((g) => g.id === goalId);
      if (!goal) return false;
      if (!(input.amount !== 0)) {
        toast('Escribe un monto distinto de cero.', 'error');
        return false;
      }
      const saved = goal.contributions.reduce((s, c) => s + c.amount, 0);
      if (saved + input.amount < -0.005) {
        toast('No puedes retirar más de lo que llevas ahorrado en esta meta.', 'error');
        return false;
      }
      mutate((d) => {
        const g = d.goals.find((x) => x.id === goalId);
        if (!g) return;
        g.contributions.push({
          id: uid(),
          amount: roundTo(input.amount, 2),
          date: input.date,
          note: input.note?.trim() || undefined,
        });
      });
      return true;
    },
    [mutate, toast],
  );

  /* ------------------------------- Deudas ------------------------------- */

  const saveDebt = useCallback(
    (input: DebtInput, id?: string) => {
      mutate((d) => {
        if (id) {
          const debt = d.debts.find((x) => x.id === id);
          if (debt)
            Object.assign(debt, input, {
              dueDate: input.dueDate || undefined,
              description: input.description?.trim() || undefined,
            });
        } else {
          d.debts.push({
            ...input,
            description: input.description?.trim() || undefined,
            dueDate: input.dueDate || undefined,
            id: uid(),
            payments: [],
            createdAt: new Date().toISOString(),
          });
        }
      });
    },
    [mutate],
  );

  const deleteDebt = useCallback(
    (id: string) => {
      mutate((d) => {
        d.debts = d.debts.filter((x) => x.id !== id);
      });
    },
    [mutate],
  );

  const addDebtPayment = useCallback(
    (debtId: string, input: DebtPaymentInput): boolean => {
      const current = stateRef.current;
      if (!current) return false;
      const debt = current.debts.find((x) => x.id === debtId);
      if (!debt) return false;
      const paid = debt.payments.reduce((s, p) => s + p.amount, 0);
      const remaining = Math.max(0, debt.amount - paid);
      if (!(input.amount > 0)) {
        toast('El monto debe ser mayor que cero.', 'error');
        return false;
      }
      if (input.amount > remaining + 0.005) {
        toast(
          `El monto no puede superar el saldo pendiente (${formatMoney(remaining, debt.currency, current.settings.currencies)}).`,
          'error',
        );
        return false;
      }
      if (input.accountId) {
        const acc = current.accounts.find((a) => a.id === input.accountId);
        if (!acc || acc.archived) {
          toast('La cuenta seleccionada no está disponible.', 'error');
          return false;
        }
      }
      mutate((d) => {
        const target = d.debts.find((x) => x.id === debtId);
        if (!target) return;
        const paymentId = uid();
        let transactionId: string | undefined;
        if (input.accountId) {
          const acc = d.accounts.find((a) => a.id === input.accountId);
          if (acc) {
            const txType: 'income' | 'expense' =
              target.type === 'receivable' ? 'income' : 'expense';
            const category =
              txType === 'income'
                ? (d.categories.find((c) => c.id === 'cat-collections') ??
                  d.categories.find(
                    (c) => c.type === 'income' && c.name.toLowerCase().includes('cobro'),
                  ) ??
                  d.categories.find((c) => c.type === 'income'))
                : (d.categories.find((c) => c.id === 'cat-debt') ??
                  d.categories.find(
                    (c) => c.type === 'expense' && c.name.toLowerCase().includes('deuda'),
                  ) ??
                  d.categories.find((c) => c.type === 'expense'));
            const converted = roundTo(
              convert(input.amount, target.currency, acc.currency, d.settings.currencies),
              2,
            );
            transactionId = uid();
            d.transactions.push({
              id: transactionId,
              type: txType,
              amount: converted > 0 ? converted : input.amount,
              currency: acc.currency,
              accountId: acc.id,
              categoryId: category?.id,
              date: input.date,
              note:
                input.note?.trim() ||
                (target.type === 'receivable'
                  ? `Cobro de ${target.person}`
                  : `Abono a ${target.person}`),
              createdAt: new Date().toISOString(),
              debtId: target.id,
            });
          }
        }
        target.payments.push({
          id: paymentId,
          amount: roundTo(input.amount, 2),
          date: input.date,
          note: input.note?.trim() || undefined,
          accountId: input.accountId,
          transactionId,
        });
      });
      return true;
    },
    [mutate, toast],
  );

  /* ------------------------------- Recurrentes ------------------------------- */

  const saveRecurring = useCallback(
    (input: RecurringInput, id?: string) => {
      const anchor =
        input.anchorDay ??
        (() => {
          const d = parseISO(input.nextDate);
          return Number.isNaN(d.getTime()) ? new Date().getDate() : d.getDate();
        })();
      mutate((d) => {
        if (id) {
          const r = d.recurring.find((x) => x.id === id);
          if (r)
            Object.assign(r, input, {
              anchorDay: anchor,
              domain: input.domain?.trim() || undefined,
              note: input.note?.trim() || undefined,
            });
        } else {
          d.recurring.push({
            ...input,
            domain: input.domain?.trim() || undefined,
            note: input.note?.trim() || undefined,
            anchorDay: anchor,
            id: uid(),
            createdAt: new Date().toISOString(),
          });
        }
      });
    },
    [mutate],
  );

  const deleteRecurring = useCallback(
    (id: string) => {
      mutate((d) => {
        d.recurring = d.recurring.filter((r) => r.id !== id);
      });
    },
    [mutate],
  );

  const postRecurring = useCallback(
    (id: string): boolean => {
      const current = stateRef.current;
      if (!current) return false;
      const rec = current.recurring.find((r) => r.id === id);
      if (!rec) return false;
      const acc = current.accounts.find((a) => a.id === rec.accountId);
      if (!acc || acc.archived) {
        toast('La cuenta de este recurrente no está disponible.', 'error');
        return false;
      }
      const today = todayISO();
      const txDate = rec.nextDate <= today ? rec.nextDate : today;
      mutate((d) => {
        const r = d.recurring.find((x) => x.id === id);
        if (!r) return;
        d.transactions.push({
          id: uid(),
          type: r.type,
          amount: r.amount,
          currency: r.currency,
          accountId: r.accountId,
          categoryId: r.categoryId,
          date: txDate,
          note: r.note?.trim() || r.name,
          createdAt: new Date().toISOString(),
          recurringId: r.id,
        });
        r.nextDate = advanceRecurringDate(r.nextDate, r.frequency, r.anchorDay);
      });
      toast(`"${rec.name}" registrado.`, 'success');
      return true;
    },
    [mutate, toast],
  );

  const setRecurringActive = useCallback(
    (id: string, active: boolean) => {
      mutate((d) => {
        const r = d.recurring.find((x) => x.id === id);
        if (r) r.active = active;
      });
    },
    [mutate],
  );

  /* ------------------------------- Listas de compras ------------------------------- */

  const saveShoppingList = useCallback(
    (input: ShoppingListInput, id?: string): string => {
      const targetId = id ?? uid();
      const now = new Date().toISOString();
      mutate((d) => {
        if (!Array.isArray(d.shoppingLists)) d.shoppingLists = [];
        if (id) {
          const list = d.shoppingLists.find((l) => l.id === id);
          if (list) {
            list.name = input.name.trim();
            list.currency = input.currency;
            list.budget = input.budget && input.budget > 0 ? roundTo(input.budget, 2) : undefined;
            list.updatedAt = now;
          }
        } else {
          d.shoppingLists.push({
            id: targetId,
            name: input.name.trim(),
            currency: input.currency,
            budget: input.budget && input.budget > 0 ? roundTo(input.budget, 2) : undefined,
            items: [],
            createdAt: now,
            updatedAt: now,
          });
        }
      });
      return targetId;
    },
    [mutate],
  );

  const deleteShoppingList = useCallback(
    (id: string) => {
      mutate((d) => {
        d.shoppingLists = (d.shoppingLists ?? []).filter((l) => l.id !== id);
      });
    },
    [mutate],
  );

  const addShoppingItem = useCallback(
    (listId: string, input: ShoppingItemInput) => {
      const now = new Date().toISOString();
      mutate((d) => {
        const list = (d.shoppingLists ?? []).find((l) => l.id === listId);
        if (!list) return;
        list.items.push({
          id: uid(),
          name: input.name.trim(),
          qty: input.qty > 0 ? roundTo(input.qty, 3) : 1,
          unit: input.unit?.trim() || undefined,
          price: input.price >= 0 ? roundTo(input.price, 2) : 0,
          checked: false,
        });
        list.updatedAt = now;
      });
    },
    [mutate],
  );

  const updateShoppingItem = useCallback(
    (listId: string, itemId: string, patch: Partial<ShoppingItemInput & { checked: boolean }>) => {
      const now = new Date().toISOString();
      mutate((d) => {
        const list = (d.shoppingLists ?? []).find((l) => l.id === listId);
        const item = list?.items.find((i) => i.id === itemId);
        if (!list || !item) return;
        if (patch.name !== undefined) item.name = patch.name.trim() || item.name;
        if (patch.qty !== undefined) item.qty = patch.qty > 0 ? roundTo(patch.qty, 3) : 1;
        if (patch.unit !== undefined) item.unit = patch.unit.trim() || undefined;
        if (patch.price !== undefined) item.price = patch.price >= 0 ? roundTo(patch.price, 2) : 0;
        if (patch.checked !== undefined) item.checked = patch.checked;
        list.updatedAt = now;
      });
    },
    [mutate],
  );

  const toggleShoppingItem = useCallback(
    (listId: string, itemId: string) => {
      const now = new Date().toISOString();
      mutate((d) => {
        const list = (d.shoppingLists ?? []).find((l) => l.id === listId);
        const item = list?.items.find((i) => i.id === itemId);
        if (!list || !item) return;
        item.checked = !item.checked;
        list.updatedAt = now;
      });
    },
    [mutate],
  );

  const deleteShoppingItem = useCallback(
    (listId: string, itemId: string) => {
      const now = new Date().toISOString();
      mutate((d) => {
        const list = (d.shoppingLists ?? []).find((l) => l.id === listId);
        if (!list) return;
        list.items = list.items.filter((i) => i.id !== itemId);
        list.updatedAt = now;
      });
    },
    [mutate],
  );

  const clearCheckedShoppingItems = useCallback(
    (listId: string) => {
      const now = new Date().toISOString();
      mutate((d) => {
        const list = (d.shoppingLists ?? []).find((l) => l.id === listId);
        if (!list) return;
        list.items = list.items.filter((i) => !i.checked);
        list.updatedAt = now;
      });
    },
    [mutate],
  );

  const checkoutShoppingList = useCallback(
    (listId: string, accountId: string, categoryId?: string): boolean => {
      const current = stateRef.current;
      if (!current) return false;
      const list = (current.shoppingLists ?? []).find((l) => l.id === listId);
      const acc = current.accounts.find((a) => a.id === accountId && !a.archived);
      if (!list || !acc) {
        toast('Selecciona una cuenta válida para registrar el egreso.', 'error');
        return false;
      }
      const checkedItems = list.items.filter((i) => i.checked);
      const targetItems = checkedItems.length > 0 ? checkedItems : list.items;
      const rawTotal = roundTo(
        targetItems.reduce((sum, item) => sum + item.qty * item.price, 0),
        2,
      );
      if (!(rawTotal > 0)) {
        toast('Agrega precios mayores a cero para registrar el egreso.', 'error');
        return false;
      }
      const converted = roundTo(
        convert(rawTotal, list.currency, acc.currency, current.settings.currencies),
        2,
      );
      const fallbackCat =
        current.categories.find((c) => c.id === categoryId) ??
        current.categories.find((c) => c.id === 'cat-food') ??
        current.categories.find((c) => c.type === 'expense');

      mutate((d) => {
        d.transactions.push({
          id: uid(),
          type: 'expense',
          amount: converted > 0 ? converted : rawTotal,
          currency: acc.currency,
          accountId: acc.id,
          categoryId: fallbackCat?.id,
          date: todayISO(),
          note: `${list.name} (${targetItems.length} ítem${targetItems.length === 1 ? '' : 's'})`,
          createdAt: new Date().toISOString(),
        });
      });
      toast(
        `Egreso registrado (${formatMoney(converted > 0 ? converted : rawTotal, acc.currency, current.settings.currencies)}).`,
        'success',
      );
      return true;
    },
    [mutate, toast],
  );

  /* ------------------------------- Cashea ------------------------------- */

  const updateCasheaSettings = useCallback(
    (patch: Partial<Pick<CasheaData, 'creditLimit' | 'level'>>) => {
      mutate((d) => {
        if (!d.cashea) d.cashea = { creditLimit: 0, purchases: [] };
        if (patch.creditLimit !== undefined) {
          d.cashea.creditLimit = patch.creditLimit > 0 ? roundTo(patch.creditLimit, 2) : 0;
        }
        if (patch.level !== undefined) {
          d.cashea.level = patch.level.trim() || undefined;
        }
      });
    },
    [mutate],
  );

  const saveCasheaPurchase = useCallback(
    (input: CasheaPurchaseInput, id?: string): string => {
      const targetId = id ?? uid();
      const now = new Date().toISOString();
      mutate((d) => {
        if (!d.cashea) d.cashea = { creditLimit: 0, purchases: [] };
        if (id) {
          const existing = d.cashea.purchases.find((p) => p.id === id);
          if (existing) {
            existing.store = input.store.trim();
            existing.description = input.description?.trim() || undefined;
            existing.currency = input.currency;
            existing.totalAmount = roundTo(input.totalAmount, 2);
            existing.initialAmount = roundTo(input.initialAmount, 2);
            existing.initialPaid = input.initialPaid;
            existing.purchaseDate = input.purchaseDate;
            existing.installmentCount = input.installmentCount;
            existing.installments = input.installments;
            existing.categoryId = input.categoryId || undefined;
          }
          return;
        }

        let initialTransactionId: string | undefined;
        if (input.initialPaid && input.initialAmount > 0 && input.initialAccountId) {
          const acc = d.accounts.find((a) => a.id === input.initialAccountId && !a.archived);
          if (acc) {
            const converted = roundTo(
              convert(input.initialAmount, input.currency, acc.currency, d.settings.currencies),
              2,
            );
            const fallbackCat =
              d.categories.find((c) => c.id === input.categoryId) ??
              d.categories.find((c) => c.id === 'cat-shopping') ??
              d.categories.find((c) => c.type === 'expense');
            initialTransactionId = uid();
            d.transactions.push({
              id: initialTransactionId,
              type: 'expense',
              amount: converted > 0 ? converted : roundTo(input.initialAmount, 2),
              currency: acc.currency,
              accountId: acc.id,
              categoryId: fallbackCat?.id,
              date: input.purchaseDate,
              note: `Inicial Cashea · ${input.store.trim()}`,
              createdAt: now,
              casheaPurchaseId: targetId,
            });
          }
        }

        d.cashea.purchases.push({
          id: targetId,
          store: input.store.trim(),
          description: input.description?.trim() || undefined,
          currency: input.currency,
          totalAmount: roundTo(input.totalAmount, 2),
          initialAmount: roundTo(input.initialAmount, 2),
          initialPaid: input.initialPaid,
          initialAccountId: input.initialAccountId || undefined,
          initialTransactionId,
          purchaseDate: input.purchaseDate,
          installmentCount: input.installmentCount,
          installments: input.installments,
          categoryId: input.categoryId || undefined,
          createdAt: now,
        });
      });
      return targetId;
    },
    [mutate],
  );

  const deleteCasheaPurchase = useCallback(
    (id: string) => {
      mutate((d) => {
        if (!d.cashea) return;
        d.cashea.purchases = d.cashea.purchases.filter((p) => p.id !== id);
      });
    },
    [mutate],
  );

  const payCasheaInstallments = useCallback(
    (purchaseId: string, installmentIds: string[], input: CasheaInstallmentPayInput): boolean => {
      const current = stateRef.current;
      if (!current?.cashea) return false;
      const purchase = current.cashea.purchases.find((p) => p.id === purchaseId);
      if (!purchase) return false;

      const selected = purchase.installments.filter(
        (i) => installmentIds.includes(i.id) && !i.paid,
      );
      if (selected.length === 0) return false;

      if (input.accountId) {
        const acc = current.accounts.find((a) => a.id === input.accountId);
        if (!acc || acc.archived) {
          toast('La cuenta seleccionada no está disponible.', 'error');
          return false;
        }
      }

      const totalPurchaseAmount = roundTo(
        selected.reduce((sum, item) => sum + item.amount, 0),
        2,
      );

      mutate((d) => {
        const target = d.cashea?.purchases.find((p) => p.id === purchaseId);
        if (!target) return;
        const targets = target.installments.filter((i) => installmentIds.includes(i.id) && !i.paid);
        if (targets.length === 0) return;

        let transactionId: string | undefined;
        let totalAccountAmount: number | undefined;
        let accountCurrency: string | undefined;

        if (input.accountId) {
          const acc = d.accounts.find((a) => a.id === input.accountId);
          if (acc) {
            const converted = roundTo(
              convert(totalPurchaseAmount, target.currency, acc.currency, d.settings.currencies),
              2,
            );
            const finalAmount =
              input.customAccountAmount && input.customAccountAmount > 0
                ? roundTo(input.customAccountAmount, 2)
                : converted > 0
                  ? converted
                  : totalPurchaseAmount;
            totalAccountAmount = finalAmount;
            accountCurrency = acc.currency;

            const category =
              d.categories.find((c) => c.id === target.categoryId) ??
              d.categories.find((c) => c.id === 'cat-debt') ??
              d.categories.find((c) => c.id === 'cat-shopping') ??
              d.categories.find((c) => c.type === 'expense');

            const nums = targets.map((t) => t.number).join(', ');
            const cuotaLabel =
              targets.length === 1
                ? `Cuota ${targets[0].number}/${target.installmentCount}`
                : `Cuotas ${nums}/${target.installmentCount}`;

            transactionId = uid();
            d.transactions.push({
              id: transactionId,
              type: 'expense',
              amount: finalAmount,
              currency: acc.currency,
              accountId: acc.id,
              categoryId: category?.id,
              date: input.paidDate,
              note: input.note?.trim() || `${cuotaLabel} Cashea · ${target.store}`,
              createdAt: new Date().toISOString(),
              casheaPurchaseId: target.id,
            });
          }
        }

        for (const inst of targets) {
          inst.paid = true;
          inst.paidDate = input.paidDate;
          inst.accountId = input.accountId || undefined;
          inst.accountCurrency = accountCurrency;
          inst.accountAmount =
            totalAccountAmount !== undefined && totalPurchaseAmount > 0
              ? roundTo((inst.amount / totalPurchaseAmount) * totalAccountAmount, 2)
              : undefined;
          inst.transactionId = transactionId;
          inst.note = input.note?.trim() || undefined;
        }
      });

      return true;
    },
    [mutate, toast],
  );

  const unpayCasheaInstallment = useCallback(
    (purchaseId: string, installmentId: string) => {
      mutate((d) => {
        const target = d.cashea?.purchases.find((p) => p.id === purchaseId);
        const inst = target?.installments.find((i) => i.id === installmentId);
        if (!inst) return;
        inst.paid = false;
        inst.paidDate = undefined;
        inst.accountId = undefined;
        inst.accountAmount = undefined;
        inst.accountCurrency = undefined;
        inst.transactionId = undefined;
        inst.note = undefined;
      });
    },
    [mutate],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      loading,
      theme,
      setTheme,
      toasts,
      toast,
      dismissToast,
      cloudEnabled,
      user,
      syncStatus,
      syncError,
      lastSyncedAt,
      cloudLoadError,
      authReady,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      syncNow,
      retryLoad,
      completeOnboarding,
      resetAll,
      loadDemo,
      importState,
      updateProfile,
      updateSettings,
      setHideBalances,
      refreshRates,
      addCurrency,
      updateCurrency,
      removeCurrency,
      saveAccount,
      deleteAccount,
      setAccountArchived,
      saveTransaction,
      deleteTransaction,
      setTransactionHasReceipt,
      saveWarranty,
      deleteWarranty,
      savePaymentProfile,
      deletePaymentProfile,
      saveCategory,
      deleteCategory,
      saveBudget,
      deleteBudget,
      saveGoal,
      deleteGoal,
      addGoalContribution,
      saveDebt,
      deleteDebt,
      addDebtPayment,
      saveRecurring,
      deleteRecurring,
      postRecurring,
      setRecurringActive,
      saveShoppingList,
      deleteShoppingList,
      addShoppingItem,
      updateShoppingItem,
      toggleShoppingItem,
      deleteShoppingItem,
      clearCheckedShoppingItems,
      checkoutShoppingList,
      updateCasheaSettings,
      saveCasheaPurchase,
      deleteCasheaPurchase,
      payCasheaInstallments,
      unpayCasheaInstallment,
    }),
    [
      state,
      loading,
      theme,
      setTheme,
      toasts,
      toast,
      dismissToast,
      user,
      syncStatus,
      syncError,
      lastSyncedAt,
      cloudLoadError,
      authReady,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      syncNow,
      retryLoad,
      completeOnboarding,
      resetAll,
      loadDemo,
      importState,
      updateProfile,
      updateSettings,
      setHideBalances,
      refreshRates,
      addCurrency,
      updateCurrency,
      removeCurrency,
      saveAccount,
      deleteAccount,
      setAccountArchived,
      saveTransaction,
      deleteTransaction,
      setTransactionHasReceipt,
      saveWarranty,
      deleteWarranty,
      savePaymentProfile,
      deletePaymentProfile,
      saveCategory,
      deleteCategory,
      saveBudget,
      deleteBudget,
      saveGoal,
      deleteGoal,
      addGoalContribution,
      saveDebt,
      deleteDebt,
      addDebtPayment,
      saveRecurring,
      deleteRecurring,
      postRecurring,
      setRecurringActive,
      saveShoppingList,
      deleteShoppingList,
      addShoppingItem,
      updateShoppingItem,
      toggleShoppingItem,
      deleteShoppingItem,
      clearCheckedShoppingItems,
      checkoutShoppingList,
      updateCasheaSettings,
      saveCasheaPurchase,
      deleteCasheaPurchase,
      payCasheaInstallments,
      unpayCasheaInstallment,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de <AppProvider>.');
  return ctx;
}
