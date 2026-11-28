import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { hasPermission } from '../permissions';
import { UserRole } from '../permissions';

interface PlatformGuardProps {
  children: React.ReactNode;
  requiredPermissions?: { resource: string; action: 'read' | 'write' | 'delete' }[];
  fallback?: React.ReactNode;
  requireAuth?: boolean;
}

export function PlatformGuard({ 
  children, 
  requiredPermissions = [], 
  fallback,
  requireAuth = true
}: PlatformGuardProps) {
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    const checkPermissions = async () => {
      try {
        // Check if user is authenticated
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        
        if (authError || !user) {
          if (requireAuth) {
            setHasAccess(false);
            return;
          }
          // If auth not required and no user, allow access
          setHasAccess(true);
          return;
        }

        // Get user role from app metadata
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
  }, [requiredPermissions, requireAuth]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!hasAccess) {
    return fallback || (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-lg font-medium text-red-800">Access Denied</h3>
            <div className="mt-2 text-sm text-red-700">
              <p>
                {requireAuth && !userRole ? 'You must be logged in to access this resource.' : 
                 requiredPermissions.length > 0 ? 'You don\'t have permission to access this resource.' :
                 'You don\'t have access to this resource.'}
              </p>
              {requiredPermissions.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs text-red-600">Required permissions:</p>
                  <ul className="mt-1 text-xs text-red-600">
                    {requiredPermissions.map((perm, index) => (
                      <li key={index}>
                        {perm.resource}: {perm.action}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}