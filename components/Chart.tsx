import React from 'react';
import {
  ResponsiveContainer,
  LineChart as ReLineChart,
  BarChart as ReBarChart,
  PieChart as RePieChart,
  AreaChart as ReAreaChart,
  Line,
  Bar,
  Pie,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import { Download } from 'lucide-react';

const PALETTE = ['#173b3a', '#b58a45', '#527d77', '#83a69f', '#16806d', '#8d682f', '#d2e1dd'];

export interface ChartData {
  labels: string[];
  datasets: Array<{
    label?: string;
    data: number[];
    backgroundColor?: string | string[];
    borderColor?: string;
    borderWidth?: number;
    tension?: number;
    fill?: boolean;
    /** Renders the series as a dashed line (NexLink comparison series). */
    dash?: boolean;
  }>;
}

export interface ChartLegendRow {
  label: string;
  value: string;
  color: string;
}

export interface ChartProps {
  type: 'line' | 'bar' | 'pie' | 'donut' | 'area';
  data: ChartData;
  title: string;
  height?: number;
  onExport?: () => void;
  loading?: boolean;
  options?: Record<string, unknown>;
  currency?: string;
  /** Node rendered on the right of the card title (e.g. a period select). */
  headerAction?: React.ReactNode;
  /** Centre text for donut charts, e.g. { value: '84.3K', label: 'Expenses' }. */
  donutCenter?: { value: string; label: string };
  /** HTML legend rows (label / value / colour) rendered under the chart. */
  customLegend?: ChartLegendRow[];
  /** Render custom legend rows in one inline row (line/bar charts). */
  legendInline?: boolean;
  /** Custom Y-axis tick formatter (e.g. compact "75K" instead of "KES 75,000"). */
  yAxisFormatter?: (value: number) => string;
  /** Extra classes on the card root (e.g. "h-full" to fill a grid row). */
  className?: string;
}

function toTable(data: ChartData) {
  return data.labels.map((label, i) => {
    const row: Record<string, string | number> = { name: label };
    data.datasets.forEach((ds, di) => {
      row[ds.label || `Series ${di + 1}`] = ds.data[i] ?? 0;
    });
    return row;
  });
}

function formatValue(value: number, currency?: string) {
  if (!currency) return String(value);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
}

const cardBase = 'nx-card w-full min-w-0 rounded-[10px] border border-[var(--nx-border)] bg-white p-5';

export function Chart({
  type,
  data,
  title,
  height = 300,
  onExport,
  loading = false,
  currency,
  headerAction,
  donutCenter,
  customLegend,
  legendInline,
  yAxisFormatter,
  className = '',
}: ChartProps) {
  if (loading) {
    return (
      <div className={`${cardBase} ${className}`}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[17px] font-semibold text-[var(--nx-ink)]">{title}</h3>
        </div>
        <div className="animate-pulse rounded bg-[var(--nx-subtle)]" style={{ height }} />
      </div>
    );
  }

  const rows = toTable(data);
  const axisTick = { fontSize: 12, fill: '#58726d' };

  const renderCartesian = (ChartComponent: typeof ReLineChart, renderSeries: () => React.ReactNode) => (
    <ChartComponent data={rows} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
      <CartesianGrid strokeDasharray="4 4" stroke="#eeeef3" vertical={false} />
      <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
      <YAxis
        tick={axisTick}
        tickLine={false}
        axisLine={false}
        width={64}
        tickFormatter={(v: number) => yAxisFormatter ? yAxisFormatter(v) : formatValue(v, currency)}
      />
      <Tooltip
        cursor={{ stroke: '#b0c9c3', strokeDasharray: '3 3' }}
        contentStyle={{
          borderRadius: 8,
          border: '1px solid #dfe9e5',
          boxShadow: '0 10px 24px rgba(2, 2, 76, 0.08)',
          fontSize: 12,
          color: '#173b3a',
        }}
        formatter={(v: number) => formatValue(Number(v), currency)}
      />
      {!customLegend && (
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12, color: '#696981', paddingTop: 12 }}
        />
      )}
      {renderSeries()}
    </ChartComponent>
  );

  return (
    <div className={`${cardBase} ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-[17px] font-semibold text-[var(--nx-ink)]">{title}</h3>
        <div className="flex items-center gap-2">
          {headerAction}
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              aria-label={`Export ${title}`}
              className="rounded-md p-2 text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-subtle)] hover:text-[var(--nx-ink)]"
            >
              <Download className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="relative w-full min-w-0" style={{ height, width: '100%', minWidth: 0, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          {(type === 'line' || type === 'area') &&
            renderCartesian(
              type === 'line' ? ReLineChart : ReAreaChart,
              () => (
                <>
                  {data.datasets.map((ds, i) => {
                    const color = (ds.borderColor as string) || PALETTE[i % PALETTE.length];
                    return type === 'line' ? (
                      <Line
                        key={i}
                        type="monotone"
                        dataKey={ds.label || `Series ${i + 1}`}
                        stroke={color}
                        strokeWidth={2.5}
                        strokeDasharray={ds.dash ? '6 6' : undefined}
                        isAnimationActive={false}
                        dot={false}
                        activeDot={{ r: 4 }}
                        fill={ds.fill ? color : undefined}
                      />
                    ) : (
                      <Area
                        key={i}
                        type="monotone"
                        dataKey={ds.label || `Series ${i + 1}`}
                        stroke={color}
                        strokeWidth={2.5}
                        fill={(ds.backgroundColor as string) || color}
                        fillOpacity={0.15}
                        isAnimationActive={false}
                      />
                    );
                  })}
                </>
              ),
            )}

          {type === 'bar' &&
            renderCartesian(ReBarChart, () => (
              <>
                {data.datasets.map((ds, i) => (
                  <Bar
                    key={i}
                    dataKey={ds.label || `Series ${i + 1}`}
                    fill={(ds.backgroundColor as string) || PALETTE[i % PALETTE.length]}
                    radius={[4, 4, 0, 0]}
                    barSize={18}
                    isAnimationActive={false}
                  />
                ))}
              </>
            ))}

          {(type === 'pie' || type === 'donut') && (
            <RePieChart>
              <Pie
                data={data.labels.map((label, i) => ({
                  name: label,
                  value: data.datasets[0]?.data[i] ?? 0,
                }))}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={type === 'donut' ? 85 : 100}
                innerRadius={type === 'donut' ? 58 : 0}
                paddingAngle={data.labels.length > 1 ? 2 : 0}
                isAnimationActive={false}
                label={customLegend ? false : undefined}
                labelLine={!customLegend}
              >
                {(data.datasets[0]?.backgroundColor as string[] | undefined)?.map((color, i) => (
                  <Cell key={i} fill={color} stroke="#ffffff" strokeWidth={2} />
                )) ||
                  data.labels.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} stroke="#ffffff" strokeWidth={2} />
                  ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  border: '1px solid #eeeef3',
                  boxShadow: '0 10px 24px rgba(2, 2, 76, 0.08)',
                  fontSize: 12,
                  color: '#0c243c',
                }}
                formatter={(v: number) => formatValue(Number(v), currency)}
              />
              {!customLegend && (
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: '#696981' }} />
              )}
            </RePieChart>
          )}
        </ResponsiveContainer>

        {type === 'donut' && donutCenter && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-bold text-[var(--nx-ink)]">{donutCenter.value}</span>
            <span className="mt-0.5 text-xs text-[var(--nx-muted)]">{donutCenter.label}</span>
          </div>
        )}
      </div>

      {customLegend && (
        <ul className={legendInline ? 'mt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5' : 'mt-4 space-y-2.5'}>
          {customLegend.map((row) => (
            <li key={row.label} className="flex items-center gap-2.5 text-sm">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: row.color }}
                aria-hidden="true"
              />
              <span className="truncate text-[var(--nx-muted)]">{row.label}</span>
              {row.value && (
                <span className="ml-auto font-semibold text-[var(--nx-ink)]">{row.value}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LineChart(props: Omit<ChartProps, 'type'>) {
  return <Chart type="line" {...props} />;
}
export function BarChart(props: Omit<ChartProps, 'type'>) {
  return <Chart type="bar" {...props} />;
}
export function PieChart(props: Omit<ChartProps, 'type'>) {
  return <Chart type="pie" {...props} />;
}
export function AreaChart(props: Omit<ChartProps, 'type'>) {
  return <Chart type="area" {...props} />;
}
export function FinanceChart({ currency = 'KES', type = 'line', ...props }: Omit<ChartProps, 'type'> & { type?: ChartProps['type'] }) {
  return <Chart type={type} currency={currency} {...props} />;
}

export default Chart;
