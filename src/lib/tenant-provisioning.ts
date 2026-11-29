type SupabaseLikeClient = {
  from(table: string): any;
  functions?: {
    invoke(name: string, options: { body: Record<string, string> }): Promise<{ error: { message: string } | null }>;
  };
};

export type ProvisionTenantInput = {
  name: string;
  slug?: string;
  tier: 'basic' | 'pro' | 'enterprise';
  adminEmail?: string;
  onboardingStep?: string;
};

export type ProvisionedChurchRow = Record<string, unknown> & {
  invitationEmailStatus: 'sent' | 'failed' | 'not_requested';
  invitationEmailError?: string;
};

export function createChurchSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function getTrialEnd(days = 14) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export async function provisionTenantChurch(client: SupabaseLikeClient, input: ProvisionTenantInput): Promise<ProvisionedChurchRow> {
  const name = input.name.trim();
  if (!name) throw new Error('Church name is required');

  if (name.length > 160) throw new Error('Church name must be 160 characters or fewer');

  const slug = input.slug?.trim() || createChurchSlug(name);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 63) {
    throw new Error('Workspace slug must use lowercase letters, numbers, and single hyphens (maximum 63 characters).');
  }
  if (!['basic', 'pro', 'enterprise'].includes(input.tier)) {
    throw new Error('Choose a valid subscription plan.');
  }
  const adminEmail = input.adminEmail?.trim().toLowerCase();
  if (adminEmail && (adminEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail))) {
    throw new Error('Enter a valid administrator email address.');
  }

  const { data: existing, error: existingError } = await client.from('churches').select('id').eq('slug', slug).maybeSingle();
  if (existingError) throw new Error(existingError.message);
  if (existing) throw new Error(`A church with slug "${slug}" already exists`);

  const trialEnd = getTrialEnd();
  const churchRow = {
    name,
    slug,
    tier: input.tier,
    status: 'trialing',
    trial_end_date: trialEnd,
    onboarding_step: input.onboardingStep || 'welcome',
  };

  const { data, error } = await client.from('churches').insert([churchRow]).select();
  if (error) throw new Error(error.message);
  const church = data?.[0] as ProvisionedChurchRow | undefined;
  if (!church) throw new Error('Failed to create church');

  let invitationEmailStatus: ProvisionedChurchRow['invitationEmailStatus'] = 'not_requested';
  let invitationEmailError: string | undefined;

  try {
    const { error: subscriptionError } = await client.from('subscriptions').insert([{
      church_id: church.id,
      tier: input.tier,
      status: 'trialing',
      start_date: new Date().toISOString(),
      end_date: trialEnd,
    }]);
    if (subscriptionError) throw subscriptionError;

    if (adminEmail) {
      const { data: invitation, error: invitationError } = await client.from('invitations')
        .insert([{
          church_id: church.id,
          email: adminEmail,
          role: 'ADMIN',
          token: crypto.randomUUID(),
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        }])
        .select('id')
        .single();
      if (invitationError) throw invitationError;
      if (!invitation?.id) throw new Error('The administrator invitation could not be created.');

      try {
        if (!client.functions?.invoke) {
          throw new Error('Invitation email delivery is unavailable in this client.');
        }
        const { error: deliveryError } = await client.functions.invoke('send-invitation', {
          body: { invitationId: invitation.id, churchId: String(church.id) },
        });
        if (deliveryError) throw deliveryError;
        invitationEmailStatus = 'sent';
      } catch (deliveryError) {
        invitationEmailStatus = 'failed';
        invitationEmailError = deliveryError instanceof Error
          ? deliveryError.message
          : deliveryError && typeof deliveryError === 'object' && 'message' in deliveryError
            ? String((deliveryError as { message?: unknown }).message || 'The invitation email could not be delivered.')
            : 'The invitation was created, but email delivery could not be confirmed.';
      }
    }
  } catch (error) {
    await client.from('churches').delete().eq('id', church.id);
    throw error;
  }

  return {
    ...church,
    invitationEmailStatus,
    ...(invitationEmailError ? { invitationEmailError } : {}),
  };
}

export async function attachMemberCounts<T extends Record<string, unknown>>(client: SupabaseLikeClient, churches: T[]): Promise<(T & { memberCount: number })[]> {
  return Promise.all(
    churches.map(async (church) => {
      if (typeof church.member_count === 'number') {
        return { ...church, memberCount: church.member_count as number };
      }

      const { count, error } = await client.from('members').select('*', { count: 'exact', head: true }).eq('church_id', church.id);
      if (error) throw new Error(error.message);
      return { ...church, memberCount: count || 0 };
    })
  );
}
