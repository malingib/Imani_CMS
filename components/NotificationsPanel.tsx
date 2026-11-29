
import React from 'react';
import { 
  Bell, 
  X, 
  Smartphone, 
  UserPlus, 
  Calendar, 
  Info, 
  CheckCircle2, 
  Trash2, 
  Clock 
} from 'lucide-react';
import { AppNotification } from '../types';

interface NotificationsPanelProps {
  notifications: AppNotification[];
  onClose: () => void;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDelete: (id: string) => void;
}

const NotificationsPanel: React.FC<NotificationsPanelProps> = ({ 
  notifications, 
  onClose, 
  onMarkAsRead, 
  onMarkAllAsRead,
  onDelete 
}) => {
  const getIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'MPESA': return <Smartphone className="text-emerald-500" size={18} />;
      case 'MEMBER': return <UserPlus className="text-[#173b3a]" size={18} />;
      case 'EVENT': return <Calendar className="text-amber-500" size={18} />;
      default: return <Info className="text-blue-500" size={18} />;
    }
  };

  return (
    <div className="absolute right-0 top-12 w-80 lg:w-[400px] bg-white rounded-xl shadow-sm border border-slate-100 z-[100] animate-in slide-in-from-top-2 duration-200 overflow-hidden">
      <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-[#e8f0ee]">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#e8f0ee] text-[#173b3a] rounded-xl">
            <Bell size={18} />
          </div>
          <h3 className="font-black text-slate-800 tracking-tight">Notifications</h3>
        </div>
        <div className="flex items-center gap-2">
          {notifications.some(n => !n.read) && (
            <button
              type="button"
              onClick={onMarkAllAsRead}
              className="text-[10px] font-black uppercase tracking-widest text-[#173b3a] hover:text-[#102d2d] transition-colors"
            >
              Mark all as read
            </button>
          )}
          <button type="button" aria-label="Close notifications" onClick={onClose} className="p-2 hover:bg-white rounded-lg transition-colors text-slate-400">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="max-h-[450px] overflow-y-auto divide-y divide-slate-50 no-scrollbar">
        {notifications.length === 0 ? (
          <div className="py-20 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto">
              <Bell className="text-slate-200" size={32} />
            </div>
            <p className="text-slate-400 font-bold">All caught up!</p>
          </div>
        ) : (
          notifications.map((notification) => (
            <div
              key={notification.id}
              className={`p-4 flex items-start gap-3 transition-colors relative group ${!notification.read ? 'bg-[#f5f8f7]' : ''}`}
            >
              <button
                type="button"
                onClick={() => onMarkAsRead(notification.id)}
                aria-label={`Mark notification as read: ${notification.title}`}
                className="flex min-w-0 flex-1 items-start gap-3 rounded-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173b3a]"
              >
                <span className="mt-1 rounded-lg border border-slate-100 bg-white p-2.5">
                  {getIcon(notification.type)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mb-1 flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold leading-tight text-slate-800">{notification.title}</span>
                    {!notification.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#173b3a]" aria-label="Unread" />}
                  </span>
                  <span className="block text-xs font-medium leading-relaxed text-slate-500">{notification.message}</span>
                  <span className="mt-2 flex items-center gap-1 text-[10px] font-medium text-slate-400">
                    <Clock size={10} /> {notification.time}
                  </span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Delete notification: ${notification.title}`}
                onClick={() => onDelete(notification.id)}
                className="shrink-0 rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))        )}
      </div>


    </div>
  );
};

export default NotificationsPanel;
