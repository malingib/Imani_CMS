import React from 'react';
import { SelfRegistrationForm } from './SelfRegistrationForm';
import {
  BaseCard,
  BaseCardContent,
  BaseCardDescription,
  BaseCardHeader,
  BaseCardTitle,
} from '../lib/shared/BaseCard';

export function PublicSelfRegistration() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Join Imani CMS
          </h1>
          <p className="text-gray-600 mt-2">
            Register your church to get started with our comprehensive management system
          </p>
        </div>

        <BaseCard>
          <BaseCardHeader>
            <BaseCardTitle>Church Registration</BaseCardTitle>
            <BaseCardDescription>
              Fill out the form below to request access to Imani CMS for your church
            </BaseCardDescription>
          </BaseCardHeader>
          <BaseCardContent>
            <SelfRegistrationForm
              onSuccess={() => {
                // Redirect to a thank you page or login
                window.location.href = '/login';
              }}
            />
          </BaseCardContent>
        </BaseCard>

        <div className="mt-6 text-center text-sm text-gray-500">
          <p>Already have an account? <a href="/login" className="text-blue-600 hover:underline">Sign in</a></p>
        </div>
      </div>
    </div>
  );
}


export default PublicSelfRegistration;
