import React, { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import LandingPage from '../../components/LandingPage';

const Login = lazy(() => import('../../components/Login'));
const AcceptInvite = lazy(() => import('../../components/AcceptInvite'));
const PublicSelfRegistration = lazy(() => import('../components/PublicSelfRegistration'));

const pageFallback = (
  <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
    Loading…
  </div>
);

/**
 * Public, unauthenticated site. Deliberately free of Supabase and the
 * application providers so the marketing page stays lightweight.
 */
export function PublicShell() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50">
      <Suspense fallback={pageFallback}>
        <Routes>
          <Route path="/" element={<LandingPage onGetStarted={() => navigate('/login')} />} />
          <Route path="/landing" element={<LandingPage onGetStarted={() => navigate('/login')} />} />
          <Route
            path="/login"
            element={
              <Login
                onLogin={() => navigate('/dashboard', { replace: true })}
                onNavigateLegal={() => {}}
              />
            }
          />
          <Route path="/accept-invite" element={<AcceptInvite />} />
          <Route path="/register" element={<PublicSelfRegistration />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  );
}
