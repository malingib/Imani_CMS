import React from 'react';
import { ChevronRight } from 'lucide-react';

interface ClientPageHeaderProps {
  title: string;
  subtitle?: string;
  section?: string;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Consistent page chrome for signed-in client workspace pages:
 * breadcrumb, title, supporting copy and right-aligned actions.
 */
export const ClientPageHeader: React.FC<ClientPageHeaderProps> = ({
  title,
  subtitle,
  section = 'Home',
  actions,
  className = '',
}) => (
  <div className={`flex flex-col gap-4 md:flex-row md:items-end md:justify-between ${className}`}>
    <div className="min-w-0">
      <nav
        aria-label="Breadcrumb"
        className="mb-2 flex items-center gap-1.5 text-xs text-[var(--nx-muted)]"
      >
        <span>{section}</span>
        <ChevronRight size={13} aria-hidden="true" />
        <span className="font-semibold text-[var(--nx-ink)]">{title}</span>
      </nav>
      <h2 className="text-[28px] font-bold leading-tight tracking-[-0.03em] text-[var(--nx-ink)]">
        {title}
      </h2>
      {subtitle && <p className="mt-1 text-sm text-[var(--nx-muted)]">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
  </div>
);

export default ClientPageHeader;
