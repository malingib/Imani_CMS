import type { AppNotification, AuditLog, AppView, Budget, ChurchEvent, CommunicationLog, Member, RecurringExpense, Transaction, Group } from "../../types";
import { mapAuditLog, mapBudget, mapCommunication, mapEvent, mapGroup, mapMember, mapNotification, mapRecurringExpense, mapTransaction } from "./mappers";

type QueryResult<T> = { data: T[] | null; count: number | null; error: { message: string } | null };
export type SupabaseLikeClient = {
  from(table: string): any;
  rpc(fn: string, params: any): any;
};

export type ChurchAppData = {
  members: Member[];
  transactions: Transaction[];
  events: ChurchEvent[];
  budgets: Budget[];
  recurringExpenses: RecurringExpense[];
  communications: CommunicationLog[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  groups: Group[];
};

export type PaginatedChurchAppData = ChurchAppData & {
  totalMembers: number;
  totalTransactions: number;
  totalEvents: number;
  totalBudgets: number;
  totalRecurringExpenses: number;
  totalCommunications: number;
  totalNotifications: number;
  totalAuditLogs: number;
  totalGroups: number;
};

export type CreateAuditLogInput = {
  userId: string;
  userName: string;
  action: string;
  module: AppView;
  severity: AuditLog["severity"];
  churchId?: string | null;
};

function scopedQuery(
  client: SupabaseLikeClient,
  table: string,
  churchId?: string | null,
  select = "*",
  options?: { range?: { start: number; end: number }; order?: { column: string; ascending: boolean }; signal?: AbortSignal }
): PromiseLike<QueryResult<unknown>> {
  let query = client.from(table).select(select);
  if (churchId) query = query.eq("church_id", churchId);
  if (table === "members" || table === "transactions") query = query.is("deleted_at", null);
  if (options?.order) query = query.order(options.order.column, { ascending: options.order.ascending });
  if (options?.range) query = query.range(options.range.start, options.range.end);
  if (options?.signal && typeof query.abortSignal === "function") query = query.abortSignal(options.signal);
  return query;
}

async function runQuery<T>(query: PromiseLike<QueryResult<unknown>>, mapRow: (row: unknown) => T) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data || []).map(mapRow);
}

async function getCount(client: SupabaseLikeClient, table: string, churchId?: string | null, signal?: AbortSignal): Promise<number> {
  let query = client.from(table).select("*", { count: "exact", head: true });
  if (churchId) query = query.eq("church_id", churchId);
  if (table === "members" || table === "transactions") query = query.is("deleted_at", null);
  if (signal && typeof query.abortSignal === "function") query = query.abortSignal(signal);
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count ?? 0;
}


async function loadAllRows<T>(
  client: SupabaseLikeClient,
  table: string,
  churchId: string,
  mapRow: (row: unknown) => T,
  signal?: AbortSignal,
  orderColumn = "created_at"
): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let start = 0; ; start += pageSize) {
    const page = await runQuery(
      scopedQuery(client, table, churchId, "*", {
        range: { start, end: start + pageSize - 1 },
        order: { column: orderColumn, ascending: false },
        signal,
      }),
      mapRow
    );
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

function mergeEventAttendance(events: ChurchEvent[], attendanceRows: unknown[]) {
  const attendanceByEvent = new Map<string, string[]>();
  attendanceRows.forEach((row) => {
    const attendanceRow = row as { event_id?: string; member_id?: string };
    if (!attendanceRow.event_id || !attendanceRow.member_id) return;
    const eventAttendance = attendanceByEvent.get(attendanceRow.event_id) || [];
    eventAttendance.push(attendanceRow.member_id);
    attendanceByEvent.set(attendanceRow.event_id, eventAttendance);
  });
  return events.map((event) => ({ ...event, attendance: attendanceByEvent.get(event.id) || [] }));
}

export function createChurchAppDataService(client: SupabaseLikeClient) {
  return {
    async loadAllMembers(churchId: string, signal?: AbortSignal): Promise<Member[]> {
      const pageSize = 1000;
      const rows: unknown[] = [];
      for (let start = 0; ; start += pageSize) {
        let query = client.from("members").select("*").is("deleted_at", null);
        if (churchId) query = query.eq("church_id", churchId);
        if (signal && typeof query.abortSignal === "function") query = query.abortSignal(signal);
        const { data, error } = await query
          .order("created_at", { ascending: false })
          .range(start, start + pageSize - 1);
        if (error) throw new Error(error.message);
        const page = data || [];
        rows.push(...page);
        if (page.length < pageSize) break;
      }
      return rows.map(mapMember);
    },

    async loadAllTransactions(churchId: string, signal?: AbortSignal): Promise<Transaction[]> {
      const pageSize = 1000;
      const rows: unknown[] = [];
      for (let start = 0; ; start += pageSize) {
        let query = client.from("transactions").select("*").is("deleted_at", null);
        if (churchId) query = query.eq("church_id", churchId);
        if (signal && typeof query.abortSignal === "function") query = query.abortSignal(signal);
        const { data, error } = await query
          .order("date", { ascending: false })
          .order("created_at", { ascending: false })
          .range(start, start + pageSize - 1);
        if (error) throw new Error(error.message);
        const page = data || [];
        rows.push(...page);
        if (page.length < pageSize) break;
      }
      return rows.map(mapTransaction);
    },

    async loadLifetimeTitheTransactions(churchId: string, signal?: AbortSignal): Promise<Transaction[]> {
      const pageSize = 1000;
      const rows: unknown[] = [];
      for (let start = 0; ; start += pageSize) {
        let query = client.from("transactions").select("*")
          .eq("type", "Tithe")
          .eq("category", "Income")
          .is("deleted_at", null);
        if (churchId) query = query.eq("church_id", churchId);
        if (signal && typeof query.abortSignal === "function") query = query.abortSignal(signal);
        const { data, error } = await query
          .order("date", { ascending: false })
          .range(start, start + pageSize - 1);
        if (error) throw new Error(error.message);
        const page = data || [];
        rows.push(...page);
        if (page.length < pageSize) break;
      }
      return rows.map(mapTransaction);
    },

    async loadDashboardTransactions(churchId: string, startDate: string, endDate: string, signal?: AbortSignal): Promise<Transaction[]> {
      let query = client.from("transactions").select("*").is("deleted_at", null).gte("date", startDate).lte("date", endDate);
      if (churchId) query = query.eq("church_id", churchId);
      if (signal && typeof query.abortSignal === "function") query = query.abortSignal(signal);
      const { data, error } = await query.order("date", { ascending: true });
      if (error) throw new Error(error.message);
      return (data || []).map(mapTransaction);
    },

    async loadAllChurchAppData(churchId: string, signal?: AbortSignal): Promise<ChurchAppData> {
      const [
        members,
        transactions,
        events,
        attendanceRows,
        budgets,
        recurringExpenses,
        communications,
        notifications,
        auditLogs,
        groups,
      ] = await Promise.all([
        this.loadAllMembers(churchId, signal),
        this.loadAllTransactions(churchId, signal),
        loadAllRows(client, "church_events", churchId, mapEvent, signal),
        loadAllRows(client, "event_attendance", churchId, (row) => row, signal),
        loadAllRows(client, "budgets", churchId, mapBudget, signal),
        loadAllRows(client, "recurring_expenses", churchId, mapRecurringExpense, signal),
        loadAllRows(client, "communications", churchId, mapCommunication, signal),
        loadAllRows(client, "notifications", churchId, mapNotification, signal),
        loadAllRows(client, "audit_logs", churchId, mapAuditLog, signal),
        loadAllRows(client, "groups", churchId, mapGroup, signal),
      ]);

      return {
        members,
        transactions,
        events: mergeEventAttendance(events, attendanceRows),
        budgets,
        recurringExpenses,
        communications,
        notifications,
        auditLogs,
        groups,
      };
    },

    async loadChurchAppData(churchId?: string | null, page = 0, pageSize = 100, signal?: AbortSignal): Promise<PaginatedChurchAppData> {
      const start = page * pageSize;
      const end = start + pageSize - 1;
      const paginationOpts = { range: { start, end }, order: { column: "created_at", ascending: false }, signal };

      const members = runQuery(scopedQuery(client, "members", churchId, "*", paginationOpts), mapMember);
      const transactions = runQuery(scopedQuery(client, "transactions", churchId, "*", paginationOpts), mapTransaction);
      const events = runQuery(scopedQuery(client, "church_events", churchId, "*", paginationOpts), mapEvent);
      const attendance = scopedQuery(client, "event_attendance", churchId, "event_id, member_id", paginationOpts);
      const budgets = runQuery(scopedQuery(client, "budgets", churchId, "*", paginationOpts), mapBudget);
      const recurringExpenses = runQuery(scopedQuery(client, "recurring_expenses", churchId, "*", paginationOpts), mapRecurringExpense);
      const communications = runQuery(scopedQuery(client, "communications", churchId, "*", paginationOpts), mapCommunication);
      const notifications = runQuery(scopedQuery(client, "notifications", churchId, "*", paginationOpts), mapNotification);
      const auditLogs = runQuery(scopedQuery(client, "audit_logs", churchId, "*", paginationOpts), mapAuditLog);
      const groups = runQuery(scopedQuery(client, "groups", churchId, "*", paginationOpts), mapGroup);

      const countMembers = getCount(client, "members", churchId, signal);
      const countTransactions = getCount(client, "transactions", churchId, signal);
      const countEvents = getCount(client, "church_events", churchId, signal);
      const countBudgets = getCount(client, "budgets", churchId, signal);
      const countRecurringExpenses = getCount(client, "recurring_expenses", churchId, signal);
      const countCommunications = getCount(client, "communications", churchId, signal);
      const countNotifications = getCount(client, "notifications", churchId, signal);
      const countAuditLogs = getCount(client, "audit_logs", churchId, signal);
      const countGroups = getCount(client, "groups", churchId, signal);

      const [loadedMembers, loadedTransactions, loadedEvents, attendanceResult, loadedBudgets, loadedRecurringExpenses, loadedCommunications, loadedNotifications, loadedAuditLogs, loadedGroups, totalMembers, totalTransactions, totalEvents, totalBudgets, totalRecurringExpenses, totalCommunications, totalNotifications, totalAuditLogs, totalGroups] = await Promise.all([
        members,
        transactions,
        events,
        attendance,
        budgets,
        recurringExpenses,
        communications,
        notifications,
        auditLogs,
        groups,
        countMembers,
        countTransactions,
        countEvents,
        countBudgets,
        countRecurringExpenses,
        countCommunications,
        countNotifications,
        countAuditLogs,
        countGroups,
      ]);
      if (attendanceResult.error) throw new Error(attendanceResult.error.message);

      return {
        members: loadedMembers,
        transactions: loadedTransactions,
        events: mergeEventAttendance(loadedEvents, attendanceResult.data || []),
        budgets: loadedBudgets,
        recurringExpenses: loadedRecurringExpenses,
        communications: loadedCommunications,
        notifications: loadedNotifications,
        auditLogs: loadedAuditLogs,
        groups: loadedGroups,
        totalMembers,
        totalTransactions,
        totalEvents,
        totalBudgets,
        totalRecurringExpenses,
        totalCommunications,
        totalNotifications,
        totalAuditLogs,
        totalGroups,
      };
    },

    async createAuditLog(input: CreateAuditLogInput): Promise<AuditLog> {
      const { data, error } = await client.from("audit_logs").insert([
        {
          user_id: input.userId,
          user_name: input.userName,
          action: input.action,
          module: input.module,
          severity: input.severity,
          church_id: input.churchId,
        },
      ]).select();
      
      if (error) throw new Error(error.message);
      if (!data || !data[0]) throw new Error('Failed to create audit log');
      
      // Return the created log mapped to AuditLog type
      return mapAuditLog(data[0]);
    },
  };
}
