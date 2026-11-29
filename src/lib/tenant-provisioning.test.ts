import { describe, expect, it, vi } from "vitest";
import { provisionTenantChurch, createChurchSlug } from "./tenant-provisioning";

function makeClient(deliveryError: { message: string } | null = null) {
  const church = { id: "church-1", name: "Harbour Church", slug: "harbour-church", tier: "basic", status: "trialing" };
  const from = vi.fn((table: string) => {
    if (table === "churches") {
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
        insert: () => ({ select: async () => ({ data: [church], error: null }) }),
        delete: () => ({ eq: async () => ({ error: null }) }),
      };
    }
    if (table === "subscriptions") return { insert: async () => ({ error: null }) };
    if (table === "invitations") return {
      insert: () => ({ select: () => ({ single: async () => ({ data: { id: "invite-1" }, error: null }) }) }),
    };
    throw new Error("Unexpected table: " + table);
  });
  const invoke = vi.fn().mockResolvedValue({ error: deliveryError });
  return { client: { from, functions: { invoke } } as any, from, invoke };
}

describe("tenant provisioning", () => {
  it("normalizes church names into workspace slugs", () => {
    expect(createChurchSlug("  Harbour & Hope Church  ")).toBe("harbour-hope-church");
  });

  it("creates the tenant and sends its administrator invitation", async () => {
    const { client, invoke } = makeClient();
    const result = await provisionTenantChurch(client, {
      name: "Harbour Church",
      tier: "basic",
      adminEmail: "  ADMIN@EXAMPLE.COM ",
    });

    expect(result.invitationEmailStatus).toBe("sent");
    expect(invoke).toHaveBeenCalledWith("send-invitation", {
      body: { invitationId: "invite-1", churchId: "church-1" },
    });
  });

  it("keeps the workspace and invitation when email delivery fails", async () => {
    const { client, invoke } = makeClient({ message: "Email provider unavailable" });
    const result = await provisionTenantChurch(client, {
      name: "Harbour Church",
      tier: "basic",
      adminEmail: "admin@example.com",
    });

    expect(result.id).toBe("church-1");
    expect(result.invitationEmailStatus).toBe("failed");
    expect(result.invitationEmailError).toBe("Email provider unavailable");
    expect(invoke).toHaveBeenCalledOnce();
  });

  it("rejects unsafe custom workspace slugs before creating a tenant", async () => {
    const { client, from } = makeClient();
    await expect(provisionTenantChurch(client, {
      name: "Harbour Church",
      slug: "Harbour/Church",
      tier: "basic",
    })).rejects.toThrow("Workspace slug");
    expect(from).not.toHaveBeenCalled();
  });
});
