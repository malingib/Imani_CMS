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
    { resource: 'events', actions: ['read', 'write', 'delete'] },
    { resource: 'groups', actions: ['read', 'write', 'delete'] },
    { resource: 'communications', actions: ['read', 'write', 'delete'] },
    { resource: 'settings', actions: ['read', 'write'] },
    { resource: 'platform', actions: ['read', 'write'] },
  ],
  ADMIN: [
    { resource: 'churches', actions: ['read', 'write'] },
    { resource: 'members', actions: ['read', 'write'] },
    { resource: 'finance', actions: ['read', 'write'] },
    { resource: 'events', actions: ['read', 'write'] },
    { resource: 'groups', actions: ['read', 'write'] },
    { resource: 'communications', actions: ['read', 'write'] },
    { resource: 'settings', actions: ['read'] },
  ],
  PASTOR: [
    { resource: 'members', actions: ['read', 'write'] },
    { resource: 'events', actions: ['read', 'write'] },
    { resource: 'groups', actions: ['read', 'write'] },
    { resource: 'communications', actions: ['read', 'write'] },
    { resource: 'sermons', actions: ['read', 'write'] },
  ],
  TREASURER: [
    { resource: 'finance', actions: ['read', 'write'] },
    { resource: 'members', actions: ['read'] },
    { resource: 'transactions', actions: ['read', 'write'] },
    { resource: 'budgets', actions: ['read', 'write'] },
    { resource: 'reports', actions: ['read'] },
  ],
  SECRETARY: [
    { resource: 'members', actions: ['read', 'write'] },
    { resource: 'events', actions: ['read', 'write'] },
    { resource: 'groups', actions: ['read', 'write'] },
    { resource: 'communications', actions: ['read', 'write'] },
    { resource: 'notifications', actions: ['read', 'write'] },
  ],
  STAFF: [
    { resource: 'members', actions: ['read'] },
    { resource: 'events', actions: ['read'] },
    { resource: 'groups', actions: ['read'] },
    { resource: 'communications', actions: ['read'] },
    { resource: 'notifications', actions: ['read'] },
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

// Helper function to check multiple permissions
export function hasPermissions(userRole: UserRole, permissions: { resource: string; action: 'read' | 'write' | 'delete' }[]): boolean {
  return permissions.every(({ resource, action }) => 
    hasPermission(userRole, resource, action)
  );
}

// Resource definitions for better type safety
export const RESOURCES = {
  CHURCHES: 'churches',
  MEMBERS: 'members',
  FINANCE: 'finance',
  EVENTS: 'events',
  GROUPS: 'groups',
  COMMUNICATIONS: 'communications',
  SETTINGS: 'settings',
  PLATFORM: 'platform',
  SERMONS: 'sermons',
  TRANSACTIONS: 'transactions',
  BUDGETS: 'budgets',
  REPORTS: 'reports',
  NOTIFICATIONS: 'notifications',
} as const;

export type Resource = typeof RESOURCES[keyof typeof RESOURCES];