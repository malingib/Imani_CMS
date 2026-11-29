import { describe, expect, it } from "vitest";
import type { AppNotification, AuditLog, Budget, ChurchEvent, CommunicationLog, Group, Member, RecurringExpense, Transaction } from "../../types";
import { clearTenantScopedData } from "./tenant-data-state";

describe("clearTenantScopedData", () => {
  it("clears every tenant-owned collection while preserving unrelated app state", () => {
    const state = {
      members: [{ id: "member-1" } as Member],
      allMembers: [{ id: "member-1" } as Member],
      transactions: [{ id: "transaction-1" } as Transaction],
      dashboardTransactions: [{ id: "transaction-1" } as Transaction],
      lifetimeTitheTransactions: [{ id: "tithe-1" } as Transaction],
      events: [{ id: "event-1" } as ChurchEvent],
      budgets: [{ id: "budget-1" } as Budget],
      recurringExpenses: [{ id: "expense-1" } as RecurringExpense],
      communications: [{ id: "communication-1" } as CommunicationLog],
      groups: [{ id: "group-1" } as Group],
      auditLogs: [{ id: "audit-1" } as AuditLog],
      notifications: [{ id: "notification-1" } as AppNotification],
      currentUserId: "user-1",
      loading: "ready",
    };

    const cleared = clearTenantScopedData(state);

    expect(cleared).toMatchObject({
      members: [],
      allMembers: [],
      transactions: [],
      dashboardTransactions: [],
      lifetimeTitheTransactions: [],
      events: [],
      budgets: [],
      recurringExpenses: [],
      communications: [],
      groups: [],
      auditLogs: [],
      notifications: [],
      currentUserId: "user-1",
      loading: "ready",
    });
    expect(cleared.members).not.toBe(state.members);
  });
});
