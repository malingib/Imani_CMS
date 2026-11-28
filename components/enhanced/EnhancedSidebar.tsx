import React, { useState } from 'react';
import {
  Home,
  Users,
  Calendar,
  DollarSign,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Building,
  Star,
  Bell,
  Plus,
  LogOut,
  CreditCard,
  UsersRound,
} from 'lucide-react';

export interface EnhancedSidebarProps {
  activeItem: string;
  onNavigate: (item: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  userRole?: 'admin' | 'member' | 'platform_owner';
  onLogout?: () => void;
}

interface NavItem {
  id: string;
  title: string;
  icon: React.ReactNode;
  badge?: string;
  children?: NavItem[];
  permission?: string[];
}

const ChevronDown = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
  </svg>
);

export function EnhancedSidebar({
  activeItem,
  onNavigate,
  isCollapsed,
  onToggleCollapse,
  userRole = 'member',
  onLogout,
}: EnhancedSidebarProps) {
  const [expandedItems, setExpandedItems] = useState<string[]>([]);

  const navigationItems: NavItem[] = [
    { id: 'dashboard', title: 'Dashboard', icon: <Home className="h-5 w-5" />, permission: ['admin', 'member', 'platform_owner'] },
    { id: 'analytics', title: 'Analytics', icon: <BarChart3 className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
    { id: 'members', title: 'Members', icon: <Users className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
    { id: 'events', title: 'Events', icon: <Calendar className="h-5 w-5" />, permission: ['admin', 'member', 'platform_owner'] },
    { id: 'finance', title: 'Finance', icon: <DollarSign className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
    { id: 'teams', title: 'Teams', icon: <UsersRound className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
    { id: 'subscriptions', title: 'Subscriptions', icon: <CreditCard className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
    { id: 'registration-requests', title: 'Registration Requests', icon: <Users className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
    { id: 'churches', title: 'Churches', icon: <Building className="h-5 w-5" />, permission: ['platform_owner'] },
    { id: 'reviews', title: 'Reviews', icon: <Star className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
    { id: 'notifications', title: 'Notifications', icon: <Bell className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
    { id: 'settings', title: 'Settings', icon: <Settings className="h-5 w-5" />, permission: ['admin', 'platform_owner'] },
  ];

  const filteredItems = navigationItems.filter(
    (item) => !item.permission || item.permission.includes(userRole),
  );

  const toggleExpanded = (itemId: string) => {
    setExpandedItems((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const renderNavItem = (item: NavItem, level = 0) => {
    const isActive = activeItem === item.id;
    const isExpanded = expandedItems.includes(item.id);
    const hasChildren = Boolean(item.children && item.children.length > 0);

    return (
      <div key={item.id}>
        <button
          onClick={() => {
            if (hasChildren) toggleExpanded(item.id);
            else onNavigate(item.id);
          }}
          title={item.title}
          className={`nav-item ${isActive ? 'active' : ''} ${level > 0 ? 'ml-4' : ''}`}
        >
          <span className="nav-icon">{item.icon}</span>
          {!isCollapsed && <span className="nav-text flex-1 text-left">{item.title}</span>}
          {!isCollapsed && item.badge && (
            <span className="ml-auto px-2 py-1 text-xs bg-teal-100 text-teal-800 rounded-full">
              {item.badge}
            </span>
          )}
          {!isCollapsed && hasChildren && (
            <span className="ml-1">
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </span>
          )}
        </button>
        {hasChildren && isExpanded && !isCollapsed && (
          <div className="mt-1">{item.children!.map((child) => renderNavItem(child, level + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          {!isCollapsed && (
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center">
                <Building className="h-5 w-5 text-white" />
              </div>
              <span className="font-bold text-gray-900 dark:text-white">Imani CMS</span>
            </div>
          )}
          <button
            onClick={onToggleCollapse}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            {isCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <nav className="mt-6 px-2">{filteredItems.map((item) => renderNavItem(item))}</nav>

      {!isCollapsed && (
        <div className="absolute bottom-0 left-0 right-0 space-y-2 border-t border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
          <button
            type="button"
            title="Manage clients"
            onClick={() => onNavigate('churches')}
            className="w-full px-4 py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors flex items-center justify-center space-x-2"
          >
            <Plus className="h-5 w-5" />
            <span>Manage clients</span>
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

export default EnhancedSidebar;
