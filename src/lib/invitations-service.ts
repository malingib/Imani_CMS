type SupabaseLikeClient = { from(table: string): any; functions?: { invoke(name: string, options: { body: Record<string, unknown> }): Promise<any> } };

export type InvitationRecord = {
  id: string;
  church_id: string;
  email: string;
  role: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
  church_name?: string;
};

export type ChurchOption = { id: string; name: string };

async function invokeInvitationAction(
  client: SupabaseLikeClient,
  body: Record<string, unknown>,
): Promise<void> {
  if (!client.functions) throw new Error("Invitation actions are unavailable in this client.");
  const { data, error } = await client.functions.invoke("send-invitation", { body });
  if (error) throw new Error(error.message || "Invitation request failed.");
  if (!data || data.success !== true) throw new Error(data?.error || "Invitation request failed.");
}

export function createInvitationsService(client: SupabaseLikeClient) {
  return {
    async listInvitationsWithChurchNames(): Promise<InvitationRecord[]> {
      const { data, error } = await client
        .from("invitations")
        .select("id,church_id,email,role,expires_at,accepted_at,created_at,churches(name)")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((invitation: any) => ({
        id: invitation.id,
        church_id: invitation.church_id,
        email: invitation.email,
        role: invitation.role,
        expires_at: invitation.expires_at,
        accepted_at: invitation.accepted_at,
        created_at: invitation.created_at,
        church_name: invitation.churches?.name,
      }));
    },

    async listChurchOptions(): Promise<ChurchOption[]> {
      const { data, error } = await client.from("churches").select("id, name").order("name");
      if (error) throw new Error(error.message);
      return (data || []) as ChurchOption[];
    },

    async sendInvitation(input: { churchId: string; email: string; role: string }): Promise<void> {
      await invokeInvitationAction(client, {
        action: "create",
        churchId: input.churchId,
        email: input.email.trim().toLowerCase(),
        role: input.role,
      });
    },

    async resendInvitation(id: string): Promise<void> {
      const { data, error } = await client.from("invitations").select("id,church_id").eq("id", id).single();
      if (error || !data) throw new Error(error?.message || "Invitation not found.");
      await invokeInvitationAction(client, {
        action: "resend",
        invitationId: data.id,
        churchId: data.church_id,
      });
    },

    async cancelInvitation(id: string): Promise<void> {
      const { data, error } = await client.from("invitations").select("id,church_id,accepted_at").eq("id", id).single();
      if (error || !data) throw new Error(error?.message || "Invitation not found.");
      if (data.accepted_at) throw new Error("An accepted invitation cannot be cancelled.");
      await invokeInvitationAction(client, {
        action: "cancel",
        invitationId: data.id,
        churchId: data.church_id,
      });
    },

    getInvitationStatus(invitation: InvitationRecord): "Accepted" | "Expired" | "Pending" {
      if (invitation.accepted_at) return "Accepted";
      if (new Date(invitation.expires_at) < new Date()) return "Expired";
      return "Pending";
    },
  };
}
