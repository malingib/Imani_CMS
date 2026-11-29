import React from 'react';
import {
  Home, Users, CalendarDays, Receipt, MessageSquare, Layers,
  BarChart3, PieChart, Settings, ShieldCheck, CreditCard, FileText, X, LogOut, Users2,
} from 'lucide-react';
import { UserRole } from '../../types';
import { ImaniLogoIcon } from '../ImaniLogoIcon';

export interface EnhancedSidebarProps {
  activeItem: string;
  onNavigate: (item: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  userRole?: UserRole;
  onLogout?: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

type Item = { id: string; title: string; icon: React.ElementType; roles: UserRole[] };
const all = [UserRole.ADMIN, UserRole.PASTOR, UserRole.TREASURER, UserRole.SECRETARY, UserRole.STAFF, UserRole.SUPER_ADMIN];
const items: Item[] = [
  { id: 'dashboard', title: 'Dashboard', icon: Home, roles: all },
  { id: 'members', title: 'Congregation', icon: Users, roles: [UserRole.ADMIN, UserRole.PASTOR, UserRole.SECRETARY, UserRole.SUPER_ADMIN] },
  { id: 'finance', title: 'Finance Hub', icon: Receipt, roles: [UserRole.ADMIN, UserRole.TREASURER, UserRole.SUPER_ADMIN] },
  { id: 'events', title: 'Calendar', icon: CalendarDays, roles: [UserRole.ADMIN, UserRole.PASTOR, UserRole.SECRETARY, UserRole.STAFF, UserRole.SUPER_ADMIN] },
  { id: 'communication', title: 'Outreach', icon: MessageSquare, roles: [UserRole.ADMIN, UserRole.PASTOR, UserRole.SECRETARY, UserRole.SUPER_ADMIN] },
  { id: 'groups', title: 'Departments', icon: Layers, roles: [UserRole.ADMIN, UserRole.PASTOR, UserRole.STAFF, UserRole.SUPER_ADMIN] },
  { id: 'teams', title: 'Teams', icon: Users2, roles: [UserRole.ADMIN, UserRole.PASTOR, UserRole.SUPER_ADMIN] },
  { id: 'subscriptions', title: 'Subscriptions', icon: CreditCard, roles: [UserRole.ADMIN, UserRole.SUPER_ADMIN] },
  { id: 'reports', title: 'Reports', icon: BarChart3, roles: [UserRole.ADMIN, UserRole.PASTOR, UserRole.TREASURER, UserRole.SUPER_ADMIN] },
  { id: 'analytics', title: 'Analytics', icon: PieChart, roles: [UserRole.ADMIN, UserRole.PASTOR, UserRole.SUPER_ADMIN] },
  { id: 'audit-logs', title: 'Audit trail', icon: ShieldCheck, roles: [UserRole.ADMIN, UserRole.SUPER_ADMIN] },
  { id: 'billing', title: 'Billing', icon: CreditCard, roles: [UserRole.ADMIN] },
  { id: 'registration-requests', title: 'Registration requests', icon: FileText, roles: [UserRole.ADMIN, UserRole.SUPER_ADMIN] },
  { id: 'settings', title: 'Church settings', icon: Settings, roles: [UserRole.ADMIN, UserRole.PASTOR, UserRole.TREASURER, UserRole.SECRETARY] },
];

export function EnhancedSidebar({
  activeItem, onNavigate, userRole = UserRole.MEMBER, onLogout, isOpen = false, onClose,
}: EnhancedSidebarProps) {
  const visible = items.filter((item) => item.roles.includes(userRole));
  const renderItems = (group: string, entries: Item[]) => (
    <div className="space-y-1">
      <p className="px-3 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{group}</p>
      {entries.map((item) => {
        const Icon = item.icon;
        const active = activeItem === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => { onNavigate(item.id); onClose?.(); }}
            aria-current={active ? 'page' : undefined}
            className={`group flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173b3a] ${active ? 'bg-[#e8f0ee] font-semibold text-[#173b3a]' : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950'}`}
          >
            <Icon size={17} strokeWidth={active ? 2.2 : 1.8} className={active ? 'shrink-0 text-[#173b3a]' : 'shrink-0 text-slate-400 group-hover:text-slate-700'} />
            <span className="min-w-0 flex-1">{item.title}</span>
            {active && <span className="h-1.5 w-1.5 rounded-full bg-[#173b3a]" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {isOpen && <button type="button" aria-label="Close navigation" onClick={onClose} className="fixed inset-0 z-[75] bg-slate-950/35 lg:hidden" />}
      <aside aria-label="Workspace navigation" className={`imani-client-sidebar fixed inset-y-0 left-0 z-[80] flex w-64 flex-col border-r border-[#dfe9e5] bg-[#fbfcfb] transition-transform duration-200 lg:sticky lg:top-0 lg:z-40 lg:h-screen lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#dfe9e5] px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#173b3a] p-2"><ImaniLogoIcon className="h-full w-full" /></span>
            <span><strong className="block text-sm font-semibold text-slate-900">Imani CMS</strong><span className="block text-[11px] text-slate-500">Church workspace</span></span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close navigation" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><X size={18}/></button>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-5" aria-label="Main navigation">
          {renderItems('Workspace', visible.filter(item => ['dashboard','members','finance','events','communication','groups','teams'].includes(item.id)))}
          {renderItems('Insights', visible.filter(item => ['reports','analytics'].includes(item.id)))}
          {renderItems('Administration', visible.filter(item => ['audit-logs','billing','registration-requests','subscriptions','settings'].includes(item.id)))}
        </nav>
        <div className="shrink-0 border-t border-[#dfe9e5] p-3">
          {onLogout && <button type="button" onClick={onLogout} className="flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"><LogOut size={17}/><span>Sign out</span></button>}
        </div>
      </aside>
    </>
  );
}
export default EnhancedSidebar;
