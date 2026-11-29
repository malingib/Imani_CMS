import { describe, expect, it } from "vitest";
import { hasPermission, rolePermissions } from "./permissions";

describe("STAFF permissions", () => {
  it("allows read-only access to calendar and groups", () => {
    expect(hasPermission("STAFF", "events", "read")).toBe(true);
    expect(hasPermission("STAFF", "groups", "read")).toBe(true);
    expect(hasPermission("STAFF", "events", "write")).toBe(false);
    expect(hasPermission("STAFF", "groups", "delete")).toBe(false);
  });

  it("does not grant member, finance, communication, or notification access", () => {
    expect(hasPermission("STAFF", "members", "read")).toBe(false);
    expect(hasPermission("STAFF", "finance", "read")).toBe(false);
    expect(hasPermission("STAFF", "communications", "read")).toBe(false);
    expect(hasPermission("STAFF", "notifications", "read")).toBe(false);
  });

  it("keeps the staff permission definition least-privilege", () => {
    expect(rolePermissions.STAFF).toEqual([
      { resource: "events", actions: ["read"] },
      { resource: "groups", actions: ["read"] },
    ]);
  });
});
