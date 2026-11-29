import React, { lazy, Suspense } from 'react';
import { useApp } from '../src/lib/AppProvider';
import { UserRole } from '../types';
import { RegistrationRequestsDashboard } from './RegistrationRequestsDashboard';

const LoadingSpinner = () => (
  <div className="flex justify-center items-center h-64">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
  </div>
);

export function RegistrationRequestsPage() {
  const { currentUser } = useApp();

  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
          <p className="text-gray-600">You must be logged in to view this page.</p>
        </div>
      </div>
    );
  }

  if (currentUser.role !== UserRole.SUPER_ADMIN) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900" role="alert">
        Platform owner access is required to review church onboarding requests.
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Church onboarding requests</h1>
        <p className="text-gray-600 mt-2">
          Review church onboarding requests submitted to Imani CMS
        </p>
      </div>
      
      <Suspense fallback={<LoadingSpinner />}>
        <RegistrationRequestsDashboard 
          userId={currentUser.id}
          userName={currentUser.name}
          userEmail={currentUser.email ?? ''}
        />
      </Suspense>
    </div>
  );
}

export default RegistrationRequestsPage;
