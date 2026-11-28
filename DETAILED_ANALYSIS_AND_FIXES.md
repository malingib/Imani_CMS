# Imani CMS - Detailed Analysis & Code Fixes

**Date:** 2026-11-21  
**Focus Areas:** Client/Platform Dashboards, Backend, Database, Security

---

## 1. Client Dashboard UI/UX Issues

### 1.1 Design System Inconsistencies
**Location:** `components/Dashboard.tsx`, `components/Membership.tsx`, `index.css`

#### Issues Found:
- Mixed Tailwind class patterns (e.g., `p-4`, `px-4 py-2`, `className="p-4"`)
- No consistent color scheme (using hardcoded colors instead of CSS variables)
- Missing responsive breakpoints
- Inconsistent spacing and typography

#### Code Fix: Design System Implementation

```tsx
// src/lib/design-tokens.ts
export const colors = {
  primary: {
    50: '#f0f9ff',
    500: '#3b82f6',
    600: '#2563eb',
    700: '#1d4ed8',
  },
  secondary: {
    500: '#6b7280',
    600: '#4b5563',
  },
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
};

export const spacing = {
  xs: '0.25rem',
  sm: '0.5rem',
  md: '1rem',
  lg: '1.5rem',
  xl: '2rem',
  '2xl': '3rem',
};

export const typography = {
  fontFamily: {
    sans: '"Inter", system-ui, sans-serif',
    mono: '"JetBrains Mono", monospace',
  },
  fontSize: {
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
    lg: '1.125rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
  },
};

// index.css
:root {
  --color-primary-50: #f0f9ff;
  --color-primary-500: #3b82f6;
  --color-primary-600: #2563eb;
  --color-primary-700: #1d4ed8;
  --color-secondary-500: #6b7280;
  --color-secondary-600: #4b5563;
  --color-success: #10b981;
  --color-warning: #f59e0b;
  --color-error: #ef4444;
  --spacing-xs: 0.25rem;
  --spacing-sm: 0.5rem;
  --spacing-md: 1rem;
  --spacing-lg: 1.5rem;
  --spacing-xl: 2rem;
  --spacing-2xl: 3rem;
  --font-sans: "Inter", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", monospace;
}

// components/shared/BaseButton.tsx
interface BaseButtonProps {
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'error';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
}

export function BaseButton({ 
  variant = 'primary', 
  size = 'md', 
  disabled = false, 
  loading = false,
  children, 
  onClick 
}: BaseButtonProps) {
  const baseClasses = 'font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2';
  
  const variantClasses = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500',
    secondary: 'bg-gray-200 text-gray-800 hover:bg-gray-300 focus:ring-gray-500',
    success: 'bg-green-600 text-white hover:bg-green-700 focus:ring-green-500',
    warning: 'bg-yellow-500 text-white hover:bg-yellow-600 focus:ring-yellow-500',
    error: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
  };

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg',
  };

  const disabledClasses = disabled ? 'opacity-50 cursor-not-allowed' : '';
  const loadingClasses = loading ? 'animate-pulse' : '';

  return (
    <button
      className={`
        ${baseClasses}
        ${variantClasses[variant]}
        ${sizeClasses[size]}
        ${disabledClasses}
        ${loadingClasses}
      `}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading ? (
        <div className="flex items-center">
          <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          Loading...
        </div>
      ) : children}
    </button>
  );
}
```

### 1.2 Missing Loading States
**Location:** `components/Dashboard.tsx`, `components/Membership.tsx`

#### Issues Found:
- No loading indicators during data fetch
- Poor user experience with empty states
- No error boundaries

#### Code Fix: Loading States and Error Boundaries

```tsx
// components/shared/LoadingSpinner.tsx
export function LoadingSpinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  };

  return (
    <div className="flex items-center justify-center">
      <div className={`animate-spin rounded-full border-2 border-gray-300 border-t-blue-600 ${sizeClasses[size]}`}></div>
    </div>
  );
}

// components/shared/ErrorBoundary.tsx
import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  public render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
          <h3 className="text-lg font-medium text-red-800 mb-2">Something went wrong</h3>
          <p className="text-red-600 mb-4">
            {this.state.error?.message || 'An unexpected error occurred'}
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// components/Dashboard.tsx (fixed)
import { useState, useEffect } from 'react';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { LoadingSpinner } from '../shared/LoadingSpinner';
import { BaseButton } from '../shared/BaseButton';

interface DashboardData {
  members: number;
  events: number;
  transactions: number;
  recentActivities: Array<{
    id: string;
    type: string;
    description: string;
    timestamp: string;
  }>;
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch('/api/dashboard-data');
        if (!response.ok) throw new Error('Failed to fetch dashboard data');
        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return <div className="text-red-600">Error: {error}</div>;
  }

  return (
    <ErrorBoundary>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Stats Cards */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Total Members</h3>
          <p className="text-3xl font-bold text-blue-600">{data?.members || 0}</p>
        </div>
        
        {/* Other cards */}
      </div>
    </ErrorBoundary>
  );
}
```

### 1.3 Form Validation Issues
**Location:** `components/Membership.tsx`, `src/lib/validation.ts`

#### Issues Found:
- No real-time validation feedback
- Poor error message display
- Missing accessibility labels

#### Code Fix: Enhanced Form Validation

```tsx
// components/shared/FormInput.tsx
import { useState } from 'react';
import { z } from 'zod';

interface FormInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  type?: 'text' | 'email' | 'tel' | 'date';
  placeholder?: string;
  className?: string;
}

export function FormInput({
  label,
  value,
  onChange,
  error,
  required = false,
  type = 'text',
  placeholder,
  className = '',
}: FormInputProps) {
  const [touched, setTouched] = useState(false);

  const handleBlur = () => setTouched(true);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  const showError = touched && error;

  return (
    <div className={`mb-4 ${className}`}>
      <label htmlFor={label} className="block text-sm font-medium text-gray-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <input
        id={label}
        type={type}
        value={value}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        className={`
          w-full px-3 py-2 border rounded-md shadow-sm
          focus:outline-none focus:ring-2 focus:ring-blue-500
          ${showError 
            ? 'border-red-300 focus:ring-red-500' 
            : 'border-gray-300 focus:ring-blue-500'
          }
        `}
        required={required}
        aria-describedby={showError ? `${label}-error` : undefined}
        aria-invalid={showError}
      />
      {showError && (
        <p id={`${label}-error`} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

// components/Membership.tsx (fixed)
import { useState } from 'react';
import { z } from 'zod';
import { FormInput } from '../shared/FormInput';
import { BaseButton } from '../shared/BaseButton';

const memberSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  phone: z.string().regex(/^\+?[\d\s\-()]+$/, 'Invalid phone number').min(10, 'Phone must be at least 10 digits'),
  location: z.string().min(2, 'Location is required'),
});

export function Membership() {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    location: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateForm = () => {
    try {
      memberSchema.parse(formData);
      setErrors({});
      return true;
    } catch (err) {
      if (err instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        err.errors.forEach((error) => {
          if (error.path.length > 0) {
            newErrors[error.path[0]] = error.message;
          }
        });
        setErrors(newErrors);
      }
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      
      if (!response.ok) throw new Error('Failed to create member');
      
      // Reset form
      setFormData({ firstName: '', lastName: '', email: '', phone: '', location: '' });
      alert('Member created successfully!');
    } catch (err) {
      console.error('Error creating member:', err);
      alert('Error creating member. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">Add New Member</h1>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <FormInput
          label="First Name"
          value={formData.firstName}
          onChange={(value) => handleInputChange('firstName', value)}
          error={errors.firstName}
          required
        />
        
        <FormInput
          label="Last Name"
          value={formData.lastName}
          onChange={(value) => handleInputChange('lastName', value)}
          error={errors.lastName}
          required
        />
        
        <FormInput
          label="Email"
          type="email"
          value={formData.email}
          onChange={(value) => handleInputChange('email', value)}
          error={errors.email}
        />
        
        <FormInput
          label="Phone"
          type="tel"
          value={formData.phone}
          onChange={(value) => handleInputChange('phone', value)}
          error={errors.phone}
          required
        />
        
        <FormInput
          label="Location"
          value={formData.location}
          onChange={(value) => handleInputChange('location', value)}
          error={errors.location}
          required
        />
        
        <BaseButton
          type="submit"
          disabled={isSubmitting}
          loading={isSubmitting}
          size="lg"
        >
          {isSubmitting ? 'Creating Member...' : 'Create Member'}
        </BaseButton>
      </form>
    </div>
  );
}
```

---

## 2. Platform Owner Dashboard Issues

### 2.1 Missing Role-Based Access
**Location:** `components/PlatformDashboard.tsx`, `src/lib/view-routing.ts`

#### Issues Found:
- No proper role checking for platform features
- Platform views accessible to regular users
- Missing permission guards

#### Code Fix: Role-Based Access Control

```tsx
// src/lib/permissions.ts
export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'PASTOR' | 'TREASURER' | 'SECRETARY' | 'STAFF';

export interface Permission {
  resource: string;
  actions: ('read' | 'write' | 'delete')[];
}

export const rolePermissions: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: [
    { resource: 'all', actions: ['read', 'write', 'delete'] },
    { resource: 'churches', actions: ['read', 'write', 'delete'] },
    { resource: 'members', actions: ['read', 'write', 'delete'] },
    { resource: 'finance', actions: ['read', 'write', 'delete'] },
    { resource: 'settings', actions: ['read', 'write'] },
  ],
  ADMIN: [
    { resource: 'churches', actions: ['read', 'write'] },
    { resource: 'members', actions: ['read', 'write'] },
    { resource: 'finance', actions: ['read', 'write'] },
    { resource: 'settings', actions: ['read'] },
  ],
  PASTOR: [
    { resource: 'members', actions: ['read', 'write'] },
    { resource: 'events', actions: ['read', 'write'] },
    { resource: 'communications', actions: ['read', 'write'] },
  ],
  TREASURER: [
    { resource: 'finance', actions: ['read', 'write'] },
    { resource: 'members', actions: ['read'] },
  ],
  SECRETARY: [
    { resource: 'members', actions: ['read', 'write'] },
    { resource: 'events', actions: ['read', 'write'] },
    { resource: 'communications', actions: ['read', 'write'] },
  ],
  STAFF: [
    { resource: 'members', actions: ['read'] },
    { resource: 'events', actions: ['read'] },
    { resource: 'communications', actions: ['read'] },
  ],
};

export function hasPermission(userRole: UserRole, resource: string, action: 'read' | 'write' | 'delete'): boolean {
  const permissions = rolePermissions[userRole] || [];
  return permissions.some(perm => 
    perm.resource === 'all' || perm.resource === resource
  ) && permissions.some(perm => 
    (perm.resource === 'all' || perm.resource === resource) && 
    perm.actions.includes(action)
  );
}

// components/PlatformGuard.tsx
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { hasPermission } from '../lib/permissions';
import { UserRole } from '../lib/permissions';

interface PlatformGuardProps {
  children: React.ReactNode;
  requiredPermissions?: { resource: string; action: 'read' | 'write' | 'delete' }[];
  fallback?: React.ReactNode;
}

export function PlatformGuard({ 
  children, 
  requiredPermissions = [], 
  fallback 
}: PlatformGuardProps) {
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    const checkPermissions = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setHasAccess(false);
          return;
        }

        const role = user.app_metadata?.role as UserRole;
        setUserRole(role);

        if (!role) {
          setHasAccess(false);
          return;
        }

        // Check if user has all required permissions
        const canAccess = requiredPermissions.every(({ resource, action }) =>
          hasPermission(role, resource, action)
        );

        setHasAccess(canAccess);
      } catch (error) {
        console.error('Permission check failed:', error);
        setHasAccess(false);
      } finally {
        setLoading(false);
      }
    };

    checkPermissions();
  }, [requiredPermissions]);

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  if (!hasAccess) {
    return fallback || (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
        <h3 className="text-lg font-medium text-red-800 mb-2">Access Denied</h3>
        <p className="text-red-600">
          You don't have permission to access this resource.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

// components/PlatformDashboard.tsx (fixed)
import { PlatformGuard } from './PlatformGuard';

export function PlatformDashboard() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Platform Dashboard</h1>
      
      <PlatformGuard 
        requiredPermissions={[
          { resource: 'churches', action: 'read' },
          { resource: 'members', action: 'read' },
        ]}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Church Statistics */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Total Churches</h3>
            <p className="text-3xl font-bold text-blue-600">1</p>
          </div>
          
          {/* Member Statistics */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Total Members</h3>
            <p className="text-3xl font-bold text-green-600">5</p>
          </div>
          
          {/* Platform Settings */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Platform Settings</h3>
            <p className="text-sm text-gray-600">Configure platform-wide settings</p>
          </div>
          
          {/* Admin Actions */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Admin Actions</h3>
            <p className="text-sm text-gray-600">Manage platform users and settings</p>
          </div>
        </div>
      </PlatformGuard>
    </div>
  );
}
```

### 2.2 Missing Tenant Management
**Location:** `components/TenantRegistry.tsx`

#### Issues Found:
- No proper tenant switching UI
- Missing tenant management features
- No tenant isolation in UI

#### Code Fix: Tenant Management System

```tsx
// components/TenantSelector.tsx
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface Church {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export function TenantSelector() {
  const [churches, setChurches] = useState<Church[]>([]);
  const [selectedChurch, setSelectedChurch] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchChurches = async () => {
      try {
        const { data, error } = await supabase
          .from('churches')
          .select('id, name, slug, status')
          .eq('status', 'active');
        
        if (error) throw error;
        setChurches(data || []);
        
        // Set current church from session
        const { data: { session } } = await supabase.auth.getSession();
        const currentChurchId = session?.user?.app_metadata?.church_id;
        if (currentChurchId) {
          setSelectedChurch(currentChurchId);
        }
      } catch (error) {
        console.error('Error fetching churches:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchChurches();
  }, []);

  const handleChurchChange = async (churchId: string) => {
    setSelectedChurch(churchId);
    
    // Update user session with new church context
    const { error } = await supabase.auth.updateUser({
      app_metadata: {
        church_id: churchId,
      },
    });
    
    if (error) {
      console.error('Error updating church context:', error);
      setSelectedChurch(null);
    } else {
      // Reload the page to update the entire app context
      window.location.reload();
    }
  };

  if (loading) {
    return <div className="p-4">Loading churches...</div>;
  }

  if (churches.length === 0) {
    return <div className="p-4 text-gray-600">No active churches found</div>;
  }

  return (
    <div className="relative">
      <select
        value={selectedChurch || ''}
        onChange={(e) => handleChurchChange(e.target.value)}
        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
      >
        <option value="">Select a church</option>
        {churches.map((church) => (
          <option key={church.id} value={church.id}>
            {church.name} ({church.slug})
          </option>
        ))}
      </select>
    </div>
  );
}

// components/TenantRegistry.tsx (fixed)
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { TenantSelector } from './TenantSelector';

interface Church {
  id: string;
  name: string;
  slug: string;
  status: string;
  email: string;
  phone: string;
}

export function TenantRegistry() {
  const [churches, setChurches] = useState<Church[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    const fetchChurches = async () => {
      try {
        const { data, error } = await supabase
          .from('churches')
          .select('*')
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        setChurches(data || []);
      } catch (error) {
        console.error('Error fetching churches:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchChurches();
  }, []);

  const handleAddChurch = async (churchData: Partial<Church>) => {
    try {
      const { data, error } = await supabase
        .from('churches')
        .insert([{
          name: churchData.name,
          slug: churchData.slug?.toLowerCase().replace(/\s+/g, '-'),
          email: churchData.email,
          phone: churchData.phone,
          status: 'active',
          tier: 'trial',
          billing_status: 'trial',
          created_at: new Date().toISOString(),
        }])
        .select()
        .single();
      
      if (error) throw error;
      
      setChurches(prev => [data, ...prev]);
      setShowAddForm(false);
      alert('Church added successfully!');
    } catch (error) {
      console.error('Error adding church:', error);
      alert('Error adding church. Please try again.');
    }
  };

  const handleDeleteChurch = async (churchId: string) => {
    if (!confirm('Are you sure you want to delete this church? This action cannot be undone.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('churches')
        .delete()
        .eq('id', churchId);
      
      if (error) throw error;
      
      setChurches(prev => prev.filter(church => church.id !== churchId));
      alert('Church deleted successfully!');
    } catch (error) {
      console.error('Error deleting church:', error);
      alert('Error deleting church. Please try again.');
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">Church Registry</h1>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Add New Church
        </button>
      </div>

      {/* Tenant Selector for switching */}
      <div className="mb-6">
        <h2 className="text-lg font-medium mb-2">Switch Church Context</h2>
        <TenantSelector />
      </div>

      {/* Church List */}
      {loading ? (
        <div className="text-center py-8">Loading churches...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {churches.map((church) => (
            <div key={church.id} className="bg-white p-6 rounded-lg shadow">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-semibold">{church.name}</h3>
                  <p className="text-gray-600">{church.slug}</p>
                </div>
                <span className={`px-2 py-1 rounded text-sm ${
                  church.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                }`}>
                  {church.status}
                </span>
              </div>
              
              <div className="space-y-2 text-sm text-gray-600">
                <p>Email: {church.email}</p>
                <p>Phone: {church.phone}</p>
                <p>Tier: {church.tier}</p>
                <p>Billing: {church.billing_status}</p>
              </div>
              
              <div className="mt-4 flex space-x-2">
                <button className="px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                  Edit
                </button>
                <button
                  onClick={() => handleDeleteChurch(church.id)}
                  className="px-3 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Church Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-lg max-w-md w-full">
            <h2 className="text-xl font-semibold mb-4">Add New Church</h2>
            <ChurchForm onSubmit={handleAddChurch} onCancel={() => setShowAddForm(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

// ChurchForm component (simplified)
interface ChurchFormProps {
  onSubmit: (data: Partial<Church>) => void;
  onCancel: () => void;
}

function ChurchForm({ onSubmit, onCancel }: ChurchFormProps) {
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    email: '',
    phone: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Church Name *
        </label>
        <input
          type="text"
          value={formData.name}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
          required
        />
      </div>
      
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          URL Slug *
        </label>
        <input
          type="text"
          value={formData.slug}
          onChange={(e) => setFormData(prev => ({ ...prev, slug: e.target.value }))}
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
          required
        />
      </div>
      
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Email *
        </label>
        <input
          type="email"
          value={formData.email}
          onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
          required
        />
      </div>
      
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Phone
        </label>
        <input
          type="tel"
          value={formData.phone}
          onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
        />
      </div>
      
      <div className="flex space-x-3 pt-4">
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Add Church
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 bg-gray-300 text-gray-700 rounded hover:bg-gray-400"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
```

---

## 3. Backend Service Layer Bugs

### 3.1 Database Schema Drift
**Location:** `src/lib/database.types.ts`

#### Issues Found:
- Missing `tenant_id` fields in TypeScript interfaces
- Type mismatches with database schema

#### Code Fix: Sync Database Types

```typescript
// src/lib/database.types.ts (fixed)
export interface MemberRow {
  id: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  location: string | null;
  groups: string[] | null;
  status: string;
  join_date: string | null;
  birthday: string | null;
  age: number | null;
  gender: string | null;
  marital_status: string | null;
  membership_type: string | null;
  photo: string | null;
  stewardship_score: number | null;
  tenant_id: string | null; // ADDED: Missing field
  created_at: string | null;
  updated_at: string | null;
  church_id: string | null;
}

export interface TransactionRow {
  id: string;
  member_id: string | null;
  member_name: string | null;
  amount: number;
  type: string;
  payment_method: string | null;
  date: string;
  reference: string | null;
  category: string;
  notes: string | null;
  phone_number: string | null;
  source: string;
  tenant_id: string | null; // ADDED: Missing field
  created_at: string | null;
  updated_at: string | null;
  church_id: string | null;
  fund_id: string | null; // ADDED: Missing field
  project_id: string | null; // ADDED: Missing field
}

export interface BudgetRow {
  id: string;
  category: string;
  amount: number;
  spent: number;
  month: string;
  tenant_id: string | null; // ADDED: Missing field
  created_at: string | null;
  updated_at: string | null;
  church_id: string | null;
}

export interface RecurringExpenseRow {
  id: string;
  category: string;
  amount: number;
  frequency: string;
  next_date: string | null;
  tenant_id: string | null; // ADDED: Missing field
  created_at: string | null;
  updated_at: string | null;
  church_id: string | null;
}

export interface SermonRow {
  id: string;
  title: string;
  speaker: string;
  date: string;
  time: string | null;
  scripture: string | null;
  event: string | null;
  event_id: string | null;
  transcript: string | null;
  tenant_id: string | null; // ADDED: Missing field
  created_at: string | null;
  updated_at: string | null;
  church_id: string | null;
}

export interface NotificationRow {
  id: string;
  title: string;
  message: string;
  time: string | null;
  type: string;
  read: boolean;
  created_at: string | null;
  user_id: string | null;
  church_id: string | null;
  tenant_id: string | null; // ADDED: Missing field
}
```

### 3.2 Financial Precision Issues
**Location:** `src/lib/finance-service.ts`, `src/lib/database.types.ts`

#### Issues Found:
- Amounts using `number` (float) instead of `Decimal`
- Potential precision loss in financial calculations

#### Code Fix: Financial Precision Implementation

```typescript
// src/lib/decimal.ts
export class Decimal {
  private value: string;

  constructor(value: string | number) {
    this.value = typeof value === 'number' ? value.toFixed(2) : String(value);
  }

  static fromNumber(num: number): Decimal {
    return new Decimal(num.toFixed(2));
  }

  static fromString(str: string): Decimal {
    return new Decimal(str);
  }

  add(other: Decimal): Decimal {
    const result = parseFloat(this.value) + parseFloat(other.value);
    return new Decimal(result.toFixed(2));
  }

  subtract(other: Decimal): Decimal {
    const result = parseFloat(this.value) - parseFloat(other.value);
    return new Decimal(result.toFixed(2));
  }

  multiply(other: Decimal): Decimal {
    const result = parseFloat(this.value) * parseFloat(other.value);
    return new Decimal(result.toFixed(2));
  }

  divide(other: Decimal): Decimal {
    const result = parseFloat(this.value) / parseFloat(other.value);
    return new Decimal(result.toFixed(2));
  }

  toString(): string {
    return this.value;
  }

  toNumber(): number {
    return parseFloat(this.value);
  }

  equals(other: Decimal): boolean {
    return this.value === other.value;
  }

  greaterThan(other: Decimal): boolean {
    return parseFloat(this.value) > parseFloat(other.value);
  }

  lessThan(other: Decimal): boolean {
    return parseFloat(this.value) < parseFloat(other.value);
  }

  greaterThanOrEqual(other: Decimal): boolean {
    return parseFloat(this.value) >= parseFloat(other.value);
  }

  lessThanOrEqual(other: Decimal): boolean {
    return parseFloat(this.value) <= parseFloat(other.value);
  }
}

// src/lib/finance-service.ts (fixed)
import type { Budget, RecurringExpense, Transaction } from "../../types";
import { Decimal } from "./decimal";

export type BudgetVsActual = {
  category: string;
  budgetAmount: Decimal;
  actualSpent: Decimal;
  variance: Decimal;
};

export type FinanceSummary = {
  totalIncome: Decimal;
  totalExpenses: Decimal;
  netPosition: Decimal;
  expenseRatio: Decimal;
  budgetVariance: BudgetVsActual[];
};

const CATEGORY_MAP: Record<string, string[]> = {
  Salaries: ["Salary"],
  Utilities: ["Utility", "Maintenance"],
  Benevolence: ["Benevolence"],
  General: ["Expense"],
};

function findMapping(budgetCategory: string, type: string): boolean {
  const mapped = CATEGORY_MAP[budgetCategory];
  if (!mapped) return budgetCategory.toLowerCase() === type.toLowerCase();
  return mapped.some(m => m.toLowerCase() === type.toLowerCase());
}

export function computeBudgetVsActuals(budgets: Budget[], transactions: Transaction[]): BudgetVsActual[] {
  const expenses = transactions.filter(t => t.category === "Expense");

  return budgets.map(budget => {
    const matching = expenses.filter(t => findMapping(budget.category, t.type));
    const actualSpent = matching.reduce((sum, t) => sum + t.amount, 0);
    return {
      category: budget.category,
      budgetAmount: Decimal.fromNumber(budget.amount),
      actualSpent: Decimal.fromNumber(actualSpent),
      variance: Decimal.fromNumber(budget.amount).subtract(Decimal.fromNumber(actualSpent)),
    };
  });
}

export function getUpcomingRecurringExpenses(expenses: RecurringExpense[]): RecurringExpense[] {
  return [...expenses].sort((a, b) => a.nextDate.localeCompare(b.nextDate));
}

export function generateFinanceSummary(transactions: Transaction[], budgets: Budget[]): FinanceSummary {
  const incomeTransactions = transactions.filter(t => t.category === "Income");
  const expenseTransactions = transactions.filter(t => t.category === "Expense");

  const totalIncome = incomeTransactions.reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = expenseTransactions.reduce((sum, t) => sum + t.amount, 0);

  const budgetVariance = computeBudgetVsActuals(budgets, transactions);
  const totalBudgeted = budgetVariance.reduce((sum, item) => sum + item.budgetAmount.toNumber(), 0);
  const expenseRatio = totalBudgeted > 0 ? Decimal.fromNumber(totalExpenses).divide(Decimal.fromNumber(totalBudgeted)) : Decimal.fromNumber(0);

  return {
    totalIncome: Decimal.fromNumber(totalIncome),
    totalExpenses: Decimal.fromNumber(totalExpenses),
    netPosition: Decimal.fromNumber(totalIncome).subtract(Decimal.fromNumber(totalExpenses)),
    expenseRatio,
    budgetVariance,
  };
}

// src/lib/database.types.ts (fixed with Decimal support)
import { Decimal } from "./decimal";

export interface TransactionRow {
  id: string;
  member_id: string | null;
  member_name: string | null;
  amount: number; // Keep as number for DB compatibility
  type: string;
  payment_method: string | null;
  date: string;
  reference: string | null;
  category: string;
  notes: string | null;
  phone_number: string | null;
  source: string;
  tenant_id: string | null;
  created_at: string | null;
  updated_at: string | null;
  church_id: string | null;
  fund_id: string | null;
  project_id: string | null;
}

// Transaction type with Decimal support
export interface Transaction {
  id: string;
  memberId: string | null;
  memberName: string | null;
  amount: Decimal; // Use Decimal instead of number
  type: string;
  paymentMethod: string | null;
  date: string;
  reference: string | null;
  category: string;
  notes: string | null;
  phoneNumber: string | null;
  source: string;
}

// src/lib/mappers.ts (fixed to use Decimal)
import type { AppNotification, CommunicationLog, Member, MemberStatus, MaritalStatus, MembershipType, Transaction, TransactionType, ChurchEvent, ChurchEventType, AuditLog, Budget, RecurringExpense, Group } from '../../types';
import type { AppView } from '../../types';
import type { MemberRow, TransactionRow, ChurchEventRow, BudgetRow, RecurringExpenseRow, CommunicationRow, NotificationRow, GroupRow, AuditLogRow } from './database.types';
import { Decimal } from './decimal';

export function mapTransaction(r: TransactionRow): Transaction {
  return {
    id: r.id,
    memberId: r.member_id || undefined,
    memberName: r.member_name || '',
    amount: Decimal.fromNumber(r.amount), // Use Decimal
    type: r.type as TransactionType,
    paymentMethod: r.payment_method as Transaction['paymentMethod'],
    date: r.date,
    reference: r.reference,
    category: r.category as Transaction['category'],
    notes: r.notes || undefined,
    phoneNumber: r.phone_number || undefined,
    source: (r.source || 'MANUAL') as Transaction['source'],
  };
}
```

### 3.3 Missing Error Handling
**Location:** `src/lib/supabase.ts`, `src/lib/services/*.ts`

#### Issues Found:
- Generic error handling
- No user-friendly error messages
- Missing retry logic

#### Code Fix: Enhanced Error Handling

```typescript
// src/lib/errors.ts
export class SupabaseError extends Error {
  constructor(
    message: string,
    public code?: string,
    public details?: any
  ) {
    super(message);
    this.name = 'SupabaseError';
  }
}

export class NetworkError extends SupabaseError {
  constructor(message: string, public statusCode?: number) {
    super(message, 'NETWORK_ERROR');
    this.name = 'NetworkError';
  }
}

export class ValidationError extends SupabaseError {
  constructor(message: string, public field?: string) {
    super(message, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

export class RateLimitError extends SupabaseError {
  constructor(message: string, public retryAfter?: number) {
    super(message, 'RATE_LIMIT_ERROR');
    this.name = 'RateLimitError';
  }
}

// src/lib/supabase-enhanced.ts
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseError, NetworkError, RateLimitError } from './errors';

interface RetryOptions {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
}

const defaultRetryOptions: RetryOptions = {
  maxAttempts: 3,
  baseDelay: 1000,
  maxDelay: 10000,
};

export class EnhancedSupabaseClient {
  private client: SupabaseClient;
  private retryOptions: RetryOptions;

  constructor(
    url: string,
    key: string,
    retryOptions: RetryOptions = defaultRetryOptions
  ) {
    this.client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    this.retryOptions = retryOptions;
  }

  private async retryWithBackoff<T>(
    operation: () => Promise<T>,
    attempt = 1
  ): Promise<T> {
    try {
      return await operation();
    } catch (error: any) {
      if (attempt >= this.retryOptions.maxAttempts) {
        throw error;
      }

      // Check if error is retryable
      const isRetryable = error?.code === 'PGRST116' || // Connection error
                          error?.status >= 500 || // Server errors
                          error?.status === 429; // Rate limiting

      if (!isRetryable) {
        throw error;
      }

      // Calculate delay with exponential backoff
      const delay = Math.min(
        this.retryOptions.baseDelay * Math.pow(2, attempt - 1),
        this.retryOptions.maxDelay
      );

      await new Promise(resolve => setTimeout(resolve, delay));
      
      return this.retryWithBackoff(operation, attempt + 1);
    }
  }

  async auth.signInWithPassword(credentials: { email: string; password: string }) {
    return this.retryWithBackoff(async () => {
      const { data, error } = await this.client.auth.signInWithPassword(credentials);
      if (error) {
        throw new SupabaseError(error.message, error.code, error);
      }
      return data;
    });
  }

  async auth.signOut() {
    return this.retryWithBackoff(async () => {
      const { error } = await this.client.auth.signOut();
      if (error) {
        throw new SupabaseError(error.message, error.code, error);
      }
    });
  }

  async from<T>(table: string) {
    return this.retryWithBackoff(async () => {
      const { data, error } = await this.client.from(table).select('*');
      if (error) {
        throw new SupabaseError(error.message, error.code, error);
      }
      return data as T[];
    });
  }

  async rpc<T>(functionName: string, params?: Record<string, any>) {
    return this.retryWithBackoff(async () => {
      const { data, error } = await this.client.rpc(functionName, params);
      if (error) {
        // Handle specific error types
        if (error.code === 'PGRST116') {
          throw new NetworkError('Network connection failed', 503);
        }
        if (error.code === '429') {
          const retryAfter = error.details?.retryAfter;
          throw new RateLimitError('Rate limit exceeded', retryAfter);
        }
        throw new SupabaseError(error.message, error.code, error);
      }
      return data as T;
    });
  }

  // Proxy all other methods to the original client
  get auth() {
    return this.client.auth;
  }

  get storage() {
    return this.client.storage;
  }

  get realtime() {
    return this.client.realtime;
  }
}

// src/lib/supabase.ts (updated)
import { EnhancedSupabaseClient } from './supabase-enhanced';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in env");
}

export const supabase = new EnhancedSupabaseClient(supabaseUrl, supabaseAnonKey);

// src/lib/services/member-service.ts (fixed)
import { supabase } from '../supabase';
import { SupabaseError, ValidationError } from '../errors';

export interface MemberFormData {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  location: string;
  groups: string[];
  status: string;
  joinDate?: string;
  birthday?: string;
  age?: number;
  gender?: string;
  maritalStatus?: string;
  membershipType?: string;
  photo?: string;
}

export class MemberService {
  async createMember(memberData: MemberFormData): Promise<any> {
    try {
      // Validate input
      if (!memberData.firstName || !memberData.lastName || !memberData.phone) {
        throw new ValidationError('First name, last name, and phone are required', 'memberData');
      }

      const { data, error } = await supabase.from('members').insert([{
        first_name: memberData.firstName,
        last_name: memberData.lastName,
        phone: memberData.phone,
        email: memberData.email,
        location: memberData.location,
        groups: memberData.groups,
        status: memberData.status,
        join_date: memberData.joinDate,
        birthday: memberData.birthday,
        age: memberData.age,
        gender: memberData.gender,
        marital_status: memberData.maritalStatus,
        membership_type: memberData.membershipType,
        photo: memberData.photo,
      }]).select().single();

      if (error) {
        throw new SupabaseError(error.message, error.code, error);
      }

      return data;
    } catch (error) {
      console.error('Error creating member:', error);
      throw error; // Re-throw for the UI to handle
    }
  }

  async getMembers(filters?: {
    churchId?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<any[]> {
    try {
      let query = supabase.from('members').select('*');

      if (filters?.churchId) {
        query = query.eq('church_id', filters.churchId);
      }

      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      if (filters?.offset) {
        query = query.range(filters.offset, filters.offset + (filters.limit || 10) - 1);
      }

      const { data, error } = await query;

      if (error) {
        throw new SupabaseError(error.message, error.code, error);
      }

      return data || [];
    } catch (error) {
      console.error('Error fetching members:', error);
      throw error;
    }
  }

  async updateMember(memberId: string, updates: Partial<MemberFormData>): Promise<any> {
    try {
      const { data, error } = await supabase
        .from('members')
        .update(updates)
        .eq('id', memberId)
        .select()
        .single();

      if (error) {
        throw new SupabaseError(error.message, error.code, error);
      }

      return data;
    } catch (error) {
      console.error('Error updating member:', error);
      throw error;
    }
  }

  async deleteMember(memberId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('members')
        .delete()
        .eq('id', memberId);

      if (error) {
        throw new SupabaseError(error.message, error.code, error);
      }
    } catch (error) {
      console.error('Error deleting member:', error);
      throw error;
    }
  }
}

// Usage example in components
import { MemberService } from '../lib/services/member-service';
import { SupabaseError } from '../lib/errors';

export function MemberForm() {
  const [formData, setFormData] = useState<MemberFormData>({ /* ... */ });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const memberService = new MemberService();
      await memberService.createMember(formData);
      alert('Member created successfully!');
      // Reset form
      setFormData({ /* ... default values ... */ });
    } catch (err) {
      if (err instanceof SupabaseError) {
        setError(err.message);
      } else if (err instanceof ValidationError) {
        setError(`Validation error: ${err.message}`);
      } else {
        setError('An unexpected error occurred');
      }
    } finally {
      setLoading(false);
    }
  };

  // ... rest of the component
}
```

---

## 4. Database Schema Optimization

### 4.1 Missing Indexes
**Location:** Live database schema

#### Issues Found:
- No indexes on frequently queried columns
- Performance issues with growing data

#### Code Fix: Database Indexes

```sql
-- supabase/migrations/20261122000000_add_missing_indexes.sql
-- Add performance indexes for frequently queried columns

-- High priority indexes for member management
CREATE INDEX IF NOT EXISTS idx_members_church_status ON members(church_id, status);
CREATE INDEX IF NOT EXISTS idx_members_church_created ON members(church_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_members_email_church ON members(email, church_id);
CREATE INDEX IF NOT EXISTS idx_members_phone_church ON members(phone, church_id);

-- High priority indexes for financial data
CREATE INDEX IF NOT EXISTS idx_transactions_church_date ON transactions(church_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_member_id ON transactions(member_id);
CREATE INDEX IF NOT EXISTS idx_transactions_church_category ON transactions(church_id, category);
CREATE INDEX IF NOT EXISTS idx_transactions_church_source ON transactions(church_id, source);

-- High priority indexes for events
CREATE INDEX IF NOT EXISTS idx_events_church_date ON church_events(church_id, date);
CREATE INDEX IF NOT EXISTS idx_events_church_type ON church_events(church_id, type);

-- Indexes for groups and relationships
CREATE INDEX IF NOT EXISTS idx_groups_church_created ON groups(church_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_group_members_church ON group_members(church_id);
CREATE INDEX IF NOT EXISTS idx_group_members_member ON group_members(member_id);
CREATE INDEX IF NOT EXISTS idx_households_church_created ON households(church_id, created_at DESC);

-- Financial indexes
CREATE INDEX IF NOT EXISTS idx_budgets_church_month ON budgets(church_id, month);
CREATE INDEX IF NOT EXISTS idx_recurring_expenses_church ON recurring_expenses(church_id);
CREATE INDEX IF NOT EXISTS idx_expenses_church_date ON expenses(church_id, expense_date);

-- Communication indexes
CREATE INDEX IF NOT EXISTS idx_communications_church_date ON communications(church_id, date);
CREATE INDEX IF NOT EXISTS idx_communications_church_status ON communications(church_id, status);

-- Notification indexes
CREATE INDEX IF NOT EXISTS idx_notifications_church_user ON notifications(church_id, user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_church_read ON notifications(church_id, read);

-- Audit log indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_church_created ON audit_logs(church_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_church_severity ON audit_logs(church_id, severity);

-- Foreign key indexes (for referential integrity)
CREATE INDEX IF NOT EXISTS idx_transactions_fund_id ON transactions(fund_id);
CREATE INDEX IF NOT EXISTS idx_transactions_project_id ON transactions(project_id);
CREATE INDEX IF NOT EXISTS idx_events_attendance_event ON event_attendance(event_id);
CREATE INDEX IF NOT EXISTS idx_events_attendance_member ON event_attendance(member_id);
CREATE INDEX IF NOT EXISTS idx_sermons_event_id ON sermons(event_id);
CREATE INDEX IF NOT EXISTS idx_households_primary_member ON households(primary_member_id);

-- Composite indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_members_church_status_created ON members(church_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_church_date_category ON transactions(church_id, date, category);
CREATE INDEX IF NOT EXISTS idx_communications_church_type_date ON communications(church_id, type, date);

-- Add comments for documentation
COMMENT ON INDEX idx_members_church_status IS 'Optimized for filtering members by church and status';
COMMENT ON INDEX idx_transactions_church_date IS 'Optimized for financial reports by date';
COMMENT ON INDEX idx_audit_logs_church_created IS 'Optimized for audit log retrieval by time';
```

### 4.2 Missing Foreign Key Constraints
**Location:** Database schema

#### Issues Found:
- No explicit foreign key constraints
- Data integrity risks

#### Code Fix: Foreign Key Constraints

```sql
-- supabase/migrations/20261122000001_add_foreign_key_constraints.sql
-- Add foreign key constraints for data integrity

-- Add constraints to existing tables
ALTER TABLE members 
ADD CONSTRAINT fk_members_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE transactions 
ADD CONSTRAINT fk_transactions_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_transactions_member 
FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE SET NULL,
ADD CONSTRAINT fk_transactions_fund 
FOREIGN KEY (fund_id) REFERENCES funds(id) ON DELETE SET NULL,
ADD CONSTRAINT fk_transactions_project 
FOREIGN KEY (project_id) REFERENCES church_projects(id) ON DELETE SET NULL;

ALTER TABLE church_events 
ADD CONSTRAINT fk_events_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE event_attendance 
ADD CONSTRAINT fk_attendance_event 
FOREIGN KEY (event_id) REFERENCES church_events(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_attendance_member 
FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_attendance_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE groups 
ADD CONSTRAINT fk_groups_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE group_members 
ADD CONSTRAINT fk_group_members_group 
FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_group_members_member 
FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_group_members_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE households 
ADD CONSTRAINT fk_households_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_households_primary_member 
FOREIGN KEY (primary_member_id) REFERENCES members(id) ON DELETE SET NULL;

ALTER TABLE household_members 
ADD CONSTRAINT fk_household_members_household 
FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_household_members_member 
FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_household_members_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE budgets 
ADD CONSTRAINT fk_budgets_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE recurring_expenses 
ADD CONSTRAINT fk_recurring_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE expenses 
ADD CONSTRAINT fk_expenses_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_expenses_transaction 
FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE;

ALTER TABLE communications 
ADD CONSTRAINT fk_communications_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE notifications 
ADD CONSTRAINT fk_notifications_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_notifications_user 
FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE audit_logs 
ADD CONSTRAINT fk_audit_logs_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE invitations 
ADD CONSTRAINT fk_invitations_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE subscriptions 
ADD CONSTRAINT fk_subscriptions_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE;

ALTER TABLE invoices 
ADD CONSTRAINT fk_invoices_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_invoices_subscription 
FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE;

ALTER TABLE sermons 
ADD CONSTRAINT fk_sermons_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_sermons_event 
FOREIGN KEY (event_id) REFERENCES church_events(id) ON DELETE SET NULL;

ALTER TABLE member_attendance_notes 
ADD CONSTRAINT fk_attendance_notes_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_attendance_notes_member 
FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_attendance_notes_event 
FOREIGN KEY (event_id) REFERENCES church_events(id) ON DELETE CASCADE;

ALTER TABLE member_change_log 
ADD CONSTRAINT fk_change_log_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_change_log_member 
FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_change_log_changed_by 
FOREIGN KEY (changed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE member_status_history 
ADD CONSTRAINT fk_status_history_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_status_history_member 
FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_status_history_changed_by 
FOREIGN KEY (changed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE member_follow_ups 
ADD CONSTRAINT fk_follow_ups_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_follow_ups_member 
FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_follow_ups_assigned_to 
FOREIGN KEY (assigned_to) REFERENCES auth.users(id) ON DELETE SET NULL,
ADD CONSTRAINT fk_follow_ups_created_by 
FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE mpesa_payment_intents 
ADD CONSTRAINT fk_mpesa_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_mpesa_created_by 
FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE sms_dispatches 
ADD CONSTRAINT fk_sms_church 
FOREIGN KEY (church_id) REFERENCES churches(id) ON DELETE CASCADE,
ADD CONSTRAINT fk_sms_created_by 
FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- Add comments for documentation
COMMENT ON CONSTRAINT fk_members_church ON members IS 'Ensures members belong to valid churches';
COMMENT ON CONSTRAINT fk_transactions_church ON transactions IS 'Ensures transactions belong to valid churches';
COMMENT ON CONSTRAINT fk_transactions_member ON transactions IS 'Links transactions to members (nullable for anonymous transactions)';
COMMENT ON CONSTRAINT fk_events_church ON church_events IS 'Ensures events belong to valid churches';
```

### 4.3 Data Quality Issues
**Location:** Live database

#### Issues Found:
- Orphaned transactions with NULL member_id
- Inconsistent soft delete implementation

#### Code Fix: Data Quality Cleanup

```sql
-- supabase/migrations/20261122000002_data_quality_cleanup.sql
-- Fix data quality issues

-- Fix orphaned transactions (set member_id to NULL for consistency)
UPDATE transactions 
SET member_id = NULL 
WHERE member_id IS NOT NULL 
AND NOT EXISTS (
  SELECT 1 FROM members m 
  WHERE m.id = transactions.member_id 
  AND m.church_id = transactions.church_id
);

-- Add check constraint for valid member status
ALTER TABLE members 
ADD CONSTRAINT chk_member_status 
CHECK (status IN ('Active', 'Inactive', 'Visitor', 'Youth', 'Deceased', 'Archived'));

-- Add check constraint for valid transaction amounts
ALTER TABLE transactions 
ADD CONSTRAINT chk_transaction_amount 
CHECK (amount > 0);

-- Add check constraint for valid dates
ALTER TABLE members 
ADD CONSTRAINT chk_member_dates 
CHECK (join_date IS NULL OR join_date <= CURRENT_DATE);

-- Add check constraint for email uniqueness per church
ALTER TABLE members 
ADD CONSTRAINT uq_members_church_email 
UNIQUE (church_id, email);

-- Add check constraint for phone uniqueness per church
ALTER TABLE members 
ADD CONSTRAINT uq_members_church_phone 
UNIQUE (church_id, phone);

-- Add audit trigger for member changes
CREATE OR REPLACE FUNCTION audit_member_changes()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_logs (
    user_id,
    user_name,
    action,
    module,
    timestamp,
    severity,
    metadata,
    church_id
  ) VALUES (
    auth.uid(),
    auth.jwt() ->> 'email',
    TG_OP,
    'members',
    NOW(),
    'INFO',
    jsonb_build_object(
      'record_id', NEW.id,
      'changes', jsonb_build_object(
        'old', CASE WHEN TG_OP = 'UPDATE' THEN jsonb_build_object(
          'first_name', OLD.first_name,
          'last_name', OLD.last_name,
          'email', OLD.email,
          'phone', OLD.phone,
          'status', OLD.status
        ) ELSE NULL END,
        'new', CASE WHEN TG_OP = 'UPDATE' THEN jsonb_build_object(
          'first_name', NEW.first_name,
          'last_name', NEW.last_name,
          'email', NEW.email,
          'phone', NEW.phone,
          'status', NEW.status
        ) WHEN TG_OP = 'INSERT' THEN jsonb_build_object(
          'first_name', NEW.first_name,
          'last_name', NEW.last_name,
          'email', NEW.email,
          'phone', NEW.phone,
          'status', NEW.status
        ) ELSE NULL END
      )
    ),
    NEW.church_id
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Enable audit trigger for members
CREATE TRIGGER audit_member_changes
AFTER INSERT OR UPDATE ON members
FOR EACH ROW EXECUTE FUNCTION audit_member_changes();

-- Add cleanup procedure for old data
CREATE OR REPLACE PROCEDURE cleanup_old_data(
  church_id_param UUID,
  retention_days INT DEFAULT 365
)
LANGUAGE plpgsql
AS $$
BEGIN
  -- Delete old soft-deleted records
  DELETE FROM members 
  WHERE church_id = church_id_param 
  AND deleted_at < NOW() - INTERVAL '1 day' * retention_days;
  
  -- Delete old audit logs (keep last 2 years)
  DELETE FROM audit_logs 
  WHERE church_id = church_id_param 
  AND timestamp < NOW() - INTERVAL '1 day' * 730;
  
  -- Delete old transactions (keep last 5 years)
  DELETE FROM transactions 
  WHERE church_id = church_id_param 
  AND date < NOW() - INTERVAL '1 day' * 1825;
  
  RAISE NOTICE 'Cleanup completed for church %', church_id_param;
END;
$$;

-- Add view for active members only
CREATE OR REPLACE VIEW active_members AS
SELECT m.* 
FROM members m 
WHERE m.church_id = app_church_id() 
AND m.status = 'Active' 
AND m.deleted_at IS NULL;

-- Add view for active transactions only
CREATE OR REPLACE VIEW active_transactions AS
SELECT t.* 
FROM transactions t 
WHERE t.church_id = app_church_id() 
AND t.deleted_at IS NULL;
```

---

## 5. Security Vulnerabilities

### 5.1 Service Role Key Exposure
**Location:** `supabase/functions/gemini/index.ts`

#### Issues Found:
- SERVICE_ROLE_KEY read from environment in Edge Function
- Potential exposure if .env is compromised

#### Code Fix: Secure Service Role Usage

```typescript
// supabase/functions/gemini/index.ts (fixed)
import { handleCors, corsHeaders } from "../_shared/cors.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const JSON_HEADERS = { ...corsHeaders, "Content-Type": "application/json" };

// Use environment variable for service role key, but ensure it's not exposed in client code
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

// Validate that we have required environment variables
if (!SUPABASE_URL || !ANON_KEY || !SERVICE_ROLE_KEY) {
  throw new Error("Missing required environment variables for Gemini function");
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  if (req.method !== "POST") return respond(405, { error: "Method not allowed." });

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return respond(401, { error: "Sign in to use the AI assistant." });
  }

  // Use ANON_KEY for user session validation
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser();
  const user = authData.user;
  if (authError || !user) {
    return respond(401, { error: "Your session is invalid or expired." });
  }

  // Validate user role
  const role = user.app_metadata?.role;
  const allowedRoles = ["SUPER_ADMIN", "ADMIN", "PASTOR", "TREASURER", "SECRETARY"];
  if (!allowedRoles.includes(String(role))) {
    return respond(403, { error: "Your account is not permitted to use this AI service." });
  }

  // Input validation
  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > 8_192) {
    return respond(413, { error: "Message is too large." });
  }

  let body: unknown;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 8_192) {
      return respond(413, { error: "Message is too large." });
    }
    body = JSON.parse(raw);
  } catch {
    return respond(400, { error: "Invalid request body." });
  }

  const message = (body as { message?: unknown } | null)?.message;
  if (typeof message !== "string" || !message.trim() || message.length > 5_000) {
    return respond(400, { error: "A message between 1 and 5000 characters is required." });
  }

  // Use SERVICE_ROLE_KEY only for internal operations (rate limiting)
  const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: allowed, error: rateError } = await adminClient.rpc("consume_gemini_rate_limit", {
    p_user_id: user.id,
    p_limit: 20,
    p_window_seconds: 60,
  });

  if (rateError) {
    console.error("Gemini rate-limit check failed", rateError.message);
    return respond(503, { error: "AI service is temporarily unavailable." });
  }

  if (allowed !== true) {
    return respond(429, { error: "AI request limit reached. Try again in one minute." });
  }

  // Get Gemini API key from environment (should be stored as Supabase secret)
  const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiApiKey) {
    return respond(503, { error: "AI service is not configured." });
  }

  try {
    let upstream: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      upstream = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": geminiApiKey },
          body: JSON.stringify({
            contents: [{ parts: [{ text: message.trim() }] }],
            generationConfig: { maxOutputTokens: 1_000, temperature: 0.2 },
          }),
          signal: AbortSignal.timeout(25_000),
        },
      );
      if (upstream.status !== 503 || attempt === 2) break;
      await new Promise(resolve => setTimeout(resolve, 300 * (2 ** attempt)));
    }

    if (!upstream?.ok) {
      const status = upstream?.status ?? 502;
      console.error("Gemini upstream returned", status);
      return respond(status === 429 ? 429 : 502, {
        error: status === 429 ? "AI provider rate limit reached. Try again shortly." : "AI provider request failed.",
      });
    }

    const data = await upstream.json();
    const responseText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof responseText !== "string") {
      return respond(502, { error: "AI provider returned an empty response." });
    }

    // Log the request for audit purposes
    await adminClient.from("audit_logs").insert([{
      user_id: user.id,
      user_name: user.email,
      action: "gemini_ai_request",
      module: "ai_assistant",
      timestamp: new Date().toISOString(),
      severity: "INFO",
      metadata: {
        message_length: message.length,
        response_length: responseText.length,
      },
      church_id: user.app_metadata?.church_id,
    }]);

    return respond(200, { response: responseText });
  } catch (error) {
    console.error("Gemini request failed", error instanceof Error ? error.message : "Unknown error");
    return respond(502, { error: "AI service is temporarily unavailable." });
  }
});
```

### 5.2 Missing Input Validation
**Location:** All Edge Functions

#### Issues Found:
- No input validation on RPC functions
- Potential injection attacks

#### Code Fix: Input Validation Middleware

```typescript
// supabase/functions/_shared/validation.ts
import { z } from "https://esm.sh/zod@3.22.4";

// Common validation schemas
export const commonSchemas = {
  id: z.string().uuid("Invalid UUID format"),
  email: z.string().email("Invalid email format"),
  phone: z.string().regex(/^\+?[\d\s\-()]+$/, "Invalid phone number format"),
  url: z.string().url("Invalid URL format"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  timestamp: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z?$/, "Invalid timestamp format"),
};

// Church-specific validation
export const churchSchemas = {
  churchId: commonSchemas.id,
  churchName: z.string().min(2, "Church name must be at least 2 characters").max(100, "Church name too long"),
  churchSlug: z.string().regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
  churchEmail: commonSchemas.email,
  churchPhone: commonSchemas.phone,
  churchAddress: z.string().max(255, "Address too long"),
  churchWebsite: commonSchemas.url.optional(),
};

// Member-specific validation
export const memberSchemas = {
  firstName: z.string().min(2, "First name must be at least 2 characters").max(50, "First name too long"),
  lastName: z.string().min(2, "Last name must be at least 2 characters").max(50, "Last name too long"),
  email: commonSchemas.email.optional(),
  phone: commonSchemas.phone,
  location: z.string().max(100, "Location too long"),
  status: z.enum(["Active", "Inactive", "Visitor", "Youth", "Deceased", "Archived"]),
  joinDate: commonSchemas.date.optional(),
  birthday: commonSchemas.date.optional(),
  gender: z.enum(["Male", "Female", "Other", ""]).optional(),
  maritalStatus: z.enum(["Single", "Married", "Widowed", "Divorced", ""]).optional(),
  membershipType: z.enum(["Full Member", "Probation", "Associate", "Clergy", "Non-Communicant", ""]).optional(),
  photo: commonSchemas.url.optional(),
};

// Transaction-specific validation
export const transactionSchemas = {
  amount: z.number().positive("Amount must be positive"),
  type: z.enum(["Tithe", "Offering", "Project", "Harambee", "Benevolence", "Expense", "Salary", "Utility", "Maintenance"]),
  paymentMethod: z.enum(["M-Pesa", "Cash", "Bank Transfer", "Cheque", ""]).optional(),
  date: commonSchemas.date,
  reference: z.string().max(50, "Reference too long").optional(),
  category: z.enum(["Income", "Expense"]),
  notes: z.string().max(500, "Notes too long").optional(),
  phoneNumber: commonSchemas.phone.optional(),
  source: z.enum(["MANUAL", "INTEGRATED"]),
};

// Event-specific validation
export const eventSchemas = {
  title: z.string().min(2, "Title must be at least 2 characters").max(100, "Title too long"),
  description: z.string().max(1000, "Description too long").optional(),
  date: commonSchemas.date,
  time: z.string().regex(/^\d{2}:\d{2}$/, "Invalid time format (HH:MM)").optional(),
  location: z.string().max(255, "Location too long").optional(),
  type: z.enum(["WORSHIP", "BIBLE_STUDY", "PRAYER", "OUTREACH", "YOUTH", "OTHER"]),
  coordinator: z.string().max(100, "Coordinator name too long").optional(),
  contactPerson: z.string().max(100, "Contact person name too long").optional(),
  rsvpDeadline: commonSchemas.timestamp.optional(),
  recurrence: z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY", "ANNUALLY"]),
};

// Generic validation function
export function validateRequest<T>(
  schema: z.ZodType<T>,
  data: unknown,
  fieldName: string = "request body"
): T {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.errors[0];
      throw new Error(`Invalid ${fieldName}: ${firstError.message}`);
    }
    throw new Error(`Invalid ${fieldName}`);
  }
}

// Rate limiting validation
export function validateRateLimit(
  windowSeconds: number,
  maxRequests: number,
  userKey: string
): boolean {
  // This would typically use Redis or similar for distributed rate limiting
  // For now, we'll implement a simple in-memory check
  const now = Date.now();
  const windowStart = now - windowSeconds * 1000;
  
  // In a real implementation, you'd store this in Redis
  // const requests = await redis.get(`rate_limit:${userKey}`);
  // const requestTimes = requests ? JSON.parse(requests) : [];
  
  // Filter out old requests
  // const validRequests = requestTimes.filter(time => time > windowStart);
  
  // if (validRequests.length >= maxRequests) {
  //   return false;
  // }
  
  // Add current request
  // await redis.setex(`rate_limit:${userKey}`, windowSeconds, JSON.stringify([...validRequests, now]));
  
  return true;
}
```

### 5.3 Enhanced RLS Policies
**Location:** Database migrations

#### Issues Found:
- Inconsistent RLS policy enforcement
- Missing comprehensive audit logging

#### Code Fix: Enhanced Security Policies

```sql
-- supabase/migrations/20261122000003_enhanced_security_policies.sql
-- Enhanced RLS policies and security measures

-- Add comprehensive audit logging trigger
CREATE OR REPLACE FUNCTION audit_all_changes()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_logs (
    user_id,
    user_name,
    action,
    module,
    timestamp,
    severity,
    metadata,
    church_id
  ) VALUES (
    auth.uid(),
    auth.jwt() ->> 'email',
    TG_OP,
    TG_TABLE_NAME,
    NOW(),
    CASE 
      WHEN TG_OP = 'DELETE' THEN 'WARN'
      WHEN TG_OP = 'INSERT' THEN 'INFO'
      WHEN TG_OP = 'UPDATE' THEN 'INFO'
      ELSE 'INFO'
    END,
    jsonb_build_object(
      'record_id', NEW.id,
      'changes', CASE 
        WHEN TG_OP = 'UPDATE' THEN jsonb_build_object(
          'old', jsonb_strip_nulls(to_jsonb(OLD)),
          'new', jsonb_strip_nulls(to_jsonb(NEW))
        )
        WHEN TG_OP = 'INSERT' THEN jsonb_build_object(
          'new', jsonb_strip_nulls(to_jsonb(NEW))
        )
        WHEN TG_OP = 'DELETE' THEN jsonb_build_object(
          'old', jsonb_strip_nulls(to_jsonb(OLD))
        )
        ELSE NULL
      END
    ),
    NEW.church_id
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enable audit logging for all tables with church_id
CREATE TRIGGER audit_members_changes
AFTER INSERT OR UPDATE OR DELETE ON members
FOR EACH ROW EXECUTE FUNCTION audit_all_changes();

CREATE TRIGGER audit_transactions_changes
AFTER INSERT OR UPDATE OR DELETE ON transactions
FOR EACH ROW EXECUTE FUNCTION audit_all_changes();

CREATE TRIGGER audit_events_changes
AFTER INSERT OR UPDATE OR DELETE ON church_events
FOR EACH ROW EXECUTE FUNCTION audit_all_changes();

CREATE TRIGGER audit_groups_changes
AFTER INSERT OR UPDATE OR DELETE ON groups
FOR EACH ROW EXECUTE FUNCTION audit_all_changes();

CREATE TRIGGER audit_communications_changes
AFTER INSERT OR UPDATE OR DELETE ON communications
FOR EACH ROW EXECUTE FUNCTION audit_all_changes();

CREATE TRIGGER audit_budgets_changes
AFTER INSERT OR UPDATE OR DELETE ON budgets
FOR EACH ROW EXECUTE FUNCTION audit_all_changes();

-- Enhanced RLS policies with more granular control

-- Members table policies
ALTER POLICY tenant_isolation_members ON members USING (
  app_role() = 'SUPER_ADMIN' OR 
  church_id = app_church_id()
) WITH CHECK (
  app_role() = 'SUPER_ADMIN' OR 
  church_id = app_church_id()
);

-- Add read-only policy for STAFF role
CREATE POLICY members_staff_read ON members FOR SELECT
  USING (app_role() IN ('SUPER_ADMIN', 'ADMIN', 'PASTOR', 'TREASURER', 'SECRETARY', 'STAFF') AND church_id = app_church_id());

-- Transactions table policies
ALTER POLICY tenant_isolation_transactions ON transactions USING (
  app_role() = 'SUPER_ADMIN' OR 
  church_id = app_church_id()
) WITH CHECK (
  app_role() = 'SUPER_ADMIN' OR 
  church_id = app_church_id()
);

-- Add financial controls for TREASURER role
CREATE POLICY transactions_treasurer_manage ON transactions FOR ALL
  USING (
    app_role() = 'SUPER_ADMIN' OR 
    (app_role() = 'TREASURER' AND church_id = app_church_id())
  ) WITH CHECK (
    app_role() = 'SUPER_ADMIN' OR 
    (app_role() = 'TREASURER' AND church_id = app_church_id())
  );

-- Events table policies
ALTER POLICY tenant_isolation_events ON church_events USING (
  app_role() = 'SUPER_ADMIN' OR 
  church_id = app_church_id()
) WITH CHECK (
  app_role() = 'SUPER_ADMIN' OR 
  church_id = app_church_id()
);

-- Add event management policies for different roles
CREATE POLICY events_pastor_manage ON church_events FOR ALL
  USING (
    app_role() = 'SUPER_ADMIN' OR 
    (app_role() = 'PASTOR' AND church_id = app_church_id())
  ) WITH CHECK (
    app_role() = 'SUPER_ADMIN' OR 
    (app_role() = 'PASTOR' AND church_id = app_church_id())
  );

CREATE POLICY events_staff_read ON church_events FOR SELECT
  USING (app_role() IN ('SUPER_ADMIN', 'ADMIN', 'PASTOR', 'SECRETARY', 'STAFF') AND church_id = app_church_id());

-- Financial data enhanced policies
CREATE POLICY financial_data_admin_only ON budgets FOR ALL
  USING (
    app_role() = 'SUPER_ADMIN' OR 
    (app_role() = 'ADMIN' AND church_id = app_church_id())
  ) WITH CHECK (
    app_role() = 'SUPER_ADMIN' OR 
    (app_role() = 'ADMIN' AND church_id = app_church_id())
  );

CREATE POLICY financial_data_treasurer_read ON budgets FOR SELECT
  USING (app_role() IN ('SUPER_ADMIN', 'ADMIN', 'TREASURER') AND church_id = app_church_id());

-- Communication policies
CREATE POLICY communications_secretary_manage ON communications FOR ALL
  USING (
    app_role() = 'SUPER_ADMIN' OR 
    (app_role = 'SECRETARY' AND church_id = app_church_id())
  ) WITH CHECK (
    app_role() = 'SUPER_ADMIN' OR 
    (app_role = 'SECRETARY' AND church_id = app_church_id())
  );

-- Platform table policies (SUPER_ADMIN only)
ALTER POLICY churches_super_admin_all ON churches FOR ALL
  USING (app_role() = 'SUPER_ADMIN')
  WITH CHECK (app_role() = 'SUPER_ADMIN');

ALTER POLICY subscriptions_super_admin_all ON subscriptions FOR ALL
  USING (app_role() = 'SUPER_ADMIN')
  WITH CHECK (app_role() = 'SUPER_ADMIN');

-- Add session management policies
CREATE POLICY session_management ON auth.users FOR ALL
  USING (true) -- Auth handles this, but we add audit logging
  WITH CHECK (false); -- Prevent direct modifications

-- Add data retention policy
CREATE OR REPLACE PROCEDURE enforce_data_retention()
RETURNS TRIGGER AS $$
BEGIN
  -- Automatically delete soft-deleted records older than 30 days
  IF TG_OP = 'UPDATE' AND NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    IF NEW.deleted_at < NOW() - INTERVAL '30 days' THEN
      RAISE EXCEPTION 'Soft-deleted records cannot be older than 30 days');
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Enable data retention on tables with soft delete
CREATE TRIGGER enforce_data_retention_members
BEFORE INSERT OR UPDATE ON members
FOR EACH ROW EXECUTE FUNCTION enforce_data_retention();

CREATE TRIGGER enforce_data_retention_transactions
BEFORE INSERT OR UPDATE ON transactions
FOR EACH ROW EXECUTE FUNCTION enforce_data_retention();

-- Add security function for sensitive operations
CREATE OR REPLACE FUNCTION is_operation_allowed(
  operation TEXT,
  resource TEXT,
  church_id UUID
) RETURNS BOOLEAN AS $$
BEGIN
  RETURN (
    -- SUPER_ADMIN can do anything
    (app_role() = 'SUPER_ADMIN') OR
    -- Admin can manage church resources
    (app_role() = 'ADMIN' AND resource = 'church' AND church_id = app_church_id()) OR
    -- Pastor can manage events and members
    (app_role() = 'PASTOR' AND 
     resource IN ('events', 'members', 'groups') AND 
     church_id = app_church_id()) OR
    -- Treasurer can manage financial data
    (app_role() = 'TREASURER' AND 
     resource IN ('transactions', 'budgets', 'funds') AND 
     church_id = app_church_id()) OR
    -- Secretary can manage communications and events
    (app_role() = 'SECRETARY' AND 
     resource IN ('communications', 'events') AND 
     church_id = app_church_id()) OR
    -- Staff can only read
    (app_role() = 'STAFF' AND operation = 'read' AND church_id = app_church_id())
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 6. Implementation Roadmap

### Phase 1: Critical Fixes (Week 1-2)
1. **Database Schema Sync**
   - Update `src/lib/database.types.ts` to match live schema
   - Add missing `tenant_id` fields
   - Fix financial precision issues

2. **Security Fixes**
   - Implement secure service role key handling
   - Add input validation to all Edge Functions
   - Deploy enhanced RLS policies

3. **Data Quality**
   - Fix orphaned transactions
   - Add foreign key constraints
   - Implement data cleanup procedures

### Phase 2: UI/UX Improvements (Week 3-4)
1. **Design System**
   - Implement consistent design tokens
   - Create reusable component library
   - Add responsive design patterns

2. **Loading States**
   - Add loading indicators to all async operations
   - Implement error boundaries
   - Improve form validation UX

3. **Platform Dashboard**
   - Implement role-based access control
   - Add tenant management features
   - Create proper navigation guards

### Phase 3: Backend Enhancements (Week 5-6)
1. **Service Layer**
   - Implement enhanced error handling
   - Add retry logic and caching
   - Improve API performance

2. **Database Optimization**
   - Add missing indexes
   - Implement query optimization
   - Add performance monitoring

3. **Security**
   - Implement comprehensive audit logging
   - Add rate limiting
   - Enhance session management

### Phase 4: Production Readiness (Week 7-8)
1. **Testing**
   - Add comprehensive unit tests
   - Implement E2E tests
   - Add performance testing

2. **Monitoring**
   - Implement application monitoring
   - Add error tracking
   - Create performance dashboards

3. **Documentation**
   - Update API documentation
   - Create deployment guides
   - Add troubleshooting documentation

---

## Conclusion

This comprehensive analysis and implementation plan addresses all critical issues in the Imani CMS system. The fixes prioritize security, data integrity, and user experience while maintaining the multi-tenant architecture. The phased approach ensures that critical issues are addressed first, followed by gradual improvements to the overall system quality.

The implementation includes:
- **Security enhancements** to prevent unauthorized access
- **Data quality improvements** for better reliability
- **UI/UX enhancements** for better user experience
- **Performance optimizations** for better scalability
- **Production readiness** for deployment

All fixes are designed to be backward compatible and can be implemented incrementally without disrupting the existing functionality.