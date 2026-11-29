import { createContext, useContext, useState, useEffect, useCallback, ReactNode, useMemo } from 'react';
import { useSession } from './supabase-auth';
import { useChurch } from './church-context';
import { supabase } from './supabase-auth';
import { createChurchAppDataService } from './app-data';
import { getDefaultViewForUserRole, mapSupabaseUserToAppUser } from './app-user';
import { createPersistenceService } from './persistence';
import { countUnread } from './notification-service';
import { AppView } from '../../types';
import { ROUTES } from './router';
import { User, UserRole, Member, Transaction, ChurchEvent, Budget, RecurringExpense, CommunicationLog, Group, AppNotification, AuditLog, Toast } from '../../types';
import { createToastRecord } from './view-routing';
import { clearTenantScopedData } from './tenant-data-state';

const appDataService = createChurchAppDataService(supabase);
const persistence = createPersistenceService(supabase);

const isTitheIncome = (transaction: Transaction) =>
  transaction.type === 'Tithe' && transaction.category === 'Income';

const updateTitheCache = (current: Transaction[], transaction: Transaction) =>
  [...current.filter(item => item.id !== transaction.id), ...(isTitheIncome(transaction) ? [transaction] : [])]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

type LoadingState = 'idle' | 'auth-loading' | 'data-loading' | 'ready' | 'error';

interface AppState {
  loading: LoadingState;
  currentUser: User | null;
  members: Member[];
  allMembers: Member[];
  transactions: Transaction[];
  dashboardTransactions: Transaction[];
  lifetimeTitheTransactions: Transaction[];
  events: ChurchEvent[];
  budgets: Budget[];
  recurringExpenses: RecurringExpense[];
  communications: CommunicationLog[];
  groups: Group[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
  toasts: Toast[];
  dataError: string | null;
  viewingPlatform: boolean;
  viewingChurch: boolean;
}

interface AppActions {
  addToast: (message: string, type?: Toast['type']) => void;
  createAudit: (action: string, module: AppView, severity?: AuditLog['severity']) => Promise<void>;
  handleLogin: (u: User) => void;
  handleAddMember: (m: Member) => Promise<void>;
  handleAddMembersBulk: (items: Member[]) => Promise<void>;
  handleUpdateMember: (m: Member) => Promise<void>;
  handleDeleteMember: (id: string) => Promise<void>;
  handleAddEvent: (e: ChurchEvent) => Promise<void>;
  handleUpdateEvent: (e: ChurchEvent) => Promise<void>;
  handleDeleteEvent: (id: string) => Promise<void>;
  handleUpdateAttendance: (eventId: string, memberIds: string[]) => Promise<void>;
  handleAddTransaction: (t: Transaction) => Promise<void>;
  handleUpdateTransaction: (t: Transaction) => Promise<void>;
  handleDeleteTransaction: (id: string) => Promise<void>;
  handleSetBudget: (b: Budget) => Promise<void>;
  handleAddRecurring: (r: RecurringExpense) => Promise<void>;
  handleSendBroadcast: (log: CommunicationLog) => Promise<void>;
  handleMarkNotificationRead: (id: string) => Promise<void>;
  handleMarkAllNotificationsRead: () => Promise<void>;
  handleDeleteNotification: (id: string) => Promise<void>;
  handleSelectChurch: (id: string | null) => void;
  handleAddGroup: (g: Group) => Promise<void>;
  handleUpdateGroup: (g: Group) => Promise<void>;
  handleDeleteGroup: (id: string) => Promise<void>;
  requireChurchId: () => string;
  refreshData: () => Promise<void>;
}

type AppContextValue = AppState & AppActions;

const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { user: supabaseUser, isAuthenticated, isLoading: authLoading } = useSession();
  const { activeChurchId, setActiveChurchId, fetchChurches, churches } = useChurch();

  const [state, setState] = useState<AppState>({
    loading: 'auth-loading',
    currentUser: null,
    members: [],
    allMembers: [],
    transactions: [],
    dashboardTransactions: [],
    lifetimeTitheTransactions: [],
    events: [],
    budgets: [],
    recurringExpenses: [],
    communications: [],
    groups: [],
    auditLogs: [],
    notifications: [],
    toasts: [],
    dataError: null,
    viewingPlatform: false,
    viewingChurch: false,
  });

  const isPlatformSession = useMemo(() => 
    state.currentUser?.role === UserRole.SUPER_ADMIN && !state.viewingChurch, 
    [state.currentUser?.role, state.viewingChurch]
  );
  
  const churchId = useMemo(() => 
    isPlatformSession ? null : activeChurchId ?? state.currentUser?.churchId ?? null, 
    [isPlatformSession, activeChurchId, state.currentUser]
  );

  const addToast = useCallback((message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    setState(prev => ({
      ...prev,
      toasts: [...prev.toasts, createToastRecord(id, message, type)],
    }));
    setTimeout(() => {
      setState(prev => ({ ...prev, toasts: prev.toasts.filter(t => t.id !== id) }));
    }, 4000);
  }, []);

  const writeAudit = useCallback(async (
    actor: User,
    action: string,
    module: AppView,
    severity: AuditLog['severity'] = 'INFO',
    scopedChurchId = churchId ?? actor.churchId,
  ) => {
    if (!scopedChurchId) {
      if (actor.role === UserRole.SUPER_ADMIN) return;
      console.warn('Skipped audit log without church scope:', { action, module });
      return;
    }

    try {
      const saved = await appDataService.createAuditLog({
        userId: actor.id,
        userName: actor.name,
        action,
        module,
        severity,
        churchId: scopedChurchId,
      });
      setState(prev => ({ ...prev, auditLogs: [saved, ...prev.auditLogs] }));
    } catch (error) {
      console.error('Failed to create audit log:', error);
      addToast('Failed to log action', 'error');
    }
  }, [churchId, addToast]);

  const createAudit = useCallback(async (action: string, module: AppView, severity: AuditLog['severity'] = 'INFO') => {
    if (!state.currentUser) return;
    await writeAudit(state.currentUser, action, module, severity);
  }, [state.currentUser, writeAudit]);

  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated && supabaseUser) {
      void fetchChurches();
      const nextUser = mapSupabaseUserToAppUser(supabaseUser);
      setState(prev => {
        // Active-church changes also retrigger this effect. Preserve an explicit
        // superadmin workspace selection for the same authenticated user.
        const isNewSession = prev.currentUser?.id !== nextUser.id;
        const newViewingPlatform = nextUser.role === UserRole.SUPER_ADMIN
          ? (isNewSession || !activeChurchId)
          : false;
        const newViewingChurch = nextUser.role === UserRole.SUPER_ADMIN
          ? (!isNewSession && !!activeChurchId)
          : !!(activeChurchId ?? nextUser.churchId);
        
        // Only update if values actually changed
        if (prev.currentUser?.id === nextUser.id && 
            prev.viewingPlatform === newViewingPlatform && 
            prev.viewingChurch === newViewingChurch) {
          return prev;
        }
        
        return {
          ...prev,
          currentUser: nextUser,
          viewingPlatform: newViewingPlatform,
          viewingChurch: newViewingChurch,
        };
      });
      if (nextUser.role !== UserRole.SUPER_ADMIN && !activeChurchId && nextUser.churchId) {
        setActiveChurchId(nextUser.churchId);
      }
    } else if (!isAuthenticated) {
      setState(prev => ({ ...prev, currentUser: null, loading: 'ready' }));
    }
  }, [authLoading, isAuthenticated, supabaseUser, activeChurchId, setActiveChurchId, fetchChurches]);

  useEffect(() => {
    const resetTenantData = (loading: LoadingState) => {
      setState(prev => ({
        ...clearTenantScopedData(prev),
        loading,
        dataError: null,
      }));
    };

    // Clear the previous workspace's records immediately on logout, platform
    // transitions, tenant changes, and user changes. Never leave old-tenant
    // data visible while the next tenant's requests are resolving.
    if (!isAuthenticated || isPlatformSession || !churchId) {
      resetTenantData('ready');
      return;
    }

    resetTenantData('data-loading');
    const controller = new AbortController();
    const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    
    Promise.all([
      appDataService.loadAllChurchAppData(churchId, controller.signal),
      appDataService.loadDashboardTransactions(churchId, dateKey(start), dateKey(end), controller.signal),
      appDataService.loadLifetimeTitheTransactions(churchId, controller.signal),
    ])
      .then(([data, dashboardTransactions, lifetimeTitheTransactions]) => {
        if (!controller.signal.aborted) {
          setState(prev => ({
            ...prev,
            ...data,
            allMembers: data.members,
            transactions: data.transactions,
            dashboardTransactions,
            lifetimeTitheTransactions,
            loading: 'ready',
            dataError: null,
          }));
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setState(prev => ({ ...prev, loading: 'error', dataError: err.message }));
        }
      });
    return () => controller.abort();
  }, [isAuthenticated, churchId, isPlatformSession, supabaseUser?.id]);

  const handleLogin = useCallback((_u: User) => {
    addToast(`Logged in successfully as ${_u.name}`);
    void writeAudit(_u, 'Login success', 'DASHBOARD');
  }, [addToast, writeAudit]);

  const requireChurchId = useCallback(() => {
    if (!churchId) throw new Error('Select a church before making changes.');
    return churchId;
  }, [churchId]);

  const actions: AppActions = {
    addToast,
    createAudit,
    handleLogin,

    handleAddMember: async (m) => {
      const saved = await persistence.createMember(m, requireChurchId());
      setState(prev => ({ ...prev, members: [saved, ...prev.members], allMembers: [saved, ...prev.allMembers] }));
      addToast('Member added');
      createAudit('Added member', 'MEMBERS');
    },
    handleAddMembersBulk: async (items) => {
      const saved = await persistence.createMembers(items, requireChurchId());
      setState(prev => ({ ...prev, members: [...saved, ...prev.members], allMembers: [...saved, ...prev.allMembers] }));
      addToast(`Imported ${saved.length} members`);
      createAudit(`Bulk imported ${saved.length} members`, 'MEMBERS');
    },
    handleUpdateMember: async (m) => {
      const saved = await persistence.updateMember(m, requireChurchId());
      setState(prev => ({ ...prev, members: prev.members.map(x => x.id === saved.id ? saved : x), allMembers: prev.allMembers.map(x => x.id === saved.id ? saved : x) }));
      addToast('Member updated');
      createAudit(`Updated member ${m.firstName} ${m.lastName}`, 'MEMBERS');
    },
    handleDeleteMember: async (id) => {
      await persistence.deleteMember(id, requireChurchId());
      setState(prev => ({ ...prev, members: prev.members.filter(m => m.id !== id), allMembers: prev.allMembers.filter(m => m.id !== id) }));
      addToast('Member removed');
      createAudit('Deleted member', 'MEMBERS');
    },
    handleAddEvent: async (e) => {
      const saved = await persistence.createEvent(e, requireChurchId());
      setState(prev => ({ ...prev, events: [saved, ...prev.events] }));
      addToast('Event created');
      createAudit('Created event', 'EVENTS');
    },
    handleUpdateEvent: async (e) => {
      const saved = await persistence.updateEvent(e, requireChurchId());
      setState(prev => ({ ...prev, events: prev.events.map(x => x.id === saved.id ? saved : x) }));
      addToast('Event updated');
      createAudit('Updated event', 'EVENTS');
    },
    handleDeleteEvent: async (id) => {
      await persistence.deleteEvent(id, requireChurchId());
      setState(prev => ({ ...prev, events: prev.events.filter(e => e.id !== id) }));
      addToast('Event deleted');
      createAudit('Deleted event', 'EVENTS');
    },
    handleUpdateAttendance: async (eventId, memberIds) => {
      await persistence.replaceEventAttendance(eventId, memberIds, requireChurchId());
      setState(prev => ({ ...prev, events: prev.events.map(x => x.id === eventId ? { ...x, attendance: memberIds } : x) }));
      addToast('Attendance saved');
      createAudit('Updated attendance', 'EVENTS');
    },
    handleAddTransaction: async (t) => {
      const saved = await persistence.createTransaction(t, requireChurchId());
      setState(prev => ({
        ...prev,
        transactions: [saved, ...prev.transactions.filter(item => item.id !== saved.id)],
        lifetimeTitheTransactions: updateTitheCache(prev.lifetimeTitheTransactions, saved),
      }));
      addToast('Transaction added');
      createAudit(`Added ${t.type}`, 'FINANCE');
    },
    handleUpdateTransaction: async (t) => {
      const saved = await persistence.updateTransaction(t, requireChurchId());
      setState(prev => ({
        ...prev,
        transactions: prev.transactions.map(x => x.id === saved.id ? saved : x),
        lifetimeTitheTransactions: updateTitheCache(prev.lifetimeTitheTransactions, saved),
      }));
      addToast('Transaction updated');
      createAudit(`Updated ${t.type}`, 'FINANCE');
    },
    handleDeleteTransaction: async (id) => {
      await persistence.deleteTransaction(id, requireChurchId());
      setState(prev => ({
        ...prev,
        transactions: prev.transactions.filter(t => t.id !== id),
        lifetimeTitheTransactions: prev.lifetimeTitheTransactions.filter(t => t.id !== id),
      }));
      addToast('Transaction removed');
      createAudit('Deleted transaction', 'FINANCE');
    },
    handleSetBudget: async (b) => {
      const exists = state.budgets.some(x => x.id === b.id);
      const saved = exists
        ? await persistence.updateBudget(b, requireChurchId())
        : await persistence.createBudget(b, requireChurchId());
      setState(prev => ({ ...prev, budgets: exists ? prev.budgets.map(x => x.id === saved.id ? saved : x) : [...prev.budgets, saved] }));
      addToast('Budget saved');
      createAudit('Updated budget', 'FINANCE');
    },
    handleAddRecurring: async (r) => {
      const saved = await persistence.createRecurringExpense(r, requireChurchId());
      setState(prev => ({ ...prev, recurringExpenses: [...prev.recurringExpenses, saved] }));
      addToast('Recurring expense created');
      createAudit('Created recurring expense', 'FINANCE');
    },
    handleAddGroup: async (g) => {
      const saved = await persistence.createGroup(g, requireChurchId());
      setState(prev => ({ ...prev, groups: [...prev.groups, saved] }));
      addToast('Group created');
      createAudit('Created group', 'GROUPS');
    },
    handleUpdateGroup: async (g) => {
      const saved = await persistence.updateGroup(g, requireChurchId());
      setState(prev => ({ ...prev, groups: prev.groups.map(x => x.id === saved.id ? saved : x) }));
      addToast('Group updated');
      createAudit('Updated group', 'GROUPS');
    },
    handleDeleteGroup: async (id) => {
      await persistence.deleteGroup(id, requireChurchId());
      setState(prev => ({ ...prev, groups: prev.groups.filter(g => g.id !== id) }));
      addToast('Group deleted');
      createAudit('Deleted group', 'GROUPS');
    },
    handleSendBroadcast: async (log) => {
      const saved = await persistence.createCommunication(log, requireChurchId());
      setState(prev => ({ ...prev, communications: [saved, ...prev.communications] }));
      addToast('Broadcast sent');
      createAudit(`Sent ${log.type} broadcast`, 'COMMUNICATION');
    },
    handleMarkNotificationRead: async (id) => {
      const saved = await persistence.updateNotificationRead(id, true, requireChurchId());
      setState(prev => ({ ...prev, notifications: prev.notifications.map(n => n.id === saved.id ? saved : n) }));
    },
    handleMarkAllNotificationsRead: async () => {
      await persistence.markAllNotificationsRead(requireChurchId());
      setState(prev => ({ ...prev, notifications: prev.notifications.map(n => ({ ...n, read: true })) }));
    },
    handleDeleteNotification: async (id) => {
      await persistence.deleteNotification(id, requireChurchId());
      setState(prev => ({ ...prev, notifications: prev.notifications.filter(n => n.id !== id) }));
    },
    handleSelectChurch: (id) => {
      const actor = state.currentUser;
      if (actor?.role !== UserRole.SUPER_ADMIN) {
        addToast('Only a platform owner can open a client workspace.', 'error');
        return;
      }
      const selectedChurch = id
        ? churches.find(church => church.id === id && ['active', 'trialing', 'onboarding'].includes(church.status))
        : null;
      if (id && !selectedChurch) {
        addToast('Select an available client from the tenant registry.', 'error');
        return;
      }
      if (id && selectedChurch) {
        setActiveChurchId(id);
        setState(prev => ({
          ...prev,
          viewingPlatform: false,
          viewingChurch: true,
          loading: 'data-loading',
          dataError: null,
          members: [],
          transactions: [],
          dashboardTransactions: [],
          lifetimeTitheTransactions: [],
          events: [],
          budgets: [],
          recurringExpenses: [],
          communications: [],
          groups: [],
          auditLogs: [],
          notifications: [],
        }));
        addToast(`Loading ${selectedChurch.name} workspace…`);
        const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        const today = new Date();
        const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
        const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        void Promise.all([
          appDataService.loadAllChurchAppData(id),
          appDataService.loadDashboardTransactions(id, dateKey(start), dateKey(end)),
          appDataService.loadLifetimeTitheTransactions(id),
        ])
          .then(([data, dashboardTransactions, lifetimeTitheTransactions]) => {
            setState(prev => prev.currentUser?.role === UserRole.SUPER_ADMIN && prev.viewingChurch
              ? { ...prev, ...data, allMembers: data.members, transactions: data.transactions, dashboardTransactions, lifetimeTitheTransactions, loading: 'ready', dataError: null }
              : prev);
          })
          .catch(error => {
            const message = error instanceof Error ? error.message : 'Unable to load the client workspace.';
            console.error('Failed to load superadmin client workspace:', error);
            setState(prev => prev.currentUser?.role === UserRole.SUPER_ADMIN && prev.viewingChurch
              ? { ...prev, loading: 'error', dataError: message }
              : prev);
            addToast(`Client workspace failed to load: ${message}`, 'error');
          });
        void writeAudit(actor, `Opened client workspace ${id}`, 'PLATFORM_DASHBOARD', 'WARN', id);
      } else {
        setActiveChurchId(null);
        setState(prev => ({
          ...prev,
          viewingPlatform: true,
          viewingChurch: false,
          loading: 'ready',
          dataError: null,
          members: [],
          transactions: [],
          dashboardTransactions: [],
          lifetimeTitheTransactions: [],
          events: [],
          budgets: [],
          recurringExpenses: [],
          communications: [],
          groups: [],
          auditLogs: [],
          notifications: [],
        }));
        addToast('Returned to platform owner dashboard');
      }
    },
    requireChurchId,
    refreshData: async () => {
      if (isPlatformSession || !isAuthenticated) return;
      setState(prev => ({ ...prev, loading: 'data-loading', dataError: null }));
      const scopedChurchId = churchId || '';
      const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const today = new Date();
      const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
      const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const [data, dashboardTransactions, lifetimeTitheTransactions] = await Promise.all([
        appDataService.loadAllChurchAppData(scopedChurchId),
        appDataService.loadDashboardTransactions(scopedChurchId, dateKey(start), dateKey(end)),
        appDataService.loadLifetimeTitheTransactions(scopedChurchId),
      ]);
      setState(prev => ({
        ...prev,
        ...data,
        allMembers: data.members,
        transactions: data.transactions,
        dashboardTransactions,
        lifetimeTitheTransactions,
        loading: 'ready',
        dataError: null,
      }));
    },
  };

  const value: AppContextValue = { ...state, ...actions };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}