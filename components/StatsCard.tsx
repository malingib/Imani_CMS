import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  trend?: {
    direction: 'up' | 'down' | 'neutral';
    value: string;
    period: string;
  };
  icon: React.ReactNode;
  action?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary' | 'outline';
  };
  color?: 'primary' | 'success' | 'warning' | 'danger';
  loading?: boolean;
  className?: string;
}

// Shared style maps — defined at module scope so both card variants can use them.
const colorClasses = {
  primary: 'text-[var(--nx-accent)]',
  success: 'text-[#16a34a]',
  warning: 'text-[#d97706]',
  danger: 'text-[#dc2626]'
};

const bgColorClasses = {
  primary: 'bg-[#eceafd]',
  success: 'bg-[#e5f7ee]',
  warning: 'bg-[#fff4e0]',
  danger: 'bg-[#fdecec]'
};

const trendIcon = {
  up: <TrendingUp className="h-3.5 w-3.5" />,
  down: <TrendingDown className="h-3.5 w-3.5" />,
  neutral: <Minus className="h-3.5 w-3.5" />
};

const trendColor = {
  up: 'text-[#16a34a]',
  down: 'text-[#dc2626]',
  neutral: 'text-[var(--nx-muted)]'
};

const cardBase = 'rounded-[10px] border border-[var(--nx-border)] bg-white';

export function StatsCard({
  title,
  value,
  trend,
  icon,
  action,
  color = 'primary',
  loading = false,
  className = ''
}: StatsCardProps) {
  if (loading) {
    return (
      <div className={`${cardBase} p-4 ${className}`}>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-[var(--nx-subtle)]"></div>
          <div className="flex-1 space-y-2">
            <div className="h-3 w-24 animate-pulse rounded bg-[var(--nx-subtle)]"></div>
            <div className="h-5 w-28 animate-pulse rounded bg-[var(--nx-subtle)]"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${cardBase} p-4 ${className}`}>
      <div className="flex items-start gap-2.5">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${bgColorClasses[color]}`}>
          <span className={colorClasses[color]}>{icon}</span>
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-xs font-semibold text-[var(--nx-muted)]">{title}</h3>
          <p className="mt-0.5 truncate text-xl font-bold leading-tight tracking-tight text-[var(--nx-ink)]">{value}</p>
        </div>
      </div>

      {(trend || action) && (
        <div className="mt-3 flex items-center justify-between gap-3">
          {trend && (
            <div className={`flex items-center gap-1 text-xs font-semibold ${trendColor[trend.direction]}`}>
              {trendIcon[trend.direction]}
              <span>{trend.value}</span>
              <span className="font-normal text-[var(--nx-muted)]">vs {trend.period}</span>
            </div>
          )}

          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                action.variant === 'primary'
                  ? 'bg-[var(--nx-accent)] text-white hover:bg-[var(--nx-accent-strong)]'
                  : action.variant === 'secondary'
                  ? 'bg-[var(--nx-subtle)] text-[var(--nx-ink)] hover:bg-[#e9e9f4]'
                  : 'border border-[var(--nx-border)] bg-white text-[var(--nx-ink)] hover:bg-[var(--nx-subtle)]'
              }`}
            >
              {action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Enhanced stats card with additional features
interface EnhancedStatsCardProps extends StatsCardProps {
  description?: string;
  progress?: number;
  target?: number;
  chartData?: {
    labels: string[];
    values: number[];
  };
}

export function EnhancedStatsCard({
  title,
  value,
  trend,
  icon,
  action,
  color = 'primary',
  loading = false,
  className = '',
  description,
  progress,
  target,
  chartData
}: EnhancedStatsCardProps) {
  if (loading) {
    return (
      <div className={`${cardBase} p-4 ${className}`}>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-[var(--nx-subtle)]"></div>
          <div className="flex-1 space-y-2">
            <div className="h-3 w-24 animate-pulse rounded bg-[var(--nx-subtle)]"></div>
            <div className="h-5 w-28 animate-pulse rounded bg-[var(--nx-subtle)]"></div>
          </div>
        </div>
      </div>
    );
  }

  const progressPercent = progress !== undefined && target !== undefined
    ? Math.min(100, Math.round((progress / Math.max(target, 1)) * 100))
    : 0;

  const barColor =
    color === 'primary' ? 'bg-[var(--nx-accent)]' :
    color === 'success' ? 'bg-[#16a34a]' :
    color === 'warning' ? 'bg-[#d97706]' :
    'bg-[#dc2626]';

  return (
    <div className={`${cardBase} p-4 ${className}`}>
      <div className="flex items-center gap-2.5">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${bgColorClasses[color]}`}>
          <span className={colorClasses[color]}>{icon}</span>
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-xs font-semibold text-[var(--nx-muted)]">{title}</h3>
          <p className="mt-0.5 truncate text-xl font-bold leading-tight tracking-tight text-[var(--nx-ink)]">{value}</p>
          {description && (
            <p className="mt-0.5 truncate text-xs text-[var(--nx-muted)]">{description}</p>
          )}
        </div>
      </div>

      {trend && (
        <div className={`mt-3 flex items-center gap-1 text-xs font-semibold ${trendColor[trend.direction]}`}>
          {trendIcon[trend.direction]}
          <span>{trend.value}</span>
          <span className="font-normal text-[var(--nx-muted)]">vs {trend.period}</span>
        </div>
      )}

      {progress !== undefined && target !== undefined && (
        <div className="mt-4">
          <div className="mb-1.5 flex justify-between text-xs text-[var(--nx-muted)]">
            <span>Progress</span>
            <span className="font-semibold text-[var(--nx-ink)]">{progressPercent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--nx-subtle)]">
            <div
              className={`h-full rounded-full ${barColor}`}
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>
      )}

      {chartData && chartData.values.length > 0 && (
        <div className="mt-4 flex h-16 items-end gap-1.5">
          {chartData.values.map((value, index) => (
            <div
              key={index}
              className={`flex-1 rounded-t ${barColor} opacity-80`}
              style={{ height: `${Math.max(8, (value / Math.max(...chartData.values)) * 100)}%` }}
              title={`${chartData.labels[index]}: ${value}`}
            ></div>
          ))}
        </div>
      )}

      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className={`mt-4 w-full px-3 py-2 text-xs font-semibold transition-colors ${
            action.variant === 'primary'
              ? 'bg-[var(--nx-accent)] text-white hover:bg-[var(--nx-accent-strong)]'
              : action.variant === 'secondary'
              ? 'bg-[var(--nx-subtle)] text-[var(--nx-ink)] hover:bg-[#e9e9f4]'
              : 'border border-[var(--nx-border)] bg-white text-[var(--nx-ink)] hover:bg-[var(--nx-subtle)]'
          }`}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
