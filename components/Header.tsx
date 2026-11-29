import React, { useEffect, useRef, useState } from 'react';
import { Bell, Menu, LogOut, ChevronDown } from 'lucide-react';

export interface HeaderUser {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  avatar?: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
}
interface HeaderProps {
  user?: HeaderUser;
  unreadCount?: number;
  churchName?: string;
  onNotificationClick?: () => void;
  onLogout?: () => void;
  onMenuClick?: () => void;
  notificationsOpen?: boolean;
}
export function Header({ user, unreadCount = 0, churchName, onNotificationClick, onLogout, onMenuClick, notificationsOpen = false }: HeaderProps) {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!showUserMenu) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) setShowUserMenu(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowUserMenu(false);
        userMenuButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showUserMenu]);
  const displayName = user?.name || user?.user_metadata?.full_name || user?.email || 'User';
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0,2).map(part => part[0]?.toUpperCase()).join('') || 'U';
  return (
    <header className="imani-client-header fixed left-0 right-0 top-0 z-50 flex h-16 items-center justify-between border-b border-[#dfe9e5] bg-white px-3 sm:px-5 lg:left-64">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onMenuClick} aria-label="Open navigation" className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"><Menu size={20}/></button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#173b3a]">{churchName || 'Church workspace'}</p>
          <p className="hidden text-xs text-slate-500 sm:block">Church management</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <button type="button" onClick={onNotificationClick} aria-haspopup="true" aria-expanded={notificationsOpen} aria-controls="notifications-panel" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} className="relative rounded-md p-2.5 text-slate-600 hover:bg-slate-100">
          <Bell size={19}/>
          {unreadCount > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b58a45] px-1 text-[10px] font-semibold text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </button>
        <div ref={userMenuRef} className="relative">
          <button ref={userMenuButtonRef} type="button" onClick={() => setShowUserMenu(value => !value)} aria-haspopup="true" aria-expanded={showUserMenu} aria-controls="user-menu-panel" className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-slate-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e8f0ee] text-xs font-semibold text-[#173b3a]">{initials}</span>
            <span className="hidden max-w-36 text-left sm:block"><span className="block truncate text-xs font-semibold text-slate-800">{displayName}</span><span className="block truncate text-[11px] text-slate-500">{user?.role || 'Team member'}</span></span>
            <ChevronDown size={14} className="hidden text-slate-400 sm:block"/>
          </button>
          {showUserMenu && <div id="user-menu-panel" className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-[#dfe9e5] bg-white p-2 shadow-lg">
            <div className="border-b border-slate-100 px-3 py-2"><p className="truncate text-sm font-semibold text-slate-900">{displayName}</p><p className="truncate text-xs text-slate-500">{user?.email || user?.role || 'Signed in'}</p></div>
            <button type="button" onClick={() => { setShowUserMenu(false); onLogout?.(); }} className="mt-1 flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"><LogOut size={16}/>Sign out</button>
          </div>}
        </div>
      </div>
    </header>
  );
}
export default Header;
