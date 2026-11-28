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
  primary: 'bg-[#e8f0ee]',
  success: 'bg-[#e5f7ee]',
  warning: 'bg-[#fff4e0]',
  danger: 'bg-[#fdecec]'
};

const colorClasses = {
  primary: 'text-[#173b3a]',
  success: 'text-[#16a34a]',
  warning: 'text-[#d97706]',
  danger: 'text-[#dc2626]'
};

/* ------------------------------------------------------------------ helpers */

const EXPENSE_COLORS = ['#173b3a', '#b58a45', '#527d77', '#83a69f', '#d2e1dd'];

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
          borderColor: '#173b3a',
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
          borderColor: '#b58a45',
          tension: 0.4,
          fill: false,
          dash: true,
        },
      ],
    };
  }, [transactions, chartYear]);

  // Lifetime tithe trend: use all recorded tithe income, not a rolling seven-day window.
  const lifetimeTithes = useMemo(
    () => transactions
      .filter((t) => t.type === 'Tithe' && t.category === 'Income')
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [transactions]
  );

  const lifetimeTitheChart = useMemo<ChartData>(() => {
    if (!lifetimeTithes.length) return { labels: [], datasets: [{ label: 'Tithe income', data: [], borderColor: '#173b3a', tension: 0.3, fill: false }] };
    const validDates = lifetimeTithes.map((t) => new Date(t.date)).filter((d) => !Number.isNaN(d.getTime()));
    if (!validDates.length) return { labels: [], datasets: [{ label: 'Tithe income', data: [], borderColor: '#173b3a', tension: 0.3, fill: false }] };
    const first = new Date(Math.min(...validDates.map((d) => d.getTime())));
    const last = new Date();
    const months: Date[] = [];
    for (let cursor = new Date(first.getFullYear(), first.getMonth(), 1); cursor <= new Date(last.getFullYear(), last.getMonth(), 1); cursor.setMonth(cursor.getMonth() + 1)) {
      months.push(new Date(cursor));
    }
    return {
      labels: months.map((month) => month.toLocaleString('en', { month: 'short', year: '2-digit' })),
      datasets: [{
        label: 'Tithe income',
        data: months.map((month) => lifetimeTithes
          .filter((t) => {
            const date = new Date(t.date);
            return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
          })
          .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0)),
        borderColor: '#173b3a',
        tension: 0.3,
        fill: false,
      }],
    };
  }, [lifetimeTithes]);

  const latestTitheRows = useMemo<TransactionRow[]>(() => lifetimeTithes.slice(0, 5).map((t) => {
    const name = t.member_name || 'Church fund';
    return {
      id: t.id, name, initials: initialsOf(name), date: shortDate(t.date),
      sortDate: new Date(t.date).getTime() || 0, description: 'Tithe',
      notes: t.notes || '', category: t.category || 'Income',
      amount: Number(t.amount || 0), method: t.payment_method || '—',
    };
  }), [lifetimeTithes]);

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
        <section className="space-y-5" aria-label="Church financial overview">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {([
            { label: 'Lifetime Income', value: kpiMoney(totals.totalIncome), icon: Coins, tone: 'success' },
            { label: 'Lifetime Expenses', value: kpiMoney(Math.abs(totals.totalExpenses)), icon: CreditCard, tone: 'danger' },
            { label: 'Net Position', value: kpiMoney(totals.netPosition), icon: BarChart3, tone: 'primary' },
            { label: 'Active Members', value: String(members.filter((m) => String(m.status || '').toLowerCase() === 'active').length), icon: Users, tone: 'warning' },
          ] as const).map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="nx-card flex items-center gap-4 px-5 py-4">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${bgColorClasses[tone]}`}>
                <Icon className={`h-5 w-5 ${colorClasses[tone]}`} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="nx-kpi-label">{label}</p>
                <p className="nx-kpi-value truncate">{value}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="xl:col-span-2">
            {lifetimeTithes.length ? (
              <FinanceChart
                title="Lifetime Tithe Giving"
                data={lifetimeTitheChart}
                height={300}
                currency="KES"
                customLegend={[{ label: 'Tithe income', value: money(lifetimeTithes.reduce((sum, t) => sum + Number(t.amount || 0), 0)), color: '#173b3a' }]}
                legendInline
                yAxisFormatter={(value) => Math.abs(value) >= 1000 ? `${Math.round(value / 1000)}K` : String(value)}
              />
            ) : (
              <div className="nx-card flex min-h-[300px] flex-col justify-center p-6 text-center">
                <h3 className="text-base font-semibold text-[#173b3a]">Lifetime Tithe Giving</h3>
                <p className="mt-2 text-sm text-[#58726d]">Tithe contributions will appear here once recorded.</p>
              </div>
            )}
          </div>
          <div className="nx-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#173b3a]">Giving summary</h3>
                <p className="mt-1 text-xs text-[#58726d]">All recorded tithe income</p>
              </div>
              <span className="rounded-md bg-[#e8f0ee] px-2.5 py-1 text-xs font-semibold text-[#173b3a]">{lifetimeTithes.length} records</span>
            </div>
            <p className="mt-5 text-2xl font-semibold tracking-tight text-[#173b3a]">{money(lifetimeTithes.reduce((sum, t) => sum + Number(t.amount || 0), 0))}</p>
            <div className="mt-4 border-t border-[#dfe9e5] pt-3 text-sm text-[#58726d]">
              <div className="flex justify-between gap-3"><span>Latest contribution</span><strong className="text-[#173b3a]">{latestTitheRows[0]?.date || '—'}</strong></div>
              <div className="mt-2 flex justify-between gap-3"><span>Average contribution</span><strong className="text-[#173b3a]">{lifetimeTithes.length ? money(lifetimeTithes.reduce((sum, t) => sum + Number(t.amount || 0), 0) / lifetimeTithes.length) : money(0)}</strong></div>
            </div>
          </div>
        </div>
        <DataTable<TransactionRow>
          title="Latest 5 Tithe Contributions"
          data={latestTitheRows}
          columns={[txColumns[0], txColumns[1], txColumns[5], txColumns[4]]}
          emptyMessage="No tithe contributions recorded yet"
          searchable={false}
        />
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2" aria-label="Financial analysis">
        <FinanceChart
          title="Revenue vs Expenses"
          data={financeChart}
          height={280}
          currency="KES"
          customLegend={financeChart.datasets.map((ds, i) => ({
            label: ds.label || `Series ${i + 1}`,
            value: '',
            color: (ds.borderColor as string) || '#173b3a',
          }))}
          legendInline
          yAxisFormatter={(value) => Math.abs(value) >= 1000 ? `${Math.round(value / 1000)}K` : String(value)}
          headerAction={
            <select
              value={chartYear}
              onChange={(event) => setChartYear(event.target.value as 'this' | 'last')}
              aria-label="Chart period"
              className="rounded-md border border-[#dfe9e5] bg-white px-3 py-1.5 text-sm font-medium text-[#173b3a] outline-none"
            >
              <option value="this">This Year</option>
              <option value="last">Last Year</option>
            </select>
          }
        />
        {expenseBreakdown.grandTotal > 0 ? (
          <Chart
            type="donut"
            title="Expense Breakdown"
            data={expenseChart}
            height={280}
            currency="KES"
            donutCenter={{ value: compactMoney(expenseBreakdown.grandTotal), label: 'Expenses' }}
            customLegend={expenseLegend}
          />
        ) : (
          <div className="nx-card flex min-h-[280px] flex-col justify-center p-5">
            <h3 className="text-base font-semibold text-[#173b3a]">Expense Breakdown</h3>
            <p className="mt-2 text-sm text-[#58726d]">No expenses recorded yet.</p>
          </div>
        )}
      </section>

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
