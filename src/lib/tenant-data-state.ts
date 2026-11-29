import type {
  AppNotification,
  AuditLog,
  Budget,
  ChurchEvent,
  CommunicationLog,
  Group,
  Member,
  RecurringExpense,
  Transaction,
} from "../../types";

export interface TenantScopedData {
  members: Member[];
  allMembers: Member[];
  transactions: Transaction[];
  dashboardTransactions: Transaction[];
  lifetimeTitheTransactions: Transaction[];
  events: ChurchEvent[];
  budgets: Budget[];
  recurringExpenses: RecurringExpense[];
  communications: CommunicationLog[];
  groups: Group[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
}

/**
 * Remove data belonging to the previous church before another tenant scope
 * is loaded. This prevents a workspace switch from briefly rendering stale
 * records while the next tenant's requests are in flight.
 */
export function clearTenantScopedData<T extends TenantScopedData>(state: T): T {
  return {
    ...state,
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
  };
}
