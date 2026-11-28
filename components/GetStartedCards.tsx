import React, { useEffect, useState } from 'react';
import { UserPlus, CalendarDays, Mail, Building2, X, Check } from 'lucide-react';

const STORAGE_KEY = 'imani.get-started.dismissed.v1';

type CardId = 'profile' | 'members' | 'events' | 'invite';

interface GetStartedCard {
  id: CardId;
  title: string;
  description: string;
  icon: React.ReactNode;
  actionLabel: string;
  path: string;
  tone: string;
}

const CARDS: GetStartedCard[] = [
  {
    id: 'profile',
    title: 'Complete your profile',
    description: 'Add your church details so your workspace looks and feels like yours.',
    icon: <Building2 size={18} />,
    actionLabel: 'Open settings',
    path: '/settings',
    tone: 'bg-teal-50 text-teal-700',
  },
  {
    id: 'members',
    title: 'Add your first member',
    description: 'Build your congregation directory and keep records in one place.',
    icon: <UserPlus size={18} />,
    actionLabel: 'Add member',
    path: '/members',
    tone: 'bg-blue-50 text-blue-700',
  },
  {
    id: 'events',
    title: 'Create an event',
    description: 'Schedule services and meetings, then track attendance with ease.',
    icon: <CalendarDays size={18} />,
    actionLabel: 'Create event',
    path: '/events',
    tone: 'bg-amber-50 text-amber-700',
  },
  {
    id: 'invite',
    title: 'Invite your team',
    description: 'Give your pastors and staff access with the right permissions.',
    icon: <Mail size={18} />,
    actionLabel: 'Manage access',
    path: '/settings',
    tone: 'bg-violet-50 text-violet-700',
  },
];

function readDismissed(): CardId[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is CardId => CARDS.some((c) => c.id === id)) : [];
  } catch {
    return [];
  }
}

interface GetStartedCardsProps {
  onNavigate?: (path: string) => void;
}

export function GetStartedCards({ onNavigate }: GetStartedCardsProps) {
  const [dismissed, setDismissed] = useState<CardId[]>(() => readDismissed());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dismissed));
    } catch {
      // Storage may be unavailable (private mode); dismissal still works for the session.
    }
  }, [dismissed]);

  const visible = CARDS.filter((card) => !dismissed.includes(card.id));
  if (visible.length === 0) return null;

  const dismiss = (id: CardId) => setDismissed((prev) => [...prev, id]);

  return (
    <section aria-labelledby="get-started-heading" className="mb-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 id="get-started-heading" className="text-lg font-bold text-slate-900">
            Get started
          </h2>
          <p className="text-sm text-slate-500">A few quick steps to set up your workspace.</p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(CARDS.map((card) => card.id))}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700"
        >
          <Check size={13} /> Hide all
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {visible.map((card) => (
          <div
            key={card.id}
            className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
          >
            <button
              type="button"
              aria-label={`Dismiss ${card.title}`}
              onClick={() => dismiss(card.id)}
              className="absolute right-3 top-3 rounded-lg p-1 text-slate-300 transition-colors hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={15} />
            </button>
            <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${card.tone}`}>
              {card.icon}
            </div>
            <h3 className="pr-6 text-sm font-bold text-slate-900">{card.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{card.description}</p>
            <button
              type="button"
              onClick={() => onNavigate?.(card.path)}
              className="mt-4 text-xs font-bold text-teal-700 hover:text-teal-900 hover:underline"
            >
              {card.actionLabel} →
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export default GetStartedCards;
