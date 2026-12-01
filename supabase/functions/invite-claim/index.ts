import { handleCors, corsHeaders } from "../_shared/cors.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SERVICE_ROLE_KEY") ?? "";
const HEADERS = { "Content-Type": "application/json", ...corsHeaders };
const VALID_CHURCH_ROLES = new Set(["ADMIN", "PASTOR", "TREASURER", "SECRETARY", "STAFF"]);

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: HEADERS });
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  if (req.method !== "POST") return respond(405, { error: "Method not allowed." });
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return respond(503, { error: "Invitation service is not configured." });

  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > 4_096) return respond(413, { error: "Request is too large." });

  let payload: unknown;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 4_096) return respond(413, { error: "Request is too large." });
    payload = JSON.parse(raw);
  } catch {
    return respond(400, { error: "Invalid request body." });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return respond(400, { error: "Invalid request body." });
  }

  const body = payload as Record<string, unknown>;
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!/^[0-9a-f-]{36}$/i.test(token)) return respond(400, { error: "This invitation link is invalid or expired." });
  if (name.length < 2 || name.length > 100) return respond(400, { error: "Enter your full name (2–100 characters)." });
  if (
    password.length < 12 || password.length > 128 ||
    !/[a-z]/.test(password) || !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)
  ) {
    return respond(400, { error: "Use 12–128 characters with uppercase and lowercase letters, a number and a symbol." });
  }

  const ip = req.headers.get("cf-connecting-ip")
    || req.headers.get("x-real-ip")
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const [ipLimit, tokenLimit] = await Promise.all([
      admin.rpc("consume_invitation_claim_rate_limit", {
        p_key_hash: await sha256(`ip:${ip}`),
        p_limit: 10,
        p_window_seconds: 900,
      }),
      admin.rpc("consume_invitation_claim_rate_limit", {
        p_key_hash: await sha256(`token:${token}`),
        p_limit: 5,
        p_window_seconds: 900,
      }),
    ]);
    if (ipLimit.error || tokenLimit.error) {
      console.error("Invitation rate-limit check failed", ipLimit.error?.message ?? tokenLimit.error?.message);
      return respond(503, { error: "Unable to process this invitation right now. Please try again later." });
    }
    if (ipLimit.data !== true || tokenLimit.data !== true) {
      return respond(429, { error: "Too many attempts. Wait 15 minutes before trying again." });
    }

    const claimId = crypto.randomUUID();
    const { data: claimed, error: claimError } = await admin.rpc("claim_invitation", {
      p_token: token,
      p_claim_id: claimId,
    });
    if (claimError) {
      console.error("Invitation claim reservation failed", claimError.message);
      return respond(503, { error: "Unable to validate this invitation right now." });
    }

    const invitation = Array.isArray(claimed) ? claimed[0] : null;
    if (!invitation) return respond(400, { error: "This invitation is invalid, expired, already used, or currently being accepted." });

    const role = String(invitation.invite_role ?? "").toUpperCase();
    const churchId = String(invitation.church_id ?? "");
    const email = String(invitation.invite_email ?? "").trim().toLowerCase();
    if (!VALID_CHURCH_ROLES.has(role) || !/^[0-9a-f-]{36}$/i.test(churchId) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      await admin.rpc("release_invitation_claim", { p_invitation_id: invitation.invitation_id, p_claim_id: claimId });
      return respond(400, { error: "This invitation contains invalid account details. Contact the church administrator." });
    }

    let createdUserId: string | null = null;
    try {
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name },
        app_metadata: { provider: "email", role, church_id: churchId },
      });

      if (createError || !created.user) {
        const duplicate = createError?.code === "email_exists" || createError?.status === 422 ||
          /already registered|already exists/i.test(createError?.message ?? "");
        await admin.rpc("release_invitation_claim", { p_invitation_id: invitation.invitation_id, p_claim_id: claimId });
        if (duplicate) {
          return respond(409, { error: "An account already exists for this email. Sign in and ask your church administrator to grant access; this invitation will not overwrite an existing account." });
        }
        console.error("Invited account creation failed", createError?.message ?? "No user returned");
        return respond(400, { error: "Unable to create this account. Check the details and try again." });
      }

      createdUserId = created.user.id;
      const { error: membershipError } = await admin.from("church_memberships").insert({
        user_id: createdUserId,
        church_id: churchId,
        role,
        status: "active",
      });

      if (membershipError) {
        console.error("Invited membership provisioning failed", membershipError.message);
        await admin.auth.admin.deleteUser(createdUserId);
        await admin.rpc("release_invitation_claim", { p_invitation_id: invitation.invitation_id, p_claim_id: claimId });
        return respond(500, { error: "Your account could not be provisioned. The invitation remains available; contact the administrator if this continues." });
      }

      const { data: completed, error: completeError } = await admin.rpc("complete_invitation_claim", {
        p_invitation_id: invitation.invitation_id,
        p_claim_id: claimId,
        p_user_id: createdUserId,
      });

      if (completeError || completed !== true) {
        console.error("Invitation completion failed", completeError?.message ?? "Claim reservation was lost");
        await admin.from("church_memberships").delete().eq("user_id", createdUserId).eq("church_id", churchId);
        await admin.auth.admin.deleteUser(createdUserId);
        await admin.rpc("release_invitation_claim", { p_invitation_id: invitation.invitation_id, p_claim_id: claimId });
        return respond(409, { error: "This invitation could not be completed. Please request a fresh invitation." });
      }

      return respond(200, { success: true, email, userId: createdUserId, role });
    } catch (error) {
      if (createdUserId) {
        await admin.from("church_memberships").delete().eq("user_id", createdUserId).eq("church_id", churchId);
        await admin.auth.admin.deleteUser(createdUserId);
      }
      await admin.rpc("release_invitation_claim", { p_invitation_id: invitation.invitation_id, p_claim_id: claimId });
      console.error("Invitation claim failed", error instanceof Error ? error.message : "Unknown error");
      return respond(500, { error: "Unable to complete this invitation. Please try again or contact the administrator." });
    }
  } catch (error) {
    console.error("Invitation claim service failed", error instanceof Error ? error.message : "Unknown error");
    return respond(503, { error: "Unable to process this invitation right now. Please try again later." });
  }
});
