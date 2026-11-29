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
    <div className="min-h-screen bg-[#f6f8f7] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-semibold text-[#173b3a]">
            Register your church
          </h1>
          <p className="text-gray-600 mt-2">
            Request a church workspace. The platform team reviews each request before any administrator account is created.
          </p>
        </div>

        <BaseCard>
          <BaseCardHeader>
            <BaseCardTitle>Church onboarding request</BaseCardTitle>
            <BaseCardDescription>
              Share your church and administrator details. This form does not register church members or create an account.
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
          <p>Already have an administrative account? <a href="/login" className="text-[#173b3a] hover:underline">Sign in</a></p>
        </div>
      </div>
    </div>
  );
}


export default PublicSelfRegistration;
