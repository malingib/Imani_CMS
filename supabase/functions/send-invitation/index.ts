import { handleCors, corsHeaders } from "../_shared/cors.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") ?? "";
const APP_URL = Deno.env.get("APP_URL") ?? "";
const HEADERS = { ...corsHeaders, "Content-Type": "application/json" };
const VALID_CHURCH_ROLES = new Set(["ADMIN", "PASTOR", "TREASURER", "SECRETARY", "STAFF"]);

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: HEADERS });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  if (req.method !== "POST") return respond(405, { error: "Method not allowed." });
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_ROLE_KEY || !RESEND_API_KEY || !EMAIL_FROM || !APP_URL) {
    return respond(503, { error: "Invitation service is not configured. Contact the platform administrator." });
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return respond(401, { error: "Sign in to manage invitations." });

  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  const user = authData.user;
  if (authError || !user) return respond(401, { error: "Your session is invalid or expired." });

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 4_096) return respond(413, { error: "Request is too large." });
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid body");
    body = parsed as Record<string, unknown>;
  } catch {
    return respond(400, { error: "Invalid request body." });
  }

  const action = typeof body.action === "string" ? body.action : "send";
  if (!["create", "send", "resend", "cancel"].includes(action)) return respond(400, { error: "Invalid invitation action." });
  const churchId = typeof body.churchId === "string" ? body.churchId : "";
  if (!/^[0-9a-f-]{36}$/i.test(churchId)) return respond(400, { error: "A valid church workspace is required." });

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: currentUserData, error: currentUserError } = await admin.auth.admin.getUserById(user.id);
  if (currentUserError || !currentUserData.user) return respond(401, { error: "Your account could not be verified." });
  const isPlatformOwner = currentUserData.user.app_metadata?.role === "SUPER_ADMIN";
  if (!isPlatformOwner) {
    const { data: membership, error: membershipError } = await admin
      .from("church_memberships")
      .select("role")
      .eq("church_id", churchId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();
    if (membershipError || membership?.role !== "ADMIN") {
      return respond(403, { error: "Only an active church administrator can manage staff invitations." });
    }
  }

  let invitation: {
    id: string; church_id: string; email: string; role: string;
    token: string; expires_at: string; accepted_at: string | null; claim_started_at?: string | null;
  } | null = null;

  if (action === "create") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const role = typeof body.role === "string" ? body.role.trim().toUpperCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return respond(400, { error: "Enter a valid invitation email address." });
    }
    if (!VALID_CHURCH_ROLES.has(role)) return respond(400, { error: "Choose a valid church staff role." });

    const { data, error } = await admin.from("invitations").insert({
      church_id: churchId,
      email,
      role,
      token: crypto.randomUUID(),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    }).select("id,church_id,email,role,token,expires_at,accepted_at").single();
    if (error || !data) {
      console.error("Invitation creation failed", error?.message ?? "No invitation returned");
      return respond(500, { error: "Unable to create the invitation. Please try again." });
    }
    invitation = data;
  } else {
    const invitationId = typeof body.invitationId === "string" ? body.invitationId : "";
    if (!/^[0-9a-f-]{36}$/i.test(invitationId)) return respond(400, { error: "A valid invitation is required." });
    const { data, error } = await admin
      .from("invitations")
      .select("id,church_id,email,role,token,expires_at,accepted_at,claim_started_at")
      .eq("id", invitationId)
      .eq("church_id", churchId)
      .maybeSingle();
    if (error || !data) return respond(404, { error: "Invitation not found." });
    invitation = data;

    const claimIsActive = invitation.claim_started_at
      && new Date(invitation.claim_started_at).getTime() > Date.now() - 10 * 60 * 1000;
    if (claimIsActive && (action === "cancel" || action === "resend")) {
      return respond(409, { error: "This invitation is currently being accepted. Wait a few minutes before changing it." });
    }

    if (action === "cancel") {
      if (invitation.accepted_at) return respond(409, { error: "An accepted invitation cannot be cancelled." });
      const { error: deleteError } = await admin.from("invitations").delete().eq("id", invitation.id).eq("church_id", churchId);
      if (deleteError) return respond(500, { error: "Unable to cancel this invitation." });
      return respond(200, { success: true });
    }

    if (invitation.accepted_at) return respond(409, { error: "This invitation has already been accepted." });
    if (action === "resend") {
      const { data: updated, error: updateError } = await admin.from("invitations").update({
        token: crypto.randomUUID(),
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      }).eq("id", invitation.id).eq("church_id", churchId).is("accepted_at", null)
        .select("id,church_id,email,role,token,expires_at,accepted_at").single();
      if (updateError || !updated) return respond(409, { error: "The invitation could not be renewed. Refresh and try again." });
      invitation = updated;
    }
  }

  if (!invitation) return respond(500, { error: "Invitation could not be prepared." });
  if (invitation.accepted_at || new Date(invitation.expires_at).getTime() <= Date.now()) {
    return respond(409, { error: "This invitation has already been accepted or has expired." });
  }

  const { data: church, error: churchError } = await admin
    .from("churches")
    .select("name")
    .eq("id", churchId)
    .maybeSingle();
  if (churchError || !church) return respond(404, { error: "Church workspace not found." });

  const inviteUrl = new URL("/accept-invite", APP_URL);
  inviteUrl.searchParams.set("token", invitation.token);
  const churchName = String(church.name);
  const safeChurch = escapeHtml(churchName);
  const safeRole = escapeHtml(String(invitation.role));
  const safeEmail = escapeHtml(String(invitation.email));
  const link = inviteUrl.toString();
  const expires = escapeHtml(new Date(invitation.expires_at).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }));
  const html = `<!doctype html><html><body style="margin:0;background:#f4f7f6;font-family:Arial,sans-serif;color:#173b3a"><main style="max-width:560px;margin:40px auto;background:#fff;padding:36px;border:1px solid #dfe9e5;border-radius:12px"><p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#58726d">Imani CMS</p><h1 style="font-size:24px">You are invited to join ${safeChurch}</h1><p>You have been invited as <strong>${safeRole}</strong> using ${safeEmail}.</p><p>Use the secure invitation link below to create your account and access your church workspace. This link expires on ${expires}.</p><p style="margin:28px 0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:13px 20px;background:#173b3a;color:#fff;text-decoration:none;border-radius:7px">Accept invitation</a></p><p style="font-size:12px;color:#58726d">If you were not expecting this invitation, you can ignore this email.</p></main></body></html>`;
  const text = `You are invited to join ${churchName} as ${invitation.role}. Accept your invitation: ${link}. This link expires on ${invitation.expires_at}.`;

  try {
    const providerResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `imani-invitation-${invitation.id}-${await sha256(invitation.token)}`,
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [invitation.email],
        subject: `Invitation to join ${churchName} on Imani CMS`,
        html,
        text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!providerResponse.ok) {
      console.error("Invitation email provider failed", providerResponse.status);
      return respond(502, { error: "Invitation was saved, but email delivery failed. You can safely retry sending it." });
    }
    const result = await providerResponse.json().catch(() => ({}));
    return respond(200, { success: true, invitationId: invitation.id, providerMessageId: result?.id ?? null });
  } catch (error) {
    console.error("Invitation email request failed", error instanceof Error ? error.message : "Unknown error");
    return respond(502, { error: "Invitation was saved, but email delivery could not be confirmed. Retry safely." });
  }
});
