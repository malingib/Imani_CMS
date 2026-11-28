import { createChurchAppDataService } from './app-data';
import { supabase } from './supabase';

export type SubscriptionTier = 'basic' | 'pro' | 'enterprise';
export type SubscriptionStatus = 'active' | 'suspended' | 'cancelled' | 'expired' | 'trialing';
export type SubscriptionEvent = 
  | { type: 'created'; subscriptionId: string; tier: SubscriptionTier; status: SubscriptionStatus }
  | { type: 'activated'; subscriptionId: string; fromStatus: SubscriptionStatus; toStatus: SubscriptionStatus }
  | { type: 'suspended'; subscriptionId: string; reason: string; gracePeriodEnds: string }
  | { type: 'resumed'; subscriptionId: string; fromStatus: SubscriptionStatus; toStatus: SubscriptionStatus }
  | { type: 'upgraded' | 'downgraded'; subscriptionId: string; fromTier: SubscriptionTier; toTier: SubscriptionTier; proratedAmount: number }
  | { type: 'cancelled'; subscriptionId: string; reason: string; endsAt: string }
  | { type: 'renewed'; subscriptionId: string; periodStart: string; periodEnd: string }
  | { type: 'expired'; subscriptionId: string; reason: string };

export type UsageMetric = {
  name: string;
  value: number;
  limit: number | null;
  periodStart: string;
  periodEnd: string;
};

export type PaymentMethod = {
  id: string;
  type: 'mpesa' | 'bank' | 'card' | 'cheque';
  provider?: string;
  accountNumber?: string;
  isDefault: boolean;
  isActive: boolean;
  lastUsedAt?: string;
  metadata?: Record<string, any>;
};

export type SubscriptionChange = {
  id: string;
  changeType: 'upgrade' | 'downgrade' | 'extension' | 'cancellation';
  fromTier?: SubscriptionTier;
  toTier?: SubscriptionTier;
  requestedBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  effectiveDate: string;
  proratedAmount?: number;
  notes?: string;
};

export type BillingPreferences = {
  email: boolean;
  sms: boolean;
  autoRenew: boolean;
  paymentMethodId?: string;
  billingEmail?: string;
};

export interface EnhancedSubscriptionService {
  // Subscription management
  getCurrentSubscription(churchId: string): Promise<{
    subscription: any;
    usage: UsageMetric[];
    features: any[];
    nextBillingDate: string | null;
    status: SubscriptionStatus;
  }>;
  
  upgradeSubscription(churchId: string, newTier: SubscriptionTier, notes?: string): Promise<SubscriptionChange>;
  downgradeSubscription(churchId: string, newTier: SubscriptionTier, notes?: string): Promise<SubscriptionChange>;
  cancelSubscription(churchId: string, reason?: string, immediate?: boolean): Promise<void>;
  resumeSubscription(churchId: string): Promise<void>;
  
  // Usage tracking
  trackUsage(churchId: string, metricName: string, value: number, periodStart: string, periodEnd: string): Promise<void>;
  getCurrentUsage(churchId: string): Promise<UsageMetric[]>;
  
  // Payment methods
  getPaymentMethods(churchId: string): Promise<PaymentMethod[]>;
  addPaymentMethod(churchId: string, paymentMethod: Omit<PaymentMethod, 'id' | 'lastUsedAt'>): Promise<PaymentMethod>;
  setDefaultPaymentMethod(churchId: string, paymentMethodId: string): Promise<void>;
  
  // Billing preferences
  getBillingPreferences(churchId: string): Promise<BillingPreferences>;
  updateBillingPreferences(churchId: string, preferences: Partial<BillingPreferences>): Promise<void>;
  
  // Suspension management
  suspendSubscription(churchId: string, reason: string, gracePeriodDays?: number): Promise<void>;
  getSubscriptionStatus(churchId: string): Promise<{
    status: SubscriptionStatus;
    suspendedAt?: string;
    suspensionReason?: string;
    gracePeriodEnds?: string;
    trialEndsAt?: string;
  }>;
  
  // Renewal management
  getNextBillingDate(churchId: string): Promise<string | null>;
  processRenewals(): Promise<void>;
  getUpcomingRenewals(): Promise<Array<{
    churchId: string;
    churchName: string;
    currentTier: SubscriptionTier;
    nextBillingDate: string;
    amount: number;
  }>>;
  
  // Analytics
  getSubscriptionAnalytics(churchId: string): Promise<{
    totalRevenue: number;
    activeSubscriptions: number;
    suspendedSubscriptions: number;
    expiringSoon: number;
    growthRate: number;
    revenueByTier: {
      basic: number;
      pro: number;
      enterprise: number;
    };
  }>;
}

const TIER_PRICES: Record<SubscriptionTier, number> = {
  basic: 1000,
  pro: 3000,
  enterprise: 8000,
};

function getNextBillingDateForSubscription(subscription: any): string | null {
  if (subscription?.end_date) return subscription.end_date;
  if (!subscription?.start_date) return null;

  const nextDate = new Date(subscription.start_date);
  nextDate.setDate(nextDate.getDate() + (subscription.billing_cycle_days || 30));
  return nextDate.toISOString();
}

function calculateProratedAmount(fromTier: SubscriptionTier, toTier: SubscriptionTier): number {
  return TIER_PRICES[toTier] - TIER_PRICES[fromTier];
}

function calculateTierAmount(tier: SubscriptionTier): number {
  return TIER_PRICES[tier] ?? 0;
}

export function createEnhancedSubscriptionService() {
  const appData = createChurchAppDataService(supabase);
  
  return {
    async getCurrentSubscription(churchId: string) {
      const { data: subscription, error } = await supabase
        .from('subscriptions')
        .select(`
          *,
          churches(name, tier, status, billing_plan, billing_cycle_days, trial_ends_at, suspended_at, suspension_reason, grace_period_days),
          subscription_events(*),
          subscription_usage(*)
        `)
        .eq('church_id', churchId)
        .order('start_date', { ascending: false })
        .single();
      
      if (error) throw new Error(error.message);
      
      const { data: features } = await supabase
        .from('tier_features')
        .select('*')
        .eq('tier', subscription.tier);
      
      const usage = subscription.subscription_usage || [];
      
      return {
        subscription,
        usage: usage.map(u => ({
          name: u.metric_name,
          value: u.metric_value,
          limit: u.limit_value,
          periodStart: u.period_start,
          periodEnd: u.period_end,
        })),
        features: features || [],
        nextBillingDate: getNextBillingDateForSubscription(subscription),
        status: subscription.status as SubscriptionStatus,
      };
    },
    
    async upgradeSubscription(churchId: string, newTier: SubscriptionTier, notes?: string) {
      const { data: currentSubscription } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('church_id', churchId)
        .single();
      
      if (!currentSubscription) throw new Error('Subscription not found');
      
      const changeType = TIER_PRICES[newTier] > TIER_PRICES[currentSubscription.tier as SubscriptionTier]
        ? 'upgrade'
        : 'downgrade';
      const proratedAmount = calculateProratedAmount(currentSubscription.tier as SubscriptionTier, newTier);
      
      // Create subscription change record
      const { data: change, error: changeError } = await supabase
        .from('subscription_changes')
        .insert({
          church_id: churchId,
          subscription_id: currentSubscription.id,
          change_type: changeType,
          from_tier: currentSubscription.tier,
          to_tier: newTier,
          prorated_amount: proratedAmount,
          notes: notes || '',
        })
        .select()
        .single();
      
      if (changeError) throw new Error(changeError.message);
      
      // Update subscription
      const { error: updateError } = await supabase
        .from('subscriptions')
        .update({
          tier: newTier,
          status: 'active',
        })
        .eq('id', currentSubscription.id);
      
      if (updateError) throw new Error(updateError.message);
      
      // Log event
      await supabase
        .from('subscription_events')
        .insert({
          church_id: churchId,
          subscription_id: currentSubscription.id,
          event_type: changeType,
          old_tier: currentSubscription.tier,
          new_tier: newTier,
          old_status: currentSubscription.status,
          new_status: 'active',
          reason: notes || '',
        });
      
      return change;
    },
    
    async suspendSubscription(churchId: string, reason: string, gracePeriodDays = 7) {
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('church_id', churchId)
        .single();
      
      if (!subscription) throw new Error('Subscription not found');
      
      const gracePeriodEnds = new Date();
      gracePeriodEnds.setDate(gracePeriodEnds.getDate() + gracePeriodDays);
      
      // Update church status
      const { error: churchError } = await supabase
        .from('churches')
        .update({
          status: 'suspended',
          suspended_at: new Date().toISOString(),
          suspension_reason: reason,
        })
        .eq('id', churchId);
      
      if (churchError) throw new Error(churchError.message);
      
      // Update subscription status
      const { error: subscriptionError } = await supabase
        .from('subscriptions')
        .update({
          status: 'suspended',
        })
        .eq('id', subscription.id);
      
      if (subscriptionError) throw new Error(subscriptionError.message);
      
      // Log event
      await supabase
        .from('subscription_events')
        .insert({
          church_id: churchId,
          subscription_id: subscription.id,
          event_type: 'suspended',
          old_status: subscription.status,
          new_status: 'suspended',
          reason: reason,
          metadata: {
            grace_period_ends: gracePeriodEnds.toISOString(),
            grace_period_days: gracePeriodDays,
          },
        });
      
      // Create payment failure record if needed
      await supabase
        .from('payment_failures')
        .insert({
          church_id: churchId,
          subscription_id: subscription.id,
          amount: 0, // Will be calculated based on billing
          failure_reason: 'Subscription suspended',
          failure_details: { reason, grace_period_ends: gracePeriodEnds.toISOString() },
          next_retry_at: gracePeriodEnds,
        });
    },
    
    async resumeSubscription(churchId: string) {
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('church_id', churchId)
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!subscription) throw new Error('Subscription not found');

      const { error: churchError } = await supabase
        .from('churches')
        .update({
          status: 'active',
          suspended_at: null,
          suspension_reason: null,
        })
        .eq('id', churchId);

      if (churchError) throw new Error(churchError.message);

      const { error: subscriptionError } = await supabase
        .from('subscriptions')
        .update({ status: 'active' })
        .eq('id', subscription.id);

      if (subscriptionError) throw new Error(subscriptionError.message);

      await supabase.from('subscription_events').insert({
        church_id: churchId,
        subscription_id: subscription.id,
        event_type: 'resumed',
        old_status: subscription.status,
        new_status: 'active',
        reason: 'Subscription resumed by administrator',
      });

      await supabase
        .from('payment_failures')
        .update({ resolved_at: new Date().toISOString() })
        .eq('church_id', churchId)
        .is('resolved_at', null);
    },

    async getPaymentMethods(churchId: string): Promise<PaymentMethod[]> {
      const { data, error } = await supabase
        .from('payment_methods')
        .select('*')
        .eq('church_id', churchId)
        .eq('is_active', true)
        .order('is_default', { ascending: false });

      if (error) throw new Error(error.message);

      return (data || []).map((row: any) => ({
        id: row.id,
        type: row.type,
        provider: row.provider,
        accountNumber: row.account_number,
        isDefault: Boolean(row.is_default),
        isActive: Boolean(row.is_active),
        lastUsedAt: row.last_used_at,
        metadata: row.metadata,
      }));
    },

    async addPaymentMethod(
      churchId: string,
      paymentMethod: Omit<PaymentMethod, 'id' | 'lastUsedAt'>,
    ): Promise<PaymentMethod> {
      const { data, error } = await supabase
        .from('payment_methods')
        .insert({
          church_id: churchId,
          type: paymentMethod.type,
          provider: paymentMethod.provider,
          account_number: paymentMethod.accountNumber,
          is_default: paymentMethod.isDefault,
          is_active: paymentMethod.isActive,
          metadata: paymentMethod.metadata || {},
        })
        .select()
        .single();

      if (error) throw new Error(error.message);

      if (paymentMethod.isDefault) {
        await this.setDefaultPaymentMethod(churchId, data.id);
      }

      return {
        id: data.id,
        type: data.type,
        provider: data.provider,
        accountNumber: data.account_number,
        isDefault: Boolean(data.is_default),
        isActive: Boolean(data.is_active),
        metadata: data.metadata,
      };
    },

    async setDefaultPaymentMethod(churchId: string, paymentMethodId: string) {
      const { error: clearError } = await supabase
        .from('payment_methods')
        .update({ is_default: false })
        .eq('church_id', churchId);
      if (clearError) throw new Error(clearError.message);

      const { error } = await supabase
        .from('payment_methods')
        .update({ is_default: true })
        .eq('church_id', churchId)
        .eq('id', paymentMethodId);
      if (error) throw new Error(error.message);

      await supabase
        .from('churches')
        .update({ payment_method_id: paymentMethodId })
        .eq('id', churchId);
    },

    async trackUsage(
      churchId: string,
      metricName: string,
      value: number,
      periodStart: string,
      periodEnd: string,
    ) {
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('id')
        .eq('church_id', churchId)
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!subscription) throw new Error('Subscription not found');

      const { data: existing } = await supabase
        .from('subscription_usage')
        .select('id')
        .eq('church_id', churchId)
        .eq('subscription_id', subscription.id)
        .eq('metric_name', metricName)
        .eq('period_start', periodStart)
        .maybeSingle();

      const payload = {
        metric_value: value,
        period_end: periodEnd,
      };

      const { error } = existing
        ? await supabase.from('subscription_usage').update(payload).eq('id', existing.id)
        : await supabase.from('subscription_usage').insert({
            church_id: churchId,
            subscription_id: subscription.id,
            metric_name: metricName,
            period_start: periodStart,
            ...payload,
          });

      if (error) throw new Error(error.message);
    },

    async getCurrentUsage(churchId: string): Promise<UsageMetric[]> {
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('id')
        .eq('church_id', churchId)
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!subscription) return [];

      const { data, error } = await supabase
        .from('subscription_usage')
        .select('*')
        .eq('church_id', churchId)
        .eq('subscription_id', subscription.id)
        .order('period_start', { ascending: false });

      if (error) throw new Error(error.message);

      return (data || []).map((row: any) => ({
        name: row.metric_name,
        value: row.metric_value,
        limit: row.limit_value,
        periodStart: row.period_start,
        periodEnd: row.period_end,
      }));
    },

    async getBillingPreferences(churchId: string): Promise<BillingPreferences> {
      const { data, error } = await supabase
        .from('churches')
        .select('invoicing_preferences, auto_renew, payment_method_id, billing_email')
        .eq('id', churchId)
        .single();

      if (error) throw new Error(error.message);

      const preferences = (data.invoicing_preferences || {}) as Record<string, unknown>;
      return {
        email: preferences.email !== false,
        sms: preferences.sms === true,
        autoRenew: Boolean(data.auto_renew),
        paymentMethodId: data.payment_method_id || undefined,
        billingEmail: data.billing_email || undefined,
      };
    },

    async updateBillingPreferences(churchId: string, preferences: Partial<BillingPreferences>) {
      const current = await this.getBillingPreferences(churchId);
      const next = { ...current, ...preferences };

      const { error } = await supabase
        .from('churches')
        .update({
          invoicing_preferences: { email: next.email, sms: next.sms },
          auto_renew: next.autoRenew,
          payment_method_id: next.paymentMethodId || null,
          billing_email: next.billingEmail || null,
        })
        .eq('id', churchId);

      if (error) throw new Error(error.message);
    },

    async getNextBillingDate(churchId: string): Promise<string | null> {
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('start_date, end_date')
        .eq('church_id', churchId)
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      
      if (!subscription) return null;
      
      if (subscription.end_date) {
        return subscription.end_date;
      }
      
      const nextDate = new Date(subscription.start_date);
      nextDate.setDate(nextDate.getDate() + 30);
      
      return nextDate.toISOString();
    },
    
    async processRenewals() {
      const now = new Date();
      const upcomingRenewals = await this.getUpcomingRenewals();
      
      for (const renewal of upcomingRenewals) {
        if (new Date(renewal.nextBillingDate) > now) continue;

        const { data: subscription } = await supabase
          .from('subscriptions')
          .select('id, status, end_date')
          .eq('church_id', renewal.churchId)
          .eq('status', 'active')
          .order('start_date', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!subscription) continue;

        const { data: church } = await supabase
          .from('churches')
          .select('billing_cycle_days')
          .eq('id', renewal.churchId)
          .maybeSingle();
        const cycleDays = church?.billing_cycle_days || 30;
        const nextEnd = new Date(now.getTime() + cycleDays * 24 * 60 * 60 * 1000);

        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({ end_date: nextEnd.toISOString(), status: 'active' })
          .eq('id', subscription.id);
        if (updateError) throw new Error(updateError.message);

        await supabase.from('invoices').insert({
          church_id: renewal.churchId,
          subscription_id: subscription.id,
          amount: renewal.amount,
          status: 'paid',
          due_date: now.toISOString().slice(0, 10),
          paid_at: now.toISOString(),
        });

        await supabase.from('subscription_events').insert({
          church_id: renewal.churchId,
          subscription_id: subscription.id,
          event_type: 'renewed',
          old_status: subscription.status,
          new_status: 'active',
          reason: 'Automated renewal processed',
          metadata: {
            period_start: subscription.end_date,
            period_end: nextEnd.toISOString(),
            amount: renewal.amount,
          },
        });
      }
    },
    
    async getUpcomingRenewals() {
      const { data: subscriptions } = await supabase
        .from('subscriptions')
        .select(`
          id,
          church_id,
          tier,
          start_date,
          end_date,
          churches(name, billing_plan)
        `)
        .eq('status', 'active')
        .order('end_date');
      
      return subscriptions
        ?.filter(sub => sub.end_date && new Date(sub.end_date) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))
        .map(sub => {
          const church = Array.isArray(sub.churches) ? sub.churches[0] : sub.churches;
          return {
            churchId: sub.church_id,
            churchName: church?.name || 'Unknown Church',
            currentTier: sub.tier as SubscriptionTier,
            nextBillingDate: sub.end_date!,
            amount: calculateTierAmount(sub.tier as SubscriptionTier),
          };
        }) || [];
    },
    
    async getSubscriptionStatus(churchId: string) {
      const { data: church } = await supabase
        .from('churches')
        .select('status, suspended_at, suspension_reason, trial_ends_at, grace_period_days')
        .eq('id', churchId)
        .single();
      
      if (!church) throw new Error('Church not found');
      
      let status = church.status as SubscriptionStatus;
      let gracePeriodEnds: string | undefined;
      
      if (church.suspended_at) {
        status = 'suspended';
        const suspendedDate = new Date(church.suspended_at);
        const graceDays = church.grace_period_days || 7;
        gracePeriodEnds = new Date(suspendedDate.getTime() + graceDays * 24 * 60 * 60 * 1000).toISOString();
      }
      
      return {
        status,
        suspendedAt: church.suspended_at,
        suspensionReason: church.suspension_reason,
        gracePeriodEnds,
        trialEndsAt: church.trial_ends_at,
      };
    },
    
    async getSubscriptionAnalytics(churchId: string) {
      const now = Date.now();
      const horizon = now + 30 * 24 * 60 * 60 * 1000;

      const { data: subscriptions, error } = await supabase
        .from('subscriptions')
        .select('id, church_id, tier, status, end_date, churches(name, monthly_fee, status)')
        .eq('church_id', churchId);

      if (error) throw new Error(error.message);

      const rows = subscriptions || [];
      const revenueByTier = { basic: 0, pro: 0, enterprise: 0 };

      for (const row of rows as any[]) {
        const church = Array.isArray(row.churches) ? row.churches[0] : row.churches;
        const fee = Number(church?.monthly_fee ?? 0);
        if (row.status === 'active' && row.tier in revenueByTier) {
          revenueByTier[row.tier as keyof typeof revenueByTier] += fee;
        }
      }

      return {
        totalRevenue: revenueByTier.basic + revenueByTier.pro + revenueByTier.enterprise,
        activeSubscriptions: rows.filter(row => row.status === 'active').length,
        suspendedSubscriptions: rows.filter(row => row.status === 'suspended').length,
        expiringSoon: rows.filter(row => row.end_date && new Date(row.end_date).getTime() <= horizon).length,
        growthRate: 0,
        revenueByTier,
      };
    },

    getNextBillingDateForSubscription(subscription: any): string | null {
      if (subscription.end_date) {
        return subscription.end_date;
      }
      
      if (subscription.start_date) {
        const nextDate = new Date(subscription.start_date);
        nextDate.setDate(nextDate.getDate() + (subscription.billing_cycle_days || 30));
        return nextDate.toISOString();
      }
      
      return null;
    },
    
    calculateProratedAmount(churchId: string, fromTier: SubscriptionTier, toTier: SubscriptionTier): number {
      // Simplified proration calculation
      // In a real implementation, this would consider:
      // - Days remaining in current billing period
      // - Tier pricing
      // - Any discounts or promotions
      const tierPrices = {
        basic: 1000,
        pro: 3000,
        enterprise: 8000,
      };
      
      return tierPrices[toTier] - tierPrices[fromTier];
    },
    
    calculateTierAmount(tier: SubscriptionTier): number {
      const tierPrices = {
        basic: 1000,
        pro: 3000,
        enterprise: 8000,
      };
      
      return tierPrices[tier];
    },
  };
}