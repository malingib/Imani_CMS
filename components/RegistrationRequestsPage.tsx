import React, { lazy, Suspense } from 'react';
import { useApp } from '../src/lib/AppProvider';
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

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Registration Requests</h1>
        <p className="text-gray-600 mt-2">
          Manage and review user registration requests for your church
        </p>
      </div>
      
      <Suspense fallback={<LoadingSpinner />}>
        <RegistrationRequestsDashboard 
          userId={currentUser.id}
          userName={currentUser.name}
          userEmail=""
        />
      </Suspense>
    </div>
  );
}

export default RegistrationRequestsPage;
