import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { PublicShell } from './PublicShell';

// The authenticated application (providers, Supabase, services) is only
// downloaded when it is actually needed.
const App = lazy(() => import('../../components/App'));

const PUBLIC_PATHS = new Set(['/', '/landing', '/login', '/accept-invite', '/register']);

function hasStoredSession(): boolean {
  try {
    return Object.keys(window.localStorage).some((key) => /^sb-.*-auth-token$/.test(key));
  } catch {
    return false;
  }
}

const appFallback = (
  <div className="flex min-h-screen items-center justify-center bg-slate-50">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
  </div>
);

function RouteShell() {
  const location = useLocation();
  const [sessionHint, setSessionHint] = useState(hasStoredSession);

  // Re-check when the visitor moves between public and app routes. A stored
  // session means a signed-in user hitting "/" should land in the workspace.
  useEffect(() => {
    setSessionHint(hasStoredSession());
  }, [location.pathname]);

  if (!PUBLIC_PATHS.has(location.pathname) || sessionHint) {
    return (
      <Suspense fallback={appFallback}>
        <App />
      </Suspense>
    );
  }

  return <PublicShell />;
}

export default function Root() {
  return (
    <BrowserRouter>
      <RouteShell />
    </BrowserRouter>
  );
}
