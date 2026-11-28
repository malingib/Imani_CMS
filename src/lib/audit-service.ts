import { supabase } from './supabase';

export interface AuditLog {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  action: string;
  module: string;
  entity_type: string;
  entity_id: string;
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  metadata?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
}

export async function logAuditEvent(params: {
  userId: string;
  userName: string;
  userEmail: string;
  action: string;
  module: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  severity?: AuditLog['severity'];
}) {
  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .insert({
        user_id: params.userId,
        user_name: params.userName,
        user_email: params.userEmail,
        action: params.action,
        module: params.module,
        entity_type: params.entityType,
        entity_id: params.entityId,
        old_values: params.oldValues,
        new_values: params.newValues,
        metadata: params.metadata,
        ip_address: params.ipAddress,
        user_agent: params.userAgent,
        timestamp: new Date().toISOString(),
        severity: params.severity || 'info',
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to log audit event:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Failed to log audit event:', error);
    return null;
  }
}

export async function getAuditLogs(
  filters?: {
    userId?: string;
    module?: string;
    action?: string;
    entityType?: string;
    startDate?: string;
    endDate?: string;
    severity?: AuditLog['severity'];
  },
  limit = 100,
  offset = 0
): Promise<AuditLog[]> {
  let query = supabase
    .from('audit_logs')
    .select('*')
    .order('timestamp', { ascending: false })
    .range(offset, offset + limit - 1);

  if (filters) {
    if (filters.userId) query = query.eq('user_id', filters.userId);
    if (filters.module) query = query.eq('module', filters.module);
    if (filters.action) query = query.eq('action', filters.action);
    if (filters.entityType) query = query.eq('entity_type', filters.entityType);
    if (filters.startDate) query = query.gte('timestamp', filters.startDate);
    if (filters.endDate) query = query.lte('timestamp', filters.endDate);
    if (filters.severity) query = query.eq('severity', filters.severity);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function getAuditStats(timeRange = '7d') {
  const now = new Date();
  const startDate = new Date(now.getTime() - parseInt(timeRange) * 24 * 60 * 60 * 1000);

  const { data, error } = await supabase
    .from('audit_logs')
    .select('severity, module')
    .gte('timestamp', startDate.toISOString());

  if (error) throw new Error(error.message);

  // Calculate statistics
  const stats = {
    total: data?.length || 0,
    bySeverity: {
      info: 0,
      warning: 0,
      error: 0,
      critical: 0,
    },
    byModule: {} as Record<string, number>,
  };

  data?.forEach((log) => {
    // Count by severity
    if (stats.bySeverity[log.severity] !== undefined) {
      stats.bySeverity[log.severity]++;
    }

    // Count by module
    stats.byModule[log.module] = (stats.byModule[log.module] || 0) + 1;
  });

  return stats;
}

// Helper functions for common audit events
export const auditActions = {
  // User actions
  USER_LOGIN: 'user.login',
  USER_LOGOUT: 'user.logout',
  USER_CREATE: 'user.create',
  USER_UPDATE: 'user.update',
  USER_DELETE: 'user.delete',
  USER_PASSWORD_CHANGE: 'user.password_change',

  // Church actions
  CHURCH_CREATE: 'church.create',
  CHURCH_UPDATE: 'church.update',
  CHURCH_DELETE: 'church.delete',
  CHURCH_SUSPEND: 'church.suspend',
  CHURCH_UNSUSPEND: 'church.unsuspend',

  // Team actions
  TEAM_CREATE: 'team.create',
  TEAM_UPDATE: 'team.update',
  TEAM_DELETE: 'team.delete',
  TEAM_MEMBER_ADD: 'team.member.add',
  TEAM_MEMBER_REMOVE: 'team.member.remove',
  TEAM_MEMBER_ROLE_UPDATE: 'team.member.role_update',

  // Subscription actions
  SUBSCRIPTION_CREATE: 'subscription.create',
  SUBSCRIPTION_UPDATE: 'subscription.update',
  SUBSCRIPTION_CANCEL: 'subscription.cancel',
  SUBSCRIPTION_RENEW: 'subscription.renew',
  SUBSCRIPTION_SUSPEND: 'subscription.suspend',
  SUBSCRIPTION_UNSUSPEND: 'subscription.unsuspend',

  // Member actions
  MEMBER_CREATE: 'member.create',
  MEMBER_UPDATE: 'member.update',
  MEMBER_DELETE: 'member.delete',

  // System actions
  SYSTEM_CONFIG_UPDATE: 'system.config.update',
  BACKUP_CREATE: 'backup.create',
  BACKUP_RESTORE: 'backup.restore',
};

export const auditModules = {
  AUTH: 'auth',
  CHURCH: 'church',
  TEAM: 'team',
  SUBSCRIPTION: 'subscription',
  MEMBER: 'member',
  SYSTEM: 'system',
  PLATFORM: 'platform',
};

// Helper to log common events
export async function logUserAction(
  userId: string,
  userName: string,
  userEmail: string,
  action: string,
  module: string,
  entityType: string,
  entityId: string,
  details?: {
    oldValues?: Record<string, any>;
    newValues?: Record<string, any>;
    metadata?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
    severity?: AuditLog['severity'];
  }
) {
  return await logAuditEvent({
    userId,
    userName,
    userEmail,
    action,
    module,
    entityType,
    entityId,
    ...(details || {}),
  });
}