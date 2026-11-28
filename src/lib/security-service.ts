import { supabase } from './supabase';

export interface SecurityConfig {
  passwordPolicy: {
    minLength: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireNumbers: boolean;
    requireSpecialChars: boolean;
    expireDays: number;
    preventReuse: number;
  };
  sessionPolicy: {
    timeoutMinutes: number;
    concurrentSessions: boolean;
    rememberMeDays: number;
  };
  loginPolicy: {
    maxAttempts: number;
    lockoutMinutes: number;
    require2FA: boolean;
  };
  dataRetention: {
    auditLogsDays: number;
    loginLogsDays: number;
    backupRetentionDays: number;
  };
}

export interface LoginAttempt {
  id: string;
  email: string;
  ip_address: string;
  user_agent: string;
  success: boolean;
  timestamp: string;
  failure_reason?: string;
}

export interface SecurityEvent {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  details: Record<string, any>;
  ip_address: string;
  user_agent: string;
  timestamp: string;
  resolved: boolean;
}

export class SecurityService {
  private config: SecurityConfig;

  constructor(config?: Partial<SecurityConfig>) {
    this.config = {
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireLowercase: true,
        requireNumbers: true,
        requireSpecialChars: false,
        expireDays: 90,
        preventReuse: 5,
      },
      sessionPolicy: {
        timeoutMinutes: 60,
        concurrentSessions: false,
        rememberMeDays: 30,
      },
      loginPolicy: {
        maxAttempts: 5,
        lockoutMinutes: 15,
        require2FA: false,
      },
      dataRetention: {
        auditLogsDays: 365,
        loginLogsDays: 90,
        backupRetentionDays: 30,
      },
      ...config,
    };
  }

  // Password validation
  validatePassword(password: string, username?: string, email?: string): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // Check minimum length
    if (password.length < this.config.passwordPolicy.minLength) {
      errors.push(`Password must be at least ${this.config.passwordPolicy.minLength} characters long`);
    }

    // Check uppercase requirement
    if (this.config.passwordPolicy.requireUppercase && !/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    // Check lowercase requirement
    if (this.config.passwordPolicy.requireLowercase && !/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    // Check number requirement
    if (this.config.passwordPolicy.requireNumbers && !/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    // Check special character requirement
    if (this.config.passwordPolicy.requireSpecialChars && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    // Check against username/email
    if (username && password.toLowerCase().includes(username.toLowerCase())) {
      errors.push('Password cannot contain username');
    }

    if (email && password.toLowerCase().includes(email.split('@')[0].toLowerCase())) {
      errors.push('Password cannot contain email address');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  // Check password history
  async checkPasswordHistory(userId: string, newPassword: string): Promise<boolean> {
    if (this.config.passwordPolicy.preventReuse <= 0) {
      return true;
    }

    const { data, error } = await supabase
      .from('password_history')
      .select('password_hash')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(this.config.passwordPolicy.preventReuse);

    if (error) throw error;

    // Hash the new password to compare
    const newPasswordHash = await this.hashPassword(newPassword);

    // Check if new password matches any of the previous ones
    const isReused = data?.some(
      record => record.password_hash === newPasswordHash
    ) ?? false;

    return !isReused;
  }

  // Save password to history
  async savePasswordHistory(userId: string, password: string): Promise<void> {
    const passwordHash = await this.hashPassword(password);
    const { error } = await supabase
      .from('password_history')
      .insert({
        user_id: userId,
        password_hash: passwordHash,
        created_at: new Date().toISOString(),
      });

    if (error) throw error;
  }

  // Login attempt tracking
  async logLoginAttempt(
    email: string,
    success: boolean,
    ipAddress: string,
    userAgent: string,
    failureReason?: string
  ): Promise<void> {
    const { error } = await supabase
      .from('login_attempts')
      .insert({
        email,
        success,
        ip_address: ipAddress,
        user_agent: userAgent,
        failure_reason: failureReason,
        timestamp: new Date().toISOString(),
      });

    if (error) throw error;

    // Check for suspicious activity
    if (!success) {
      await this.checkSuspiciousActivity(email, ipAddress);
    }
  }

  // Check for suspicious login patterns
  private async checkSuspiciousActivity(email: string, ipAddress: string): Promise<void> {
    const { data, error } = await supabase
      .from('login_attempts')
      .select('*')
      .eq('email', email)
      .gte('timestamp', new Date(Date.now() - 15 * 60 * 1000).toISOString()); // Last 15 minutes

    if (error) return;

    const recentFailures = data.filter(attempt => !attempt.success);
    
    if (recentFailures.length >= this.config.loginPolicy.maxAttempts) {
      // Lock the account
      await this.lockAccount(email, this.config.loginPolicy.lockoutMinutes);
      
      // Log security event
      await this.logSecurityEvent('account_lockout', 'high', 
        `Account locked due to multiple failed login attempts`, 
        { email, ipAddress, attempts: recentFailures.length }
      );
    }
  }

  // Lock account
  async lockAccount(email: string, durationMinutes: number): Promise<void> {
    const lockUntil = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();
    
    const { error } = await supabase
      .from('user_lockouts')
      .insert({
        email,
        locked_until: lockUntil,
        reason: 'multiple_failed_logins',
        created_at: new Date().toISOString(),
      });

    if (error) throw error;
  }

  // Check if account is locked
  async isAccountLocked(email: string): Promise<{ isLocked: boolean; lockUntil?: Date }> {
    const { data, error } = await supabase
      .from('user_lockouts')
      .select('locked_until')
      .eq('email', email)
      .gte('locked_until', new Date().toISOString())
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      throw error;
    }

    if (!data) {
      return { isLocked: false };
    }

    return {
      isLocked: true,
      lockUntil: new Date(data.locked_until),
    };
  }

  // Log security event
  async logSecurityEvent(
    type: string,
    severity: SecurityEvent['severity'],
    description: string,
    details: Record<string, any>,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const { error } = await supabase
      .from('security_events')
      .insert({
        type,
        severity,
        description,
        details,
        ip_address: ipAddress,
        user_agent: userAgent,
        timestamp: new Date().toISOString(),
        resolved: false,
      });

    if (error) throw error;
  }

  // Get security events
  async getSecurityEvents(
    filters?: {
      type?: string;
      severity?: SecurityEvent['severity'];
      resolved?: boolean;
      startDate?: string;
      endDate?: string;
    },
    limit = 100
  ): Promise<SecurityEvent[]> {
    let query = supabase
      .from('security_events')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(limit);

    if (filters) {
      if (filters.type) query = query.eq('type', filters.type);
      if (filters.severity) query = query.eq('severity', filters.severity);
      if (filters.resolved !== undefined) query = query.eq('resolved', filters.resolved);
      if (filters.startDate) query = query.gte('timestamp', filters.startDate);
      if (filters.endDate) query = query.lte('timestamp', filters.endDate);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  // Resolve security event
  async resolveSecurityEvent(eventId: string): Promise<void> {
    const { error } = await supabase
      .from('security_events')
      .update({ resolved: true, resolved_at: new Date().toISOString() })
      .eq('id', eventId);

    if (error) throw error;
  }

  // Get security statistics
  async getSecurityStats(timeRange = '7d'): Promise<{
    totalEvents: number;
    bySeverity: Record<string, number>;
    byType: Record<string, number>;
    resolvedEvents: number;
    unresolvedEvents: number;
    failedLogins: number;
    lockedAccounts: number;
  }> {
    const startDate = new Date(Date.now() - parseInt(timeRange) * 24 * 60 * 60 * 1000);

    const [events, failedLogins, lockedAccounts] = await Promise.all([
      supabase
        .from('security_events')
        .select('*')
        .gte('timestamp', startDate.toISOString()),
      
      supabase
        .from('login_attempts')
        .select('*')
        .eq('success', false)
        .gte('timestamp', startDate.toISOString()),
      
      supabase
        .from('user_lockouts')
        .select('*')
        .gte('created_at', startDate.toISOString()),
    ]);

    const stats = {
      totalEvents: events.data?.length || 0,
      bySeverity: {} as Record<string, number>,
      byType: {} as Record<string, number>,
      resolvedEvents: events.data?.filter(e => e.resolved).length || 0,
      unresolvedEvents: events.data?.filter(e => !e.resolved).length || 0,
      failedLogins: failedLogins.data?.length || 0,
      lockedAccounts: lockedAccounts.data?.length || 0,
    };

    // Count by severity
    events.data?.forEach(event => {
      stats.bySeverity[event.severity] = (stats.bySeverity[event.severity] || 0) + 1;
    });

    // Count by type
    events.data?.forEach(event => {
      stats.byType[event.type] = (stats.byType[event.type] || 0) + 1;
    });

    return stats;
  }

  // Clean up old data
  async cleanupOldData(): Promise<void> {
    const now = new Date();

    // Clean up old login attempts
    await supabase
      .from('login_attempts')
      .delete()
      .lt('timestamp', new Date(now.getTime() - this.config.dataRetention.loginLogsDays * 24 * 60 * 60 * 1000).toISOString());

    // Clean up old password history
    await supabase
      .from('password_history')
      .delete()
      .lt('created_at', new Date(now.getTime() - this.config.passwordPolicy.expireDays * 24 * 60 * 60 * 1000).toISOString());

    // Clean up old resolved security events
    await supabase
      .from('security_events')
      .delete()
      .lt('resolved_at', new Date(now.getTime() - this.config.dataRetention.auditLogsDays * 24 * 60 * 60 * 1000).toISOString());
  }

  // Helper function to hash password
  private async hashPassword(password: string): Promise<string> {
    // In a real implementation, use a proper password hashing library
    // For now, return a simple hash (NOT for production use)
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
}

// Create a default instance
export const securityService = new SecurityService();