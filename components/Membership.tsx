import React, { useState } from 'react';
import { z } from 'zod';
import { ErrorBoundary } from '../src/lib/shared/ErrorBoundary';
import { BaseButton } from '../src/lib/shared/BaseButton';
import { FormInput, useForm } from '../src/lib/shared/FormInput';
import { supabase } from '../src/lib/supabase';
import { MemberService } from '../src/lib/services/member-service';
import { MemberFormData } from '../src/lib/services/member-service';
import { ClientPageHeader } from './shared/ClientPageHeader';

const memberSchema = {
  firstName: { required: true, minLength: 2, message: 'First name must be at least 2 characters' },
  lastName: { required: true, minLength: 2, message: 'Last name must be at least 2 characters' },
  email: { type: 'email', message: 'Invalid email address' },
  phone: { required: true, pattern: /^[\d\s\-()]+$/, message: 'Invalid phone number' },
  location: { required: true, minLength: 2, message: 'Location is required' },
};

export function Membership({ churchId }: { churchId?: string } = {}) {
  const [formData, setFormData] = useState<MemberFormData>({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    location: '',
    groups: [],
    status: 'Active',
    joinDate: '',
    birthday: '',
    age: null,
    gender: '',
    maritalStatus: '',
    membershipType: '',
    photo: '',
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { values, errors, isSubmitting: validating, handleSubmit, handleInputChange } = useForm(
    formData,
    Object.keys(memberSchema).map(key => ({
      name: key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      type: key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text',
      required: memberSchema[key].required,
      placeholder: memberSchema[key].placeholder,
      validation: memberSchema[key].type === 'email' ? 
        z.string().email('Invalid email format') : 
        undefined,
    })),
    async (values) => {
      setIsSubmitting(true);
      setSubmitError(null);
      
      try {
        const memberService = new MemberService();
        await memberService.createMember(values, churchId);
        setSubmitSuccess(true);
        
        // Reset form after successful submission
        setFormData({
          firstName: '',
          lastName: '',
          phone: '',
          email: '',
          location: '',
          groups: [],
          status: 'Active',
          joinDate: '',
          birthday: '',
          age: null,
          gender: '',
          maritalStatus: '',
          membershipType: '',
          photo: '',
        });
        
        // Hide success message after 3 seconds
        setTimeout(() => setSubmitSuccess(false), 3000);
      } catch (err) {
        console.error('Error creating member:', err);
        setSubmitError(err instanceof Error ? err.message : 'Failed to create member');
      } finally {
        setIsSubmitting(false);
      }
    }
  );

  const handleFormInputChange = (field: keyof MemberFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    handleInputChange(field, value);
  };

  if (submitSuccess) {
    return (
      <div className="imani-page imani-page--members mx-auto max-w-2xl p-6">
        <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-center">
          <svg className="mx-auto h-12 w-12 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="text-lg font-medium text-green-800 mt-2">Success!</h3>
          <p className="text-green-700 mt-1">Member has been created successfully.</p>
          <BaseButton 
            onClick={() => setSubmitSuccess(false)} 
            className="mt-4"
          >
            Add Another Member
          </BaseButton>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="imani-page imani-page--members mx-auto max-w-2xl p-6">
        <ClientPageHeader title="Members" subtitle="Register a new member of your congregation." />
        <h1 className="sr-only">Add New Member</h1>
        
        {submitError && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>{submitError}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormInput
              label="First Name"
              value={values.firstName}
              onChange={(value) => handleFormInputChange('firstName', value)}
              error={errors.firstName}
              required
            />
            
            <FormInput
              label="Last Name"
              value={values.lastName}
              onChange={(value) => handleFormInputChange('lastName', value)}
              error={errors.lastName}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormInput
              label="Email"
              type="email"
              value={values.email}
              onChange={(value) => handleFormInputChange('email', value)}
              error={errors.email}
            />
            
            <FormInput
              label="Phone"
              type="tel"
              value={values.phone}
              onChange={(value) => handleFormInputChange('phone', value)}
              error={errors.phone}
              required
            />
          </div>

          <FormInput
            label="Location"
            value={values.location}
            onChange={(value) => handleFormInputChange('location', value)}
            error={errors.location}
            required
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormInput
              label="Join Date"
              type="date"
              value={values.joinDate}
              onChange={(value) => handleFormInputChange('joinDate', value)}
            />
            
            <FormInput
              label="Birthday"
              type="date"
              value={values.birthday}
              onChange={(value) => handleFormInputChange('birthday', value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Gender
              </label>
              <select
                value={values.gender || ''}
                onChange={(e) => handleFormInputChange('gender', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Marital Status
              </label>
              <select
                value={values.maritalStatus || ''}
                onChange={(e) => handleFormInputChange('maritalStatus', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select status</option>
                <option value="Single">Single</option>
                <option value="Married">Married</option>
                <option value="Widowed">Widowed</option>
                <option value="Divorced">Divorced</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Membership Type
              </label>
              <select
                value={values.membershipType || ''}
                onChange={(e) => handleFormInputChange('membershipType', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select type</option>
                <option value="Full Member">Full Member</option>
                <option value="Probation">Probation</option>
                <option value="Associate">Associate</option>
                <option value="Clergy">Clergy</option>
                <option value="Non-Communicant">Non-Communicant</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status
              </label>
              <select
                value={values.status}
                onChange={(e) => handleFormInputChange('status', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Visitor">Visitor</option>
                <option value="Youth">Youth</option>
                <option value="Deceased">Deceased</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Photo URL (optional)
            </label>
            <input
              type="url"
              value={values.photo || ''}
              onChange={(e) => handleFormInputChange('photo', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="https://example.com/photo.jpg"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <BaseButton
              type="button"
              variant="secondary"
              onClick={() => {
                setFormData({
                  firstName: '',
                  lastName: '',
                  phone: '',
                  email: '',
                  location: '',
                  groups: [],
                  status: 'Active',
                  joinDate: '',
                  birthday: '',
                  age: null,
                  gender: '',
                  maritalStatus: '',
                  membershipType: '',
                  photo: '',
                });
                setSubmitError(null);
              }}
            >
              Cancel
            </BaseButton>
            <BaseButton
              type="submit"
              disabled={validating || isSubmitting}
              loading={isSubmitting}
            >
              {isSubmitting ? 'Creating Member...' : 'Create Member'}
            </BaseButton>
          </div>
        </form>
      </div>
    </ErrorBoundary>
  );
}
export default Membership;
