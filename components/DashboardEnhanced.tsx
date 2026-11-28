import React, { useState, useEffect, useMemo } from 'react';
import { Coins, CreditCard, BarChart3, Users, RefreshCw } from 'lucide-react';
import { useApp } from '../src/lib/AppProvider';
import { ClientPageHeader } from './shared/ClientPageHeader';
import { StatsCard } from './StatsCard';
import { Chart, FinanceChart, type ChartData, type ChartLegendRow } from './Chart';
import { DataTable } from './DataTable';
import { supabase } from '../src/lib/supabase';
import { Decimal } from '../src/lib/decimal';
import { formatCurrency } from '../src/lib/services/finance-service';

// Shared style maps for KPI cards
const bgColorClasses = {
  primary: 'bg-[#eceafd]',
  success: 'bg-[#e5f7ee]',
  warning: 'bg-[#fff4e0]',
  danger: 'bg-[#fdecec]'
};

const colorClasses = {
  primary: 'text-[var(--nx-accent)]',
  success: 'text-[#16a34a]',
  warning: 'text-[#d97706]',
  danger: 'text-[#dc2626]'
};

/* ------------------------------------------------------------------ helpers */

const EXPENSE_COLORS = ['#5955d1', '#7d79e5', '#a5a2ef', '#c9c7f6', '#e8e7fb'];

const money = (n: number) => formatCurrency(Decimal.fromNumber(n));

/** Compact money for tight spots: KES 1.2M / KES 75.4K, full form below 1K. */
const compactMoney = (n: number) => {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `KES ${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `KES ${(n / 1_000).toFixed(1)}K`;
  return `KES ${Math.round(n)}`;
};

/** KPI values stay compact so four cards fit the NexLink stat row. */
const kpiMoney = (n: number) => (Math.abs(n) >= 1_000 ? compactMoney(n) : money(n));

const shortDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('') || 'CH';

/** Semicircular gauge, NexLink Monthly Target style. */
function Gauge({ percent, value, label }: { percent: number; value: string; label: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 78;
  const arcLength = Math.PI * radius;
  const dash = (clamped / 100) * arcLength;
  const arc = `M 22 96 A ${radius} ${radius} 0 0 1 178 96`;

  return (
    <svg
      viewBox="0 0 200 116"
      className="w-full max-w-[240px]"
      role="img"
      aria-label={`${label}: ${value}`}
    >
      <path d={arc} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="14" strokeLinecap="round" />
      <path
        d={arc}
        fill="none"
        stroke="#ffffff"
        strokeWidth="14"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${arcLength}`}
      />
      <text x="100" y="80" textAnchor="middle" fill="#ffffff" style={{ fontSize: 26, fontWeight: 700 }}>
        {value}
      </text>
      <text x="100" y="99" textAnchor="middle" fill="rgba(255,255,255,0.85)" style={{ fontSize: 12 }}>
        {label}
      </text>
    </svg>
  );
}

/* ----------------------------------------------------------------- component */

interface TransactionRow {
  id: string;
  name: string;
  initials: string;
  date: string;
  sortDate: number;
  description: string;
  notes: string;
  category: string;
  amount: number;
  method: string;
}

export function DashboardEnhanced({ churchId: churchIdProp }: { churchId?: string } = {}) {
  const { currentUser } = useApp();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [members, setMembers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [chartYear, setChartYear] = useState<'this' | 'last'>('this');
  const [txPage, setTxPage] = useState(1);
  const [txPageSize, setTxPageSize] = useState(10);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Use the app session (AppProvider already tracks auth state). Avoids
      // repeated auth.getUser() calls when the session is not ready.
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      const churchId = churchIdProp || currentUser.churchId;
      if (!churchId) {
        throw new Error('No church context found');
      }

      const [membersResult, transactionsResult] = await Promise.all([
        supabase.from('members').select('*').eq('church_id', churchId),
        supabase.from('transactions').select('*').eq('church_id', churchId).order('date', { ascending: false }),
      ]);

      if (membersResult.error) throw new Error(membersResult.error.message);
      if (transactionsResult.error) throw new Error(transactionsResult.error.message);

      setMembers(membersResult.data || []);
      setTransactions(transactionsResult.data || []);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchData();
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, churchIdProp]);

  // A shorter result set can leave the table past its last page.
  useEffect(() => {
    setTxPage(1);
  }, [transactions]);

  /* ---------------------------------------------------------- derived data */

  const totals = useMemo(() => {
    const totalIncome = transactions
      .filter((t) => t.category === 'Income')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const totalExpenses = transactions
      .filter((t) => t.category === 'Expense')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    return {
      totalIncome,
      totalExpenses,
      netPosition: totalIncome - totalExpenses,
      totalMembers: members.length,
    };
  }, [members, transactions]);

  // Monthly target: this month's giving measured against last month's.
  const target = useMemo(() => {
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let thisMonth = 0;
    let lastMonth = 0;
    let today = 0;
    let count = 0;

    transactions.forEach((t) => {
      if (t.category !== 'Income') return;
      const date = new Date(t.date);
      if (Number.isNaN(date.getTime())) return;
      const amount = Number(t.amount || 0);
      if (date >= startOfThisMonth) {
        thisMonth += amount;
        count += 1;
      } else if (date >= startOfLastMonth) lastMonth += amount;
      if (date >= startOfToday) today += amount;
    });

    const percent = lastMonth > 0 ? Math.round((thisMonth / lastMonth) * 100) : thisMonth > 0 ? 100 : 0;
    const delta = lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null;

    return {
      thisMonth,
      lastMonth,
      today,
      count,
      percent,
      delta,
      monthLabel: now.toLocaleString('en', { month: 'long' }),
    };
  }, [transactions]);

  // Revenue vs Expenses for the selected year.
  const financeChart = useMemo<ChartData>(() => {
    const now = new Date();
    const year = now.getFullYear() - (chartYear === 'last' ? 1 : 0);
    const monthCount = chartYear === 'this' ? now.getMonth() + 1 : 12;
    const months = Array.from({ length: monthCount }, (_, index) => new Date(year, index, 1));

    const inMonth = (value: string, month: Date) => {
      const date = new Date(value);
      return (
        !Number.isNaN(date.getTime()) &&
        date.getMonth() === month.getMonth() &&
        date.getFullYear() === month.getFullYear()
      );
    };

    const yearTransactions = transactions.filter((t) => {
      const date = new Date(t.date);
      return !Number.isNaN(date.getTime()) && date.getFullYear() === year;
    });

    return {
      labels: months.map((month) => month.toLocaleString('en', { month: 'short' })),
      datasets: [
        {
          label: 'Income',
          data: months.map((month) =>
            yearTransactions
              .filter((t) => t.category === 'Income' && inMonth(t.date, month))
              .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0)
          ),
          borderColor: '#5955d1',
          tension: 0.4,
          fill: false,
        },
        {
          label: 'Expenses',
          data: months.map((month) =>
            yearTransactions
              .filter((t) => t.category === 'Expense' && inMonth(t.date, month))
              .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0)
          ),
          borderColor: '#0c243c',
          tension: 0.4,
          fill: false,
          dash: true,
        },
      ],
    };
  }, [transactions, chartYear]);

  // Expense breakdown: spending grouped by transaction type.
  const expenseBreakdown = useMemo(() => {
    const totalsByType = new Map<string, number>();
    transactions.forEach((t) => {
      if (t.category !== 'Expense') return;
      const key = t.type || 'Other';
      totalsByType.set(key, (totalsByType.get(key) || 0) + Math.abs(Number(t.amount || 0)));
    });

    const entries = [...totalsByType.entries()].sort((a, b) => b[1] - a[1]);
    const grandTotal = entries.reduce((sum, [, value]) => sum + value, 0);

    let display = entries.slice(0, 5);
    if (entries.length > 5) {
      const other = entries.slice(5).reduce((sum, [, value]) => sum + value, 0);
      display = [...display.slice(0, 4), ['Other', other]];
    }

    return {
      grandTotal,
      rows: display.map(([name, value], index) => ({
        name,
        value,
        color: EXPENSE_COLORS[index % EXPENSE_COLORS.length],
        percent: grandTotal > 0 ? Math.round((value / grandTotal) * 100) : 0,
      })),
    };
  }, [transactions]);

  const expenseChart = useMemo<ChartData>(
    () => ({
      labels: expenseBreakdown.rows.map((row) => row.name),
      datasets: [
        {
          data: expenseBreakdown.rows.map((row) => row.value),
          backgroundColor: expenseBreakdown.rows.map((row) => row.color),
        },
      ],
    }),
    [expenseBreakdown]
  );

  const expenseLegend = useMemo<ChartLegendRow[]>(
    () =>
      expenseBreakdown.rows.map((row) => ({
        label: row.name,
        value: `${row.percent}%`,
        color: row.color,
      })),
    [expenseBreakdown]
  );

  // Recent transactions for the table.
  const txRows = useMemo<TransactionRow[]>(
    () =>
      transactions.slice(0, 200).map((t) => {
        const name = t.member_name || 'Church fund';
        return {
          id: t.id,
          name,
          initials: initialsOf(name),
          date: shortDate(t.date),
          sortDate: new Date(t.date).getTime() || 0,
          description: t.type || 'Transaction',
          notes: t.notes || '',
          category: t.category || '',
          amount: Number(t.amount || 0),
          method: t.payment_method || '—',
        };
      }),
    [transactions]
  );

  const txColumns = [
    {
      key: 'name',
      title: 'Name',
      render: (_value: unknown, row: TransactionRow) => (
        <span className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eceafd] text-xs font-bold text-[var(--nx-accent)]">
            {row.initials}
          </span>
          <span className="font-medium text-[var(--nx-ink)]">{row.name}</span>
        </span>
      ),
    },
    {
      key: 'sortDate',
      title: 'Date',
      sortable: true,
      render: (_value: unknown, row: TransactionRow) => <span className="whitespace-nowrap">{row.date}</span>,
    },
    {
      key: 'description',
      title: 'Description',
      render: (_value: unknown, row: TransactionRow) => (
        <span className="block max-w-[260px]">
          <span className="font-medium">{row.description}</span>
          {row.notes && (
            <span className="block truncate text-xs text-[var(--nx-muted)]" title={row.notes}>
              {row.notes}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'category',
      title: 'Category',
      render: (_value: unknown, row: TransactionRow) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
            row.category === 'Income'
              ? 'bg-[#e5f7ee] text-[#16a34a]'
              : 'bg-[#fdecec] text-[#dc2626]'
          }`}
        >
          {row.category || '—'}
        </span>
      ),
    },
    {
      key: 'amount',
      title: 'Amount',
      sortable: true,
      render: (_value: unknown, row: TransactionRow) => (
        <span
          className={`whitespace-nowrap font-semibold tabular-nums ${
            row.amount < 0 || row.category === 'Expense' ? 'text-[#dc2626]' : 'text-[#16a34a]'
          }`}
        >
          {row.category === 'Expense' ? '−' : '+'}
          {money(Math.abs(row.amount))}
        </span>
      ),
    },
    {
      key: 'method',
      title: 'Method',
      render: (_value: unknown, row: TransactionRow) => (
        <span className="whitespace-nowrap text-[var(--nx-muted)]">{row.method}</span>
      ),
    },
  ];

  /* ---------------------------------------------------------------- render */

  const pageClass = 'imani-page imani-page--dashboard mx-auto max-w-[1500px] pb-10';

  if (loading) {
    return (
      <div className={`${pageClass} space-y-6`} aria-busy="true" aria-label="Loading dashboard">
        <div className="space-y-2">
          <div className="h-3.5 w-32 animate-pulse rounded bg-[var(--nx-subtle)]"></div>
          <div className="h-7 w-52 animate-pulse rounded bg-[var(--nx-subtle)]"></div>
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
          <div className="space-y-6 xl:col-span-3">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="nx-card h-24 animate-pulse rounded-[10px] border border-[var(--nx-border)] bg-white"
                ></div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="nx-card h-[420px] animate-pulse rounded-[10px] border border-[var(--nx-border)] bg-white lg:col-span-2"></div>
              <div className="nx-card h-[420px] animate-pulse rounded-[10px] border border-[var(--nx-border)] bg-white"></div>
            </div>
          </div>
          <div
            className="nx-target h-[420px] animate-pulse rounded-[10px]"
          ></div>
        </div>
        <div className="nx-card h-72 animate-pulse rounded-[10px] border border-[var(--nx-border)] bg-white"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={pageClass}>
        <div role="alert" className="rounded-[10px] border border-[#f3c2c2] bg-[#fdecec] p-6">
          <h3 className="text-lg font-semibold">Error Loading Dashboard</h3>
          <p className="mt-2 text-sm text-[#a4231c]">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="mt-4 rounded-md bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#c01e1e] disabled:opacity-50"
          >
            {refreshing ? 'Refreshing…' : 'Try Again'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${pageClass} space-y-6`}>
      <ClientPageHeader
        title="Dashboard"
        subtitle="Welcome back! Here's what's happening with your church."
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-md border border-[var(--nx-border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--nx-ink)] transition-colors hover:bg-[var(--nx-subtle)] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className="space-y-6 xl:col-span-3">
          {/* KPI row — NexLink finance stat cards */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {([
              { label: 'Total Income', value: kpiMoney(totals.totalIncome), icon: Coins, tone: 'success' },
              { label: 'Total Expenses', value: kpiMoney(Math.abs(totals.totalExpenses)), icon: CreditCard, tone: 'danger' },
              { label: 'Net Position', value: kpiMoney(totals.netPosition), icon: BarChart3, tone: 'primary' },
              { label: 'Total Members', value: String(totals.totalMembers), icon: Users, tone: 'warning' },
            ] as const).map(({ label, value, icon: Icon, tone }) => (
              <div key={label} className="nx-card flex items-center gap-4 px-5 py-4">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${bgColorClasses[tone]}`}
                >
                  <Icon className={`h-5 w-5 ${colorClasses[tone]}`} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="nx-kpi-label">{label}</p>
                  <p className="nx-kpi-value truncate">{value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Revenue vs Expenses + Expense Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <FinanceChart
                title="Revenue vs Expenses"
                data={financeChart}
                height={330}
                currency="KES"
                customLegend={financeChart.datasets.map((ds, i) => ({
                  label: ds.label || `Series ${i + 1}`,
                  value: '',
                  color: (ds.borderColor as string) || '#5955d1',
                }))}
                legendInline={true}
                yAxisFormatter={(value) =>
                  Math.abs(value) >= 1000 ? `${Math.round(value / 1000)}K` : String(value)
                }
                headerAction={
                  <select
                    value={chartYear}
                    onChange={(event) => setChartYear(event.target.value as 'this' | 'last')}
                    aria-label="Chart period"
                    className="rounded-md border border-[var(--nx-border)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--nx-ink)] outline-none"
                  >
                    <option value="this">This Year</option>
                    <option value="last">Last Year</option>
                  </select>
                }
              />
            </div>

            <div>
              {expenseBreakdown.grandTotal > 0 ? (
                <Chart
                  type="donut"
                  title="Expense Breakdown"
                  data={expenseChart}
                  height={230}
                  className="h-full"
                  currency="KES"
                  donutCenter={{ value: compactMoney(expenseBreakdown.grandTotal), label: 'Expenses' }}
                  customLegend={expenseLegend}
                />
              ) : (
                <div className="flex h-full flex-col rounded-[10px] border border-[var(--nx-border)] bg-white p-5">
                  <h3 className="text-[17px] font-semibold text-[var(--nx-ink)]">Expense Breakdown</h3>
                  <div className="flex h-[300px] items-center justify-center px-4 text-center text-sm text-[var(--nx-muted)]">
                    No expenses recorded yet
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Monthly Target — NexLink finance highlight card */}
        <div>
          <div className="nx-target relative overflow-hidden rounded-[10px] px-6 pb-6 pt-5">
            <div className="relative z-10 flex items-center justify-between gap-3">
              <p className="text-[17px] font-semibold text-white">Monthly Target</p>
              <span
                className="rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)' }}
              >
                {target.monthLabel}
              </span>
            </div>

            <div className="relative z-10 mt-3 flex items-baseline gap-2">
              <span className="text-[32px] font-bold leading-none text-white">{target.percent}%</span>
              <span className="text-xs font-medium text-white/85">
                {target.delta === null
                  ? 'New giving this month'
                  : `${target.delta >= 0 ? '+' : ''}${target.delta}% vs last month`}
              </span>
            </div>

            <div className="relative z-10 mt-4 flex justify-center">
              <Gauge
                percent={target.percent}
                value={compactMoney(target.thisMonth).replace('KES ', '')}
                label={`${target.count} ${target.count === 1 ? 'gift' : 'gifts'}`}
              />
            </div>

            <p className="relative z-10 mt-3 text-center text-sm leading-relaxed text-white/90">
              {target.today > 0 ? (
                <>
                  You collected <span className="font-semibold text-yellow-200">{compactMoney(target.today)}</span>{' '}
                  today — keep up the good trends!
                </>
              ) : (
                <>No giving recorded yet today — every day is a fresh start.</>
              )}
            </p>

            <div className="nx-target-panel relative z-10 mt-5 grid grid-cols-3 gap-2 rounded-lg px-4 py-3 text-center">
              {[
                { label: 'Target', value: compactMoney(target.lastMonth).replace('KES ', '') },
                { label: 'Revenue', value: compactMoney(target.thisMonth).replace('KES ', '') },
                { label: 'Today', value: compactMoney(target.today).replace('KES ', '') },
              ].map((item) => (
                <div key={item.label}>
                  <p className="nx-target-value text-sm font-bold">{item.value}</p>
                  <p className="nx-target-label mt-0.5 text-[11px]">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <DataTable<TransactionRow>
        title="Recent Transactions"
        data={txRows}
        columns={txColumns}
        emptyMessage="No transactions yet"
        searchable={true}
        searchPlaceholder="Search"
        pagination={{
          page: txPage,
          pageSize: txPageSize,
          total: txRows.length,
          onPageChange: setTxPage,
          onPageSizeChange: (size) => {
            setTxPageSize(size);
            setTxPage(1);
          },
        }}
      />
    </div>
  );
}

export default DashboardEnhanced;
