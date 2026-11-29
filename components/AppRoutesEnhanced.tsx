import React, { lazy, Suspense, useRef, useEffect, useState, useMemo } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, X } from 'lucide-react';
import { Header } from './Header';
import { EnhancedSidebar as Sidebar } from './enhanced/EnhancedSidebar';
import { supabase } from '../src/lib/supabase';
import { useApp } from '../src/lib/AppProvider';
import { useChurch } from '../src/lib/church-context';
import { ROUTES, pathToView } from '../src/lib/router';
import { AppView, UserRole } from '../types';
import { StaticCardSkeleton, ToastContainer } from './shared';
import NotificationsPanel from './NotificationsPanel';
import LandingPage from './LandingPage';
import ErrorBoundary from './shared/ErrorBoundary';

const ADMIN_VIEWS: AppView[] = [
  'DASHBOARD', 'MEMBERS', 'FINANCE', 'GROUPS', 'EVENTS', 'COMMUNICATION',
  'REPORTS', 'ANALYTICS', 'AUDIT_LOGS', 'BILLING', 'SETTINGS', 'REGISTRATION_REQUESTS',
];
const ROLE_VIEWS: Record<UserRole, AppView[]> = {
  SUPER_ADMIN: [...ADMIN_VIEWS, 'PLATFORM_DASHBOARD', 'TENANTS'],
  ADMIN: ADMIN_VIEWS,
  PASTOR: ['DASHBOARD', 'MEMBERS', 'EVENTS', 'COMMUNICATION', 'GROUPS', 'REPORTS', 'ANALYTICS', 'SETTINGS'],
  TREASURER: ['DASHBOARD', 'FINANCE', 'REPORTS', 'SETTINGS'],
  SECRETARY: ['DASHBOARD', 'MEMBERS', 'EVENTS', 'COMMUNICATION', 'SETTINGS'],
  STAFF: ['DASHBOARD', 'MEMBERS', 'EVENTS', 'COMMUNICATION'],
  MEMBER: [],
};

const Login = lazy(() => import('./Login'));
const Membership = lazy(() => import('./Membership'));
const EventsManagement = lazy(() => import('./EventsManagement'));
const FinanceReporting = lazy(() => import('./FinanceReporting'));
const CommunicationCenter = lazy(() => import('./CommunicationCenter'));
const DemographicsAnalysis = lazy(() => import('./DemographicsAnalysis'));
const GroupsManagement = lazy(() => import('./GroupsManagement'));
const ReportsCenter = lazy(() => import('./ReportsCenter'));
const Settings = lazy(() => import('./Settings'));
const Billing = lazy(() => import('./Billing'));
const AcceptInvite = lazy(() => import('./AcceptInvite'));
const DashboardEnhanced = lazy(() =>
  import('./DashboardEnhanced').then((m) => ({ default: m.DashboardEnhanced }))
);
const PlatformDashboardEnhanced = lazy(() => import('./PlatformDashboardEnhanced'));
const PlatformShell = lazy(() => import('./PlatformShell'));
const TenantRegistry = lazy(() => import('./TenantRegistry'));
const AuditLogs = lazy(() => import('./AuditLogs'));
const TeamsManagement = lazy(() => import('./TeamsManagement'));
const SubscriptionManagement = lazy(() => import('./SubscriptionManagement'));
const RegistrationRequestsPage = lazy(() => import('./RegistrationRequestsPage'));

// New components
const RegistrationRequestsDashboard = lazy(() => import('../src/components/RegistrationRequestsDashboard'));

export function AppRoutesEnhanced() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    currentUser,
    loading,
    dataError,
    notifications,
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    handleDeleteNotification,
    handleSelectChurch,
    refreshData,
    members,
    transactions,
    events,
    budgets,
    recurringExpenses,
    communications,
    groups,
    auditLogs,
    addToast,
    handleAddTransaction,
    handleUpdateTransaction,
    handleDeleteTransaction,
    handleSetBudget,
    handleAddRecurring,
    handleAddEvent,
    handleUpdateEvent,
    handleDeleteEvent,
    handleUpdateAttendance,
    handleSendBroadcast,
    handleAddGroup,
    handleUpdateGroup,
    handleDeleteGroup,
  } = useApp();
  const { activeChurch } = useChurch();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const currentView = pathToView(location.pathname) || 'DASHBOARD';
  const [errorDismissed, setErrorDismissed] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Sign out of Supabase, then hard-navigate so no cached user, notifications,
  // or church context survive in AppProvider.
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error logging out:', error);
    } finally {
      window.location.assign('/login');
    }
  };

  // Re-show a sync error notice whenever a new error appears.
  useEffect(() => setErrorDismissed(false), [dataError]);

  // Keep direct URL navigation subject to the same role permissions as the sidebar.
  // Legacy modules not represented in AppView have explicit deny-by-default policies.
  const directRouteRoles: Record<string, UserRole[]> = {
    '/teams': [UserRole.ADMIN, UserRole.PASTOR, UserRole.SUPER_ADMIN],
    // This legacy screen aggregates subscriptions across churches; keep it platform-owner only.
    '/subscriptions': [UserRole.SUPER_ADMIN],
  };
  useEffect(() => {
    if (!currentUser) return;
    const allowedByView = ROLE_VIEWS[currentUser.role]?.includes(currentView) ?? false;
    const allowedByPath = directRouteRoles[location.pathname];
    if (!allowedByView || (allowedByPath && !allowedByPath.includes(currentUser.role))) {
      navigate(ROUTES.DASHBOARD.path, { replace: true });
    }
  }, [currentUser, currentView, location.pathname, navigate]);

  // Close notification panel when clicking outside
  useEffect(() => {
    if (!notifOpen) return;
    const handler = (e: MouseEvent) => { 
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) 
        setNotifOpen(false); 
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [notifOpen]);

  // Public pages (marketing site, login, invite acceptance) paint immediately.
  // Only authenticated app routes wait for Supabase auth to resolve.
  const publicPaths = ['/', '/landing', '/login', '/accept-invite'];
  const isPublicPath = publicPaths.includes(location.pathname);

  if (loading === 'auth-loading' && !isPublicPath) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50"><div className="w-full max-w-md"><StaticCardSkeleton /></div></div>;
  }

  // Signed-out users get the public site. Protected pages never mount,
  // so dashboards cannot fire authenticated requests with a stale session.
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50">
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<LandingPage onGetStarted={() => navigate('/login')} />} />
            <Route path="/landing" element={<LandingPage onGetStarted={() => navigate('/login')} />} />
            <Route path="/login" element={<Login onLogin={() => navigate('/dashboard', { replace: true })} onNavigateLegal={() => {}} />} />
            <Route path="/accept-invite" element={<AcceptInvite />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </div>
    );
  }

  // Platform administration has its own shell and navigation. Church modules are
  // rendered only after the superadmin explicitly opens the configured client workspace.
  if (currentUser?.role === UserRole.SUPER_ADMIN && activeChurch && activeChurch?.status === 'suspended') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-xl rounded-2xl border border-rose-200 bg-white p-8 shadow-sm">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
            <ShieldAlert size={24} />
          </div>
          <h1 className="text-2xl font-black text-slate-900">Client access is suspended</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {activeChurch.name} is suspended. Church operations are blocked while suspended. 
            Use platform billing and suspension controls to review the account status and reactivate when ready.
          </p>
          <div className="mt-6 flex justify-center">
            <button 
              onClick={() => navigate('/platform')} 
              className="px-6 py-3 bg-rose-600 text-white rounded-full font-black text-sm hover:bg-rose-700 transition-all"
            >
              Return to Platform
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Platform administration shell for superadmins
  if (currentUser?.role === UserRole.SUPER_ADMIN && !activeChurch) {
    return (
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-slate-50"><div className="w-full max-w-md"><StaticCardSkeleton /></div></div>}>
        <PlatformShell 
          onOpenClient={() => navigate('/tenants')} 
          onSelectClient={(id) => {
            handleSelectChurch(id);
            navigate('/dashboard');
          }} 
          onLogout={handleLogout} 
          administratorName={currentUser.name}
        />
      </Suspense>
    );
  }

  // Block restricted legacy routes before their page components can mount or fetch data.
  const restrictedRoles = directRouteRoles[location.pathname];
  if (restrictedRoles && !restrictedRoles.includes(currentUser.role)) {
    return <Navigate to={ROUTES.DASHBOARD.path} replace />;
  }

  // Main application with enhanced navigation
  const canAccess = (view: AppView, role: UserRole, context: any) => {
    return ROLE_VIEWS[role]?.includes(view) || false;
  };

  const navigateToPath = (target: string) => {
    // Platform-only destinations leave the client workspace first.
    if (target === 'churches' || target === 'platform') {
      handleSelectChurch(null);
      navigate(ROUTES.PLATFORM_DASHBOARD.path);
      return;
    }

    const paths: Record<string, string> = {
      dashboard: ROUTES.DASHBOARD.path,
      members: ROUTES.MEMBERS.path,
      finance: ROUTES.FINANCE.path,
      events: ROUTES.EVENTS.path,
      groups: ROUTES.GROUPS.path,
      communication: ROUTES.COMMUNICATION.path,
      reports: ROUTES.REPORTS.path,
      analytics: ROUTES.ANALYTICS.path,
      settings: ROUTES.SETTINGS.path,
      billing: ROUTES.BILLING.path,
      'audit-logs': ROUTES.AUDIT_LOGS.path,
      'registration-requests': ROUTES.REGISTRATION_REQUESTS.path,
      churches: ROUTES.TENANTS.path,
      platform: ROUTES.PLATFORM_DASHBOARD.path,

    };
    navigate(paths[target] ?? (target.startsWith('/') ? target : `/${target}`));
  };

  return (
    <div className="imani-workspace flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Enhanced Sidebar Navigation */}
      <Sidebar 
        activeItem={currentView.toLowerCase().replace(/_/g, '-')}
        onNavigate={navigateToPath} 
        isCollapsed={false} 
        onToggleCollapse={() => {}} 
        userRole={currentUser.role}
        isOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        onLogout={handleLogout}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {currentUser?.role === UserRole.SUPER_ADMIN && activeChurch && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs sm:text-sm">
            <span className="text-amber-900">
              Platform owner view · <strong>{activeChurch.name}</strong> client workspace
            </span>
            <button
              type="button"
              onClick={() => {
                handleSelectChurch(null);
                navigate(ROUTES.PLATFORM_DASHBOARD.path);
              }}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
            >
              Back to platform
            </button>
          </div>
        )}
        {/* Enhanced Header */}
        <Header 
          user={currentUser}
          churchName={activeChurch?.name}
          onMenuClick={() => setMobileNavOpen(true)}
          unreadCount={notifications.filter((n) => !n.read).length + (dataError && !errorDismissed ? 1 : 0)}
          onNotificationClick={() => setNotifOpen((open) => !open)}
          onLogout={handleLogout}
        />

        {/* Notifications: clients can dismiss individual items or the whole panel */}
        {notifOpen && (
          <div ref={notifRef} className="fixed right-4 top-16 z-50 sm:right-8">
            {dataError && !errorDismissed && (
              <div className="mb-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 shadow-sm">
                <ShieldAlert className="h-5 w-5 flex-shrink-0 text-rose-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-rose-900">Data sync error</p>
                  <p className="mt-1 text-sm text-rose-700">{dataError}</p>
                  <button
                    onClick={() => void refreshData()}
                    className="mt-2 text-sm font-semibold text-rose-700 hover:text-rose-900"
                  >
                    Retry sync
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss sync error"
                  onClick={() => setErrorDismissed(true)}
                  className="rounded-lg p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-700"
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <NotificationsPanel
              notifications={notifications}
              onClose={() => setNotifOpen(false)}
              onMarkAsRead={(id) => void handleMarkNotificationRead(id)}
              onMarkAllAsRead={() => void handleMarkAllNotificationsRead()}
              onDelete={(id) => void handleDeleteNotification(id)}
            />
          </div>
        )}

        {/* Page Content */}
        <main className="nx-workspace-main flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <ErrorBoundary>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<Navigate to={ROUTES.DASHBOARD.path} replace />} />
              <Route path="/login" element={<Login onLogin={() => navigate('/dashboard', { replace: true })} onNavigateLegal={() => {}} />} />
              <Route path="/accept-invite" element={<AcceptInvite />} />
              <Route path="/landing" element={<LandingPage onGetStarted={() => {}} />} />

              {/* Enhanced Protected routes */}
              <Route path="/dashboard" element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <DashboardEnhanced churchId={activeChurch?.id || undefined} />
                </Suspense>
              } />
              <Route path="/members" element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <Membership churchId={activeChurch?.id || undefined} />
                </Suspense>
              } />
              <Route path={ROUTES.PLATFORM_DASHBOARD.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <PlatformDashboardEnhanced />
                </Suspense>
              } />
              <Route path={ROUTES.TENANTS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <TenantRegistry onImpersonate={(id) => {}} />
                </Suspense>
              } />
              <Route path={ROUTES.GROUPS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <GroupsManagement members={members} groups={groups} onCreateGroup={handleAddGroup} onUpdateGroup={handleUpdateGroup} onDeleteGroup={handleDeleteGroup} onOpenCommunications={() => navigate(ROUTES.COMMUNICATION.path)} />
                </Suspense>
              } />
              <Route path={ROUTES.COMMUNICATION.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <CommunicationCenter members={members} churchId={activeChurch?.id || ''} logs={communications} onSendBroadcast={handleSendBroadcast} currentUser={currentUser} addToast={addToast} />
                </Suspense>
              } />
              <Route path={ROUTES.FINANCE.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <FinanceReporting
                    transactions={transactions}
                    members={members}
                    onAddTransaction={handleAddTransaction}
                    onUpdateTransaction={handleUpdateTransaction}
                    onDeleteTransaction={handleDeleteTransaction}
                    budgets={budgets}
                    onSetBudget={handleSetBudget}
                    recurringExpenses={recurringExpenses}
                    onAddRecurring={handleAddRecurring}
                    currentUserRole={currentUser.role}
                    churchId={activeChurch?.id || ''}
                  />
                </Suspense>
              } />
              <Route path={ROUTES.EVENTS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <EventsManagement events={events} members={members} currentUser={currentUser} onAddEvent={handleAddEvent} onUpdateEvent={handleUpdateEvent} onDeleteEvent={handleDeleteEvent} onUpdateAttendance={handleUpdateAttendance} />
                </Suspense>
              } />
              <Route path={ROUTES.REPORTS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <ReportsCenter transactions={transactions} members={members} events={events} />
                </Suspense>
              } />
              <Route path={ROUTES.ANALYTICS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <DemographicsAnalysis members={members} events={events} />
                </Suspense>
              } />
              <Route path={ROUTES.AUDIT_LOGS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <AuditLogs logs={auditLogs} />
                </Suspense>
              } />
              <Route path={ROUTES.BILLING.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <Billing churchId={activeChurch?.id || ''} />
                </Suspense>
              } />
              <Route path={ROUTES.SETTINGS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <Settings currentUserRole={currentUser.role} churchId={activeChurch?.id || ''} />
                </Suspense>
              } />
              
              {/* New enhanced routes */}
              <Route path="/teams" element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <TeamsManagement />
                </Suspense>
              } />
              <Route path="/subscriptions" element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <SubscriptionManagement />
                </Suspense>
              } />
 lazy, Suspense, useRef, useEffect, useState, useMemo } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, X } from 'lucide-react';
import { Header } from './Header';
import { EnhancedSidebar as Sidebar } from './enhanced/EnhancedSidebar';
import { supabase } from '../src/lib/supabase';
import { useApp } from '../src/lib/AppProvider';
import { useChurch } from '../src/lib/church-context';
import { ROUTES, pathToView } from '../src/lib/router';
import { AppView, UserRole } from '../types';
import { StaticCardSkeleton, ToastContainer } from './shared';
import NotificationsPanel from './NotificationsPanel';
import LandingPage from './LandingPage';
import ErrorBoundary from './shared/ErrorBoundary';

const ADMIN_VIEWS: AppView[] = [
  'DASHBOARD', 'MEMBERS', 'FINANCE', 'GROUPS', 'EVENTS', 'COMMUNICATION',
  'REPORTS', 'ANALYTICS', 'AUDIT_LOGS', 'BILLING', 'SETTINGS', 'REGISTRATION_REQUESTS',
];
const ROLE_VIEWS: Record<UserRole, AppView[]> = {
  SUPER_ADMIN: [...ADMIN_VIEWS, 'PLATFORM_DASHBOARD', 'TENANTS'],
  ADMIN: ADMIN_VIEWS,
  PASTOR: ['DASHBOARD', 'MEMBERS', 'EVENTS', 'COMMUNICATION', 'GROUPS', 'REPORTS', 'ANALYTICS', 'SETTINGS'],
  TREASURER: ['DASHBOARD', 'FINANCE', 'REPORTS', 'SETTINGS'],
  SECRETARY: ['DASHBOARD', 'MEMBERS', 'EVENTS', 'COMMUNICATION', 'SETTINGS'],
  STAFF: ['DASHBOARD', 'MEMBERS', 'EVENTS', 'COMMUNICATION'],
  MEMBER: [],
};

const Login = lazy(() => import('./Login'));
const Membership = lazy(() => import('./Membership'));
const EventsManagement = lazy(() => import('./EventsManagement'));
const FinanceReporting = lazy(() => import('./FinanceReporting'));
const CommunicationCenter = lazy(() => import('./CommunicationCenter'));
const DemographicsAnalysis = lazy(() => import('./DemographicsAnalysis'));
const GroupsManagement = lazy(() => import('./GroupsManagement'));
const ReportsCenter = lazy(() => import('./ReportsCenter'));
const Settings = lazy(() => import('./Settings'));
const Billing = lazy(() => import('./Billing'));
const AcceptInvite = lazy(() => import('./AcceptInvite'));
const DashboardEnhanced = lazy(() =>
  import('./DashboardEnhanced').then((m) => ({ default: m.DashboardEnhanced }))
);
const PlatformDashboardEnhanced = lazy(() => import('./PlatformDashboardEnhanced'));
const PlatformShell = lazy(() => import('./PlatformShell'));
const TenantRegistry = lazy(() => import('./TenantRegistry'));
const AuditLogs = lazy(() => import('./AuditLogs'));
const TeamsManagement = lazy(() => import('./TeamsManagement'));
const SubscriptionManagement = lazy(() => import('./SubscriptionManagement'));
const RegistrationRequestsPage = lazy(() => import('./RegistrationRequestsPage'));

// New components
const RegistrationRequestsDashboard = lazy(() => import('../src/components/RegistrationRequestsDashboard'));

export function AppRoutesEnhanced() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    currentUser,
    loading,
    dataError,
    notifications,
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    handleDeleteNotification,
    handleSelectChurch,
    refreshData,
    members,
    transactions,
    events,
    budgets,
    recurringExpenses,
    communications,
    groups,
    auditLogs,
    addToast,
    handleAddTransaction,
    handleUpdateTransaction,
    handleDeleteTransaction,
    handleSetBudget,
    handleAddRecurring,
    handleAddEvent,
    handleUpdateEvent,
    handleDeleteEvent,
    handleUpdateAttendance,
    handleSendBroadcast,
    handleAddGroup,
    handleUpdateGroup,
    handleDeleteGroup,
  } = useApp();
  const { activeChurch } = useChurch();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const currentView = pathToView(location.pathname) || 'DASHBOARD';
  const [errorDismissed, setErrorDismissed] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Sign out of Supabase, then hard-navigate so no cached user, notifications,
  // or church context survive in AppProvider.
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error logging out:', error);
    } finally {
      window.location.assign('/login');
    }
  };

  // Re-show a sync error notice whenever a new error appears.
  useEffect(() => setErrorDismissed(false), [dataError]);

  // Keep direct URL navigation subject to the same role permissions as the sidebar.
  useEffect(() => {
    if (currentUser && !ROLE_VIEWS[currentUser.role]?.includes(currentView)) {
      navigate(ROUTES.DASHBOARD.path, { replace: true });
    }
  }, [currentUser, currentView, navigate]);

  // Close notification panel when clicking outside
  useEffect(() => {
    if (!notifOpen) return;
    const handler = (e: MouseEvent) => { 
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) 
        setNotifOpen(false); 
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [notifOpen]);

  // Public pages (marketing site, login, invite acceptance) paint immediately.
  // Only authenticated app routes wait for Supabase auth to resolve.
  const publicPaths = ['/', '/landing', '/login', '/accept-invite'];
  const isPublicPath = publicPaths.includes(location.pathname);

  if (loading === 'auth-loading' && !isPublicPath) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50"><div className="w-full max-w-md"><StaticCardSkeleton /></div></div>;
  }

  // Signed-out users get the public site. Protected pages never mount,
  // so dashboards cannot fire authenticated requests with a stale session.
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50">
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<LandingPage onGetStarted={() => navigate('/login')} />} />
            <Route path="/landing" element={<LandingPage onGetStarted={() => navigate('/login')} />} />
            <Route path="/login" element={<Login onLogin={() => navigate('/dashboard', { replace: true })} onNavigateLegal={() => {}} />} />
            <Route path="/accept-invite" element={<AcceptInvite />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </div>
    );
  }

  // Platform administration has its own shell and navigation. Church modules are
  // rendered only after the superadmin explicitly opens the configured client workspace.
  if (currentUser?.role === UserRole.SUPER_ADMIN && activeChurch && activeChurch?.status === 'suspended') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-xl rounded-2xl border border-rose-200 bg-white p-8 shadow-sm">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
            <ShieldAlert size={24} />
          </div>
          <h1 className="text-2xl font-black text-slate-900">Client access is suspended</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {activeChurch.name} is suspended. Church operations are blocked while suspended. 
            Use platform billing and suspension controls to review the account status and reactivate when ready.
          </p>
          <div className="mt-6 flex justify-center">
            <button 
              onClick={() => navigate('/platform')} 
              className="px-6 py-3 bg-rose-600 text-white rounded-full font-black text-sm hover:bg-rose-700 transition-all"
            >
              Return to Platform
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Platform administration shell for superadmins
  if (currentUser?.role === UserRole.SUPER_ADMIN && !activeChurch) {
    return (
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-slate-50"><div className="w-full max-w-md"><StaticCardSkeleton /></div></div>}>
        <PlatformShell 
          onOpenClient={() => navigate('/tenants')} 
          onSelectClient={(id) => {
            handleSelectChurch(id);
            navigate('/dashboard');
          }} 
          onLogout={handleLogout} 
          administratorName={currentUser.name}
        />
      </Suspense>
    );
  }

  // Main application with enhanced navigation
  const canAccess = (view: AppView, role: UserRole, context: any) => {
    return ROLE_VIEWS[role]?.includes(view) || false;
  };

  const navigateToPath = (target: string) => {
    // Platform-only destinations leave the client workspace first.
    if (target === 'churches' || target === 'platform') {
      handleSelectChurch(null);
      navigate(ROUTES.PLATFORM_DASHBOARD.path);
      return;
    }

    const paths: Record<string, string> = {
      dashboard: ROUTES.DASHBOARD.path,
      members: ROUTES.MEMBERS.path,
      finance: ROUTES.FINANCE.path,
      events: ROUTES.EVENTS.path,
      groups: ROUTES.GROUPS.path,
      communication: ROUTES.COMMUNICATION.path,
      reports: ROUTES.REPORTS.path,
      analytics: ROUTES.ANALYTICS.path,
      settings: ROUTES.SETTINGS.path,
      billing: ROUTES.BILLING.path,
      'audit-logs': ROUTES.AUDIT_LOGS.path,
      'registration-requests': ROUTES.REGISTRATION_REQUESTS.path,
      churches: ROUTES.TENANTS.path,
      platform: ROUTES.PLATFORM_DASHBOARD.path,

    };
    navigate(paths[target] ?? (target.startsWith('/') ? target : `/${target}`));
  };

  return (
    <div className="imani-workspace flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Enhanced Sidebar Navigation */}
      <Sidebar 
        activeItem={currentView.toLowerCase().replace(/_/g, '-')}
        onNavigate={navigateToPath} 
        isCollapsed={false} 
        onToggleCollapse={() => {}} 
        userRole={currentUser.role}
        isOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        onLogout={handleLogout}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {currentUser?.role === UserRole.SUPER_ADMIN && activeChurch && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs sm:text-sm">
            <span className="text-amber-900">
              Platform owner view · <strong>{activeChurch.name}</strong> client workspace
            </span>
            <button
              type="button"
              onClick={() => {
                handleSelectChurch(null);
                navigate(ROUTES.PLATFORM_DASHBOARD.path);
              }}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
            >
              Back to platform
            </button>
          </div>
        )}
        {/* Enhanced Header */}
        <Header 
          user={currentUser}
          churchName={activeChurch?.name}
          onMenuClick={() => setMobileNavOpen(true)}
          unreadCount={notifications.filter((n) => !n.read).length + (dataError && !errorDismissed ? 1 : 0)}
          onNotificationClick={() => setNotifOpen((open) => !open)}
          onLogout={handleLogout}
        />

        {/* Notifications: clients can dismiss individual items or the whole panel */}
        {notifOpen && (
          <div ref={notifRef} className="fixed right-4 top-16 z-50 sm:right-8">
            {dataError && !errorDismissed && (
              <div className="mb-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 shadow-sm">
                <ShieldAlert className="h-5 w-5 flex-shrink-0 text-rose-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-rose-900">Data sync error</p>
                  <p className="mt-1 text-sm text-rose-700">{dataError}</p>
                  <button
                    onClick={() => void refreshData()}
                    className="mt-2 text-sm font-semibold text-rose-700 hover:text-rose-900"
                  >
                    Retry sync
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss sync error"
                  onClick={() => setErrorDismissed(true)}
                  className="rounded-lg p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-700"
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <NotificationsPanel
              notifications={notifications}
              onClose={() => setNotifOpen(false)}
              onMarkAsRead={(id) => void handleMarkNotificationRead(id)}
              onMarkAllAsRead={() => void handleMarkAllNotificationsRead()}
              onDelete={(id) => void handleDeleteNotification(id)}
            />
          </div>
        )}

        {/* Page Content */}
        <main className="nx-workspace-main flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <ErrorBoundary>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<Navigate to={ROUTES.DASHBOARD.path} replace />} />
              <Route path="/login" element={<Login onLogin={() => navigate('/dashboard', { replace: true })} onNavigateLegal={() => {}} />} />
              <Route path="/accept-invite" element={<AcceptInvite />} />
              <Route path="/landing" element={<LandingPage onGetStarted={() => {}} />} />

              {/* Enhanced Protected routes */}
              <Route path="/dashboard" element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <DashboardEnhanced churchId={activeChurch?.id || undefined} />
                </Suspense>
              } />
              <Route path="/members" element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <Membership churchId={activeChurch?.id || undefined} />
                </Suspense>
              } />
              <Route path={ROUTES.PLATFORM_DASHBOARD.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <PlatformDashboardEnhanced />
                </Suspense>
              } />
              <Route path={ROUTES.TENANTS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <TenantRegistry onImpersonate={(id) => {}} />
                </Suspense>
              } />
              <Route path={ROUTES.GROUPS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <GroupsManagement members={members} groups={groups} onCreateGroup={handleAddGroup} onUpdateGroup={handleUpdateGroup} onDeleteGroup={handleDeleteGroup} onOpenCommunications={() => navigate(ROUTES.COMMUNICATION.path)} />
                </Suspense>
              } />
              <Route path={ROUTES.COMMUNICATION.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <CommunicationCenter members={members} churchId={activeChurch?.id || ''} logs={communications} onSendBroadcast={handleSendBroadcast} currentUser={currentUser} addToast={addToast} />
                </Suspense>
              } />
              <Route path={ROUTES.FINANCE.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <FinanceReporting
                    transactions={transactions}
                    members={members}
                    onAddTransaction={handleAddTransaction}
                    onUpdateTransaction={handleUpdateTransaction}
                    onDeleteTransaction={handleDeleteTransaction}
                    budgets={budgets}
                    onSetBudget={handleSetBudget}
                    recurringExpenses={recurringExpenses}
                    onAddRecurring={handleAddRecurring}
                    currentUserRole={currentUser.role}
                    churchId={activeChurch?.id || ''}
                  />
                </Suspense>
              } />
              <Route path={ROUTES.EVENTS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <EventsManagement events={events} members={members} currentUser={currentUser} onAddEvent={handleAddEvent} onUpdateEvent={handleUpdateEvent} onDeleteEvent={handleDeleteEvent} onUpdateAttendance={handleUpdateAttendance} />
                </Suspense>
              } />
              <Route path={ROUTES.REPORTS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <ReportsCenter transactions={transactions} members={members} events={events} />
                </Suspense>
              } />
              <Route path={ROUTES.ANALYTICS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <DemographicsAnalysis members={members} events={events} />
                </Suspense>
              } />
              <Route path={ROUTES.AUDIT_LOGS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <AuditLogs logs={auditLogs} />
                </Suspense>
              } />
              <Route path={ROUTES.BILLING.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <Billing churchId={activeChurch?.id || ''} />
                </Suspense>
              } />
              <Route path={ROUTES.SETTINGS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <Settings currentUserRole={currentUser.role} churchId={activeChurch?.id || ''} />
                </Suspense>
              } />
              
              {/* New enhanced routes */}
              <Route path="/teams" element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <TeamsManagement />
                </Suspense>
              } />
              <Route path="/subscriptions" element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <SubscriptionManagement />
                </Suspense>
              } />
              <Route path={ROUTES.SELF_REGISTRATION.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <SelfRegistrationForm />
                </Suspense>
              } />
              <Route path={ROUTES.REGISTRATION_REQUESTS.path} element={
                <Suspense fallback={<div className="p-8"><StaticCardSkeleton /></div>}>
                  <RegistrationRequestsPage />
                </Suspense>
              } />

              {/* Fallback */}
              <Route path="*" element={<Navigate to={ROUTES.DASHBOARD.path} replace />} />
            </Routes>
          </ErrorBoundary>
        </main>
      </div>

      <ToastContainer toasts={[]} />
    </div>
  );
}