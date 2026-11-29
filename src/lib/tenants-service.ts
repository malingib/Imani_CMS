type SupabaseLikeClient = { from(table: string): any };
import { attachMemberCounts, createChurchSlug, provisionTenantChurch } from './tenant-provisioning';

export type ChurchRecord = {
  id: string;
  name: string;
  slug: string;
  logo_url?: string;
  address?: string;
  phone?: string;
  email?: string;
  tier: string;
  status: string;
  created_at: string;
  trial_end_date?: string;
  onboarding_step?: string;
  memberCount?: number;
  invitationEmailStatus?: 'sent' | 'failed' | 'not_requested';
  invitationEmailError?: string;
};

type CreateChurchInput = {
  name: string;
  slug?: string;
  tier: 'basic' | 'pro' | 'enterprise';
  adminEmail?: string;
};

export function createTenantsService(client: SupabaseLikeClient) {
  return {
    async listChurchesWithMemberCounts(): Promise<ChurchRecord[]> {
      const { data, error } = await client.from('churches').select('*').order('name');
      if (error) throw new Error(error.message);
      return attachMemberCounts(client, (data || []) as ChurchRecord[]) as Promise<ChurchRecord[]>;
    },

    async createChurchWithDefaults(input: CreateChurchInput): Promise<ChurchRecord> {
      return await provisionTenantChurch(client, input) as ChurchRecord;
    },

    async updateChurchStatus(church: Pick<ChurchRecord, 'id'>, status: 'active' | 'suspended'): Promise<void> {
      const { error } = await client.from('churches').update({ status }).eq('id', church.id);
      if (error) throw new Error(error.message);

      // Keep the subscription record in sync: it is the billing source of truth.
      // Restore the previous state when reactivating a suspended workspace.
      const { data: subscription } = await client.from('subscriptions')
        .select('status')
        .eq('church_id', church.id)
        .maybeSingle();
      const nextSubscriptionStatus = status === 'suspended'
        ? 'suspended'
        : subscription?.status === 'suspended' ? 'active' : subscription?.status || 'active';
      const { error: subscriptionError } = await client.from('subscriptions')
        .update({ status: nextSubscriptionStatus })
        .eq('church_id', church.id);
      if (subscriptionError) throw new Error(subscriptionError.message);
    },
  };
}
