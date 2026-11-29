// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, cleanup, waitFor } from "@testing-library/react";
import type { User as SupabaseUser } from "@supabase/supabase-js";

const fakeUser: Partial<SupabaseUser> = {
  id: "u-1",
  email: "admin@church.test",
  user_metadata: { name: "Admin", avatar_url: "" },
  app_metadata: { role: "ADMIN", church_id: "c-1" },
};

const fakeSuperAdmin: Partial<SupabaseUser> = {
  id: "super-1",
  email: "owner@imani.test",
  user_metadata: { name: "Owner", avatar_url: "" },
  app_metadata: { role: "SUPER_ADMIN" },
};

const { mockUseSession, mockUseChurch, mockLoadChurchData, mockCreateAuditLog, mockPersistence } = vi.hoisted(() => ({
  mockUseSession: vi.fn(),
  mockUseChurch: vi.fn(),
  mockLoadChurchData: vi.fn(),
  mockCreateAuditLog: vi.fn(),
  mockPersistence: {
    createMember: vi.fn(),
    createMembers: vi.fn(),
    updateMember: vi.fn(),
    deleteMember: vi.fn(),
    createTransaction: vi.fn(),
    updateTransaction: vi.fn(),
    deleteTransaction: vi.fn(),
    createEvent: vi.fn(),
    deleteEvent: vi.fn(),
    replaceEventAttendance: vi.fn(),
    setEventRSVP: vi.fn(),
    createBudget: vi.fn(),
    updateBudget: vi.fn(),
    createRecurringExpense: vi.fn(),
    createCommunication: vi.fn(),
    updateNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    deleteNotification: vi.fn(),
  },
}));

vi.mock("./supabase-auth", () => ({
  useSession: () => mockUseSession(),
  supabase: { auth: { signOut: vi.fn() }, from: vi.fn(), rpc: vi.fn() },
}));

vi.mock("./church-context", () => ({
  useChurch: () => mockUseChurch(),
}));

vi.mock("./persistence", () => ({
  createPersistenceService: vi.fn(() => mockPersistence),
}));

vi.mock("./app-data", () => ({
  createChurchAppDataService: vi.fn(() => ({
    loadChurchAppData: (...args: any[]) => mockLoadChurchData(...args),
    loadAllChurchAppData: (...args: any[]) => mockLoadChurchData(...args),
    loadAllMembers: vi.fn().mockResolvedValue([]),
    loadAllTransactions: vi.fn().mockResolvedValue([]),
    loadDashboardTransactions: vi.fn().mockResolvedValue([]),
    loadLifetimeTitheTransactions: vi.fn().mockResolvedValue([]),
    createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
  })),
}));

vi.mock("./notification-service", () => ({
  countUnread: vi.fn(),
}));

vi.mock("./app-user", () => ({
  mapSupabaseUserToAppUser: (u: any) => ({
    id: u.id,
    name: u.user_metadata?.name || "User",
    role: u.app_metadata?.role || "MEMBER",
    churchId: u.app_metadata?.church_id || null,
    avatar: u.user_metadata?.avatar_url || "",
  }),
  getDefaultViewForUserRole: vi.fn(() => "DASHBOARD"),
}));

import { AppProvider, useApp } from "./AppProvider";

function TestConsumer() {
  const ctx = useApp();
  return (
    <div>
      <span data-testid="loading">{ctx.loading}</span>
      <span data-testid="user">{ctx.currentUser?.name || "none"}</span>
      <span data-testid="members">{ctx.members.length}</span>
    </div>
  );
}

describe("AppProvider", () => {
  afterEach(cleanup);
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders children when ready", async () => {
    mockUseSession.mockReturnValue({ user: null, isAuthenticated: false, isLoading: false });
    mockUseChurch.mockReturnValue({ activeChurchId: null, setActiveChurchId: vi.fn(), churches: [], fetchChurches: vi.fn() });

    render(
      <AppProvider>
        <div data-testid="child">Hello</div>
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("child")).toBeTruthy());
  });

  it("masquerades context through useApp", async () => {
    mockUseSession.mockReturnValue({ user: fakeUser, isAuthenticated: true, isLoading: false });
    mockUseChurch.mockReturnValue({ activeChurchId: null, setActiveChurchId: vi.fn(), churches: [], fetchChurches: vi.fn() });
    mockLoadChurchData.mockResolvedValue({
      members: [], transactions: [], events: [], budgets: [],
      recurringExpenses: [], communications: [], notifications: [],
      auditLogs: [], groups: [], sermons: [],
      totalMembers: 0, totalTransactions: 0, totalEvents: 0,
      totalBudgets: 0, totalRecurringExpenses: 0, totalAuditLogs: 0,
    });

    render(
      <AppProvider>
        <TestConsumer />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("Admin");
    });
  });

  it("handleLogin creates audit log and shows toast", async () => {
    mockUseSession.mockReturnValue({ user: fakeUser, isAuthenticated: true, isLoading: false });
    mockUseChurch.mockReturnValue({ activeChurchId: "c-1", setActiveChurchId: vi.fn(), churches: [], fetchChurches: vi.fn() });
    mockLoadChurchData.mockResolvedValue({
      members: [], transactions: [], events: [], budgets: [],
      recurringExpenses: [], communications: [], notifications: [],
      auditLogs: [], groups: [], sermons: [],
      totalMembers: 0, totalTransactions: 0, totalEvents: 0,
      totalBudgets: 0, totalRecurringExpenses: 0, totalAuditLogs: 0,
    });
    mockCreateAuditLog.mockResolvedValue({ id: "a-1", userId: "u-1", userName: "Admin", action: "Login success", module: "DASHBOARD", severity: "INFO", timestamp: new Date().toISOString() });

    function LoginTest() {
      const { handleLogin, toasts, auditLogs, currentUser } = useApp();
      return (
        <div>
          <span data-testid="user">{currentUser?.name || "none"}</span>
          <span data-testid="toasts">{toasts.length}</span>
          <span data-testid="audits">{auditLogs.length}</span>
          <button onClick={() => handleLogin({ id: "u-1", name: "Admin", role: "ADMIN" as any, avatar: "" })}>
            Login
          </button>
        </div>
      );
    }

    render(
      <AppProvider>
        <LoginTest />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("toasts").textContent).toBe("0"));
    act(() => screen.getByText("Login").click());

    await waitFor(() => {
      expect(screen.getByTestId("toasts").textContent).toBe("1");
    });
    expect(mockCreateAuditLog).toHaveBeenCalledWith(expect.objectContaining({ action: "Login success" }));
  });

  it("keeps super admins in platform mode until a church workspace is opened", async () => {
    mockUseSession.mockReturnValue({ user: fakeSuperAdmin, isAuthenticated: true, isLoading: false });
    mockUseChurch.mockReturnValue({ activeChurchId: null, setActiveChurchId: vi.fn(), churches: [], fetchChurches: vi.fn() });
    mockLoadChurchData.mockResolvedValue({
      members: [], transactions: [], events: [], budgets: [],
      recurringExpenses: [], communications: [], notifications: [],
      auditLogs: [], groups: [], sermons: [],
      totalMembers: 0, totalTransactions: 0, totalEvents: 0,
      totalBudgets: 0, totalRecurringExpenses: 0, totalAuditLogs: 0,
    });

    function SuperAdminLoginTest() {
      const { handleLogin, loading, viewingPlatform, toasts } = useApp();
      return (
        <div>
          <span data-testid="loading">{loading}</span>
          <span data-testid="platform">{String(viewingPlatform)}</span>
          <span data-testid="toasts">{toasts.length}</span>
          <button onClick={() => handleLogin({ id: "super-1", name: "Owner", role: "SUPER_ADMIN" as any, avatar: "" })}>
            Login
          </button>
        </div>
      );
    }

    render(
      <AppProvider>
        <SuperAdminLoginTest />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("ready");
      expect(screen.getByTestId("platform").textContent).toBe("true");
    });

    act(() => screen.getByText("Login").click());

    await waitFor(() => {
      expect(screen.getByTestId("toasts").textContent).toBe("1");
    });
    expect(mockLoadChurchData).not.toHaveBeenCalled();
    expect(mockCreateAuditLog).not.toHaveBeenCalled();
  });

  it("handleAddMember calls persistence and updates state", async () => {
    mockUseSession.mockReturnValue({ user: fakeUser, isAuthenticated: true, isLoading: false });
    mockUseChurch.mockReturnValue({ activeChurchId: "c-1", setActiveChurchId: vi.fn(), churches: [], fetchChurches: vi.fn() });
    mockLoadChurchData.mockResolvedValue({
      members: [], transactions: [], events: [], budgets: [],
      recurringExpenses: [], communications: [], notifications: [],
      auditLogs: [], groups: [], sermons: [],
      totalMembers: 0, totalTransactions: 0, totalEvents: 0,
      totalBudgets: 0, totalRecurringExpenses: 0, totalAuditLogs: 0,
    });
    mockCreateAuditLog.mockResolvedValue({});
    mockPersistence.createMember.mockResolvedValue({
      id: "m-new", firstName: "Jane", lastName: "Doe", phone: "+254700000000",
      email: "", location: "Nairobi", groups: [], status: "Active", joinDate: "2026-01-01",
    });

    function AddMemberTest() {
      const { handleAddMember, members, allMembers, toasts } = useApp();
      return (
        <div>
          <span data-testid="members">{members.length}</span>
          <span data-testid="all-members">{allMembers.length}</span>
          <span data-testid="toasts">{toasts.length}</span>
          <button onClick={() => handleAddMember({
            id: "", firstName: "Jane", lastName: "Doe", phone: "+254700000000",
            email: "", location: "Nairobi", groups: [], status: "Active" as any, joinDate: "2026-01-01",
          })}>
            Add
          </button>
        </div>
      );
    }

    render(
      <AppProvider>
        <AddMemberTest />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("members").textContent).toBe("0"));
    await act(async () => screen.getByText("Add").click());

    await waitFor(() => {
      expect(screen.getByTestId("members").textContent).toBe("1");
      expect(screen.getByTestId("all-members").textContent).toBe("1");
    });
    expect(mockPersistence.createMember).toHaveBeenCalledOnce();
  });


  it("keeps dashboard tithe records in sync with finance transaction mutations", async () => {
    mockUseSession.mockReturnValue({ user: fakeUser, isAuthenticated: true, isLoading: false });
    mockUseChurch.mockReturnValue({ activeChurchId: "c-1", setActiveChurchId: vi.fn(), churches: [], fetchChurches: vi.fn() });
    mockLoadChurchData.mockResolvedValue({
      members: [], transactions: [], events: [], budgets: [],
      recurringExpenses: [], communications: [], notifications: [],
      auditLogs: [], groups: [], sermons: [],
      totalMembers: 0, totalTransactions: 0, totalEvents: 0,
      totalBudgets: 0, totalRecurringExpenses: 0, totalAuditLogs: 0,
    });
    mockCreateAuditLog.mockResolvedValue({});
    const tithe = {
      id: "t-1", memberName: "Jane Doe", amount: 500, type: "Tithe",
      paymentMethod: "Cash", date: "2026-11-04", reference: "T-1",
      category: "Income", source: "MANUAL",
    } as any;
    mockPersistence.createTransaction.mockResolvedValue(tithe);
    mockPersistence.updateTransaction.mockResolvedValue({ ...tithe, type: "Offering" });
    mockPersistence.deleteTransaction.mockResolvedValue(undefined);

    function FinanceMutationTest() {
      const { handleAddTransaction, handleUpdateTransaction, handleDeleteTransaction, transactions, lifetimeTitheTransactions } = useApp();
      return (
        <div>
          <span data-testid="ledger-count">{transactions.length}</span>
          <span data-testid="tithe-count">{lifetimeTitheTransactions.length}</span>
          <button onClick={() => handleAddTransaction(tithe)}>Add tithe</button>
          <button onClick={() => handleUpdateTransaction({ ...tithe, type: "Offering" })}>Edit as offering</button>
          <button onClick={() => handleDeleteTransaction("t-1")}>Delete transaction</button>
        </div>
      );
    }

    render(<AppProvider><FinanceMutationTest /></AppProvider>);

    await waitFor(() => expect(screen.getByTestId("ledger-count").textContent).toBe("0"));
    await act(async () => screen.getByText("Add tithe").click());
    await waitFor(() => {
      expect(screen.getByTestId("ledger-count").textContent).toBe("1");
      expect(screen.getByTestId("tithe-count").textContent).toBe("1");
    });

    await act(async () => screen.getByText("Edit as offering").click());
    await waitFor(() => {
      expect(screen.getByTestId("ledger-count").textContent).toBe("1");
      expect(screen.getByTestId("tithe-count").textContent).toBe("0");
    });

    await act(async () => screen.getByText("Delete transaction").click());
    await waitFor(() => {
      expect(screen.getByTestId("ledger-count").textContent).toBe("0");
      expect(screen.getByTestId("tithe-count").textContent).toBe("0");
    });
  });

  it("reaches ready when auth finishes loading with no user", async () => {
    mockUseSession.mockReturnValue({ user: null, isAuthenticated: false, isLoading: false });
    mockUseChurch.mockReturnValue({ activeChurchId: null, setActiveChurchId: vi.fn(), churches: [], fetchChurches: vi.fn() });

    function LoadingTest() {
      const { loading } = useApp();
      return <span data-testid="loading">{loading}</span>;
    }

    render(
      <AppProvider>
        <LoadingTest />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("ready");
    });
  });
});
