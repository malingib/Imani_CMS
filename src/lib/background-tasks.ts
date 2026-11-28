import { supabase } from './supabase';
import { auditActions, auditModules, logUserAction } from './audit-service';

export interface Task {
  id: string;
  name: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  scheduledAt: string;
  startedAt?: string;
  completedAt?: string;
  lastRunAt?: string;
  nextRunAt?: string;
  interval?: string; // ISO 8601 duration
  maxRetries: number;
  retryCount: number;
  payload?: Record<string, any>;
  result?: any;
  error?: string;
}

export interface TaskSchedule {
  id: string;
  taskId: string;
  cronExpression: string;
  isActive: boolean;
  lastRunAt?: string;
  nextRunAt?: string;
  timezone: string;
}

export class BackgroundTaskService {
  private tasks: Map<string, Task> = new Map();
  private schedules: Map<string, TaskSchedule> = new Map();
  private isRunning = false;

  constructor() {
    this.initializeDefaultTasks();
  }

  private initializeDefaultTasks() {
    // Define default tasks
    const defaultTasks: Task[] = [
      {
        id: 'cleanup-old-files',
        name: 'Cleanup Old Files',
        description: 'Delete files older than 1 year',
        status: 'pending',
        scheduledAt: new Date().toISOString(),
        maxRetries: 3,
        retryCount: 0,
        interval: 'P7D', // Run weekly
      },
      {
        id: 'cleanup-old-registration-requests',
        name: 'Cleanup Registration Requests',
        description: 'Delete rejected registration requests older than 30 days',
        status: 'pending',
        scheduledAt: new Date().toISOString(),
        maxRetries: 3,
        retryCount: 0,
        interval: 'P1D', // Run daily
      },
      {
        id: 'cleanup-old-audit-logs',
        name: 'Cleanup Audit Logs',
        description: 'Delete old audit logs based on retention policy',
        status: 'pending',
        scheduledAt: new Date().toISOString(),
        maxRetries: 3,
        retryCount: 0,
        interval: 'P1D', // Run daily
      },
      {
        id: 'send-renewal-reminders',
        name: 'Send Renewal Reminders',
        description: 'Send email reminders for subscriptions expiring soon',
        status: 'pending',
        scheduledAt: new Date().toISOString(),
        maxRetries: 3,
        retryCount: 0,
        interval: 'P1D', // Run daily
      },
      {
        id: 'generate-monthly-reports',
        name: 'Generate Monthly Reports',
        description: 'Generate and send monthly activity reports',
        status: 'pending',
        scheduledAt: new Date().toISOString(),
        maxRetries: 3,
        retryCount: 0,
        interval: 'P1M', // Run monthly
      },
    ];

    defaultTasks.forEach(task => {
      this.tasks.set(task.id, task);
    });

    // Define default schedules
    const defaultSchedules: TaskSchedule[] = [
      {
        id: 'schedule-cleanup-old-files',
        taskId: 'cleanup-old-files',
        cronExpression: '0 2 * * 0', // Every Sunday at 2 AM
        isActive: true,
        timezone: 'Africa/Nairobi',
      },
      {
        id: 'schedule-cleanup-old-registration-requests',
        taskId: 'cleanup-old-registration-requests',
        cronExpression: '0 3 * * *', // Daily at 3 AM
        isActive: true,
        timezone: 'Africa/Nairobi',
      },
      {
        id: 'schedule-cleanup-old-audit-logs',
        taskId: 'cleanup-old-audit-logs',
        cronExpression: '0 4 * * *', // Daily at 4 AM
        isActive: true,
        timezone: 'Africa/Nairobi',
      },
      {
        id: 'schedule-send-renewal-reminders',
        taskId: 'send-renewal-reminders',
        cronExpression: '0 9 * * *', // Daily at 9 AM
        isActive: true,
        timezone: 'Africa/Nairobi',
      },
      {
        id: 'schedule-generate-monthly-reports',
        taskId: 'generate-monthly-reports',
        cronExpression: '0 10 1 * *', // First day of month at 10 AM
        isActive: true,
        timezone: 'Africa/Nairobi',
      },
    ];

    defaultSchedules.forEach(schedule => {
      this.schedules.set(schedule.id, schedule);
    });
  }

  async startScheduler(): Promise<void> {
    if (this.isRunning) return;

    this.isRunning = true;
    console.log('Background task scheduler started');

    // Main scheduler loop
    while (this.isRunning) {
      try {
        await this.runScheduledTasks();
        await new Promise(resolve => setTimeout(resolve, 60000)); // Check every minute
      } catch (error) {
        console.error('Error in scheduler loop:', error);
        await new Promise(resolve => setTimeout(resolve, 300000)); // Wait 5 minutes on error
      }
    }
  }

  async stopScheduler(): Promise<void> {
    this.isRunning = false;
    console.log('Background task scheduler stopped');
  }

  private async runScheduledTasks(): Promise<void> {
    const now = new Date();
    
    for (const schedule of this.schedules.values()) {
      if (!schedule.isActive) continue;

      // Check if it's time to run this task
      if (schedule.nextRunAt && new Date(schedule.nextRunAt) <= now) {
        const task = this.tasks.get(schedule.taskId);
        if (task) {
          await this.executeTask(task.id);
          
          // Update next run time
          const nextRun = this.calculateNextRun(schedule.cronExpression, schedule.timezone);
          schedule.nextRunAt = nextRun.toISOString();
          schedule.lastRunAt = now.toISOString();
          
          // Save updated schedule
          await this.saveSchedule(schedule);
        }
      }
    }
  }

  private calculateNextRun(cronExpression: string, timezone: string): Date {
    // Simple implementation - in production, use a proper cron library
    const now = new Date();
    
    // Parse cron expression (simplified)
    const parts = cronExpression.split(' ');
    if (parts.length !== 5) return now;

    // This is a simplified implementation
    // In production, use a library like node-cron or cron-parser
    const [minute, hour, day, month, weekday] = parts;
    
    // For now, just add 1 day as a fallback
    const nextRun = new Date(now);
    nextRun.setDate(nextRun.getDate() + 1);
    
    return nextRun;
  }

  async executeTask(taskId: string): Promise<void> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    // Update task status
    task.status = 'running';
    task.startedAt = new Date().toISOString();
    await this.saveTask(task);

    try {
      // Execute the task
      const result = await this.runTaskLogic(task);
      
      // Update task with success
      task.status = 'completed';
      task.completedAt = new Date().toISOString();
      task.result = result;
      task.retryCount = 0;
      
      await this.saveTask(task);
      
      console.log(`Task ${taskId} completed successfully`);
    } catch (error) {
      // Handle task failure
      task.status = 'failed';
      task.error = error instanceof Error ? error.message : 'Unknown error';
      task.retryCount++;
      
      if (task.retryCount >= task.maxRetries) {
        task.completedAt = new Date().toISOString();
      }
      
      await this.saveTask(task);
      
      console.error(`Task ${taskId} failed:`, error);
      
      // Log the failure
      await logUserAction(
        'system',
        'System',
        'system@imani.cms',
        auditActions.SYSTEM_CONFIG_UPDATE,
        auditModules.SYSTEM,
        'background_task',
        taskId,
        {
          oldValues: { status: 'running' },
          newValues: { status: 'failed', error: task.error },
          severity: 'error',
        }
      );
    }
  }

  private async runTaskLogic(task: Task): Promise<any> {
    switch (task.id) {
      case 'cleanup-old-files':
        return await this.cleanupOldFiles();
      
      case 'cleanup-old-registration-requests':
        return await this.cleanupOldRegistrationRequests();
      
      case 'cleanup-old-audit-logs':
        return await this.cleanupOldAuditLogs();
      
      case 'send-renewal-reminders':
        return await this.sendRenewalReminders();
      
      case 'generate-monthly-reports':
        return await this.generateMonthlyReports();
      
      default:
        throw new Error(`Unknown task: ${task.id}`);
    }
  }

  private async cleanupOldFiles(): Promise<{ deletedCount: number }> {
    const { data, error } = await supabase
      .rpc('cleanup_old_files', { p_days: 365 });

    if (error) throw error;
    return { deletedCount: data || 0 };
  }

  private async cleanupOldRegistrationRequests(): Promise<{ deletedCount: number }> {
    const { data, error } = await supabase
      .from('registration_requests')
      .delete()
      .lt('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
      .select();

    if (error) throw error;
    return { deletedCount: data?.length || 0 };
  }

  private async cleanupOldAuditLogs(): Promise<{ deletedCount: number }> {
    const { data, error } = await supabase
      .rpc('cleanup_old_audit_logs');

    if (error) throw error;
    return { deletedCount: data || 0 };
  }

  private async sendRenewalReminders(): Promise<{ sentCount: number }> {
    // Implementation for sending renewal reminders
    // This would query for subscriptions expiring soon and send emails
    return { sentCount: 0 }; // Placeholder
  }

  private async generateMonthlyReports(): Promise<{ generatedCount: number }> {
    // Implementation for generating monthly reports
    // This would generate reports for each church and send them
    return { generatedCount: 0 }; // Placeholder
  }

  // CRUD operations for tasks
  async saveTask(task: Task): Promise<void> {
    const { error } = await supabase
      .from('background_tasks')
      .upsert(task);

    if (error) throw error;
    this.tasks.set(task.id, task);
  }

  async saveSchedule(schedule: TaskSchedule): Promise<void> {
    const { error } = await supabase
      .from('task_schedules')
      .upsert(schedule);

    if (error) throw error;
    this.schedules.set(schedule.id, schedule);
  }

  async getTask(taskId: string): Promise<Task | null> {
    const { data, error } = await supabase
      .from('background_tasks')
      .select('*')
      .eq('id', taskId)
      .single();

    if (error) return null;
    return data;
  }

  async getAllTasks(): Promise<Task[]> {
    const { data, error } = await supabase
      .from('background_tasks')
      .select('*');

    if (error) throw error;
    return data || [];
  }

  async getSchedule(scheduleId: string): Promise<TaskSchedule | null> {
    const { data, error } = await supabase
      .from('task_schedules')
      .select('*')
      .eq('id', scheduleId)
      .single();

    if (error) return null;
    return data;
  }

  async getAllSchedules(): Promise<TaskSchedule[]> {
    const { data, error } = await supabase
      .from('task_schedules')
      .select('*');

    if (error) throw error;
    return data || [];
  }

  async runTaskNow(taskId: string): Promise<void> {
    const task = await this.getTask(taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    // Update next run time to now
    task.scheduledAt = new Date().toISOString();
    await this.saveTask(task);

    // Execute the task
    await this.executeTask(taskId);
  }
}

// Create a global instance
export const backgroundTaskService = new BackgroundTaskService();