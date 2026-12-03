import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LayoutGrid, CalendarDays, Clock, MessageCircle, MessagesSquare, Settings, CalendarPlus, Store, Bot } from 'lucide-react';
import { get } from '../../lib/api';
import type { AgentBot, BotListResponse } from '../../types';
import { Logo } from '../ui/Logo';

const BOT_SLOTS = [1, 2, 3, 4, 5];

function botName(bots: AgentBot[] | undefined, slot: number): string {
  return bots?.find((item) => item.slot === slot)?.name || `Bot ${slot}`;
}

const navItems = [
  { to: '/campaigns', icon: LayoutGrid, label: 'Campaigns' },
  { to: '/daily-appointments', icon: CalendarDays, label: 'Daily Appointment' },
  { to: '/last-30-days', icon: Clock, label: 'Last 30 Days' },
  { to: '/whatsapp', icon: MessageCircle, label: 'WhatsApp - Leads', badge: 'Live', end: true },
  { to: '/whatsapp/others', icon: MessagesSquare, label: 'WhatsApp - Others', end: true },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export function Sidebar() {
  const botsQuery = useQuery<BotListResponse>({
    queryKey: ['bots'],
    queryFn: () => get<BotListResponse>('/api/bots'),
    staleTime: 30_000,
  });
  const bots = botsQuery.data?.bots;

  return (
    <aside className="flex flex-col w-64 shrink-0 h-screen bg-[#0F172A] text-slate-400 sticky top-0 overflow-y-auto border-r border-slate-800/80 select-none shadow-xl">
      {/* Brand Header */}
      <div className="px-6 py-5 border-b border-slate-800/80">
        <Logo theme="dark" size="sm" />
      </div>

      {/* Main nav */}
      <nav className="flex-1 px-3 py-6 space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-2">Navigation</p>
        {navItems.map(({ to, icon: Icon, label, badge, end }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/whatsapp' || end}
            className={({ isActive }) =>
              `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-slate-800 text-white shadow-sm border-l-4 border-indigo-500'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="flex items-center gap-3">
                  <Icon size={18} className={isActive ? 'text-indigo-400' : 'text-slate-400'} />
                  <span>{label}</span>
                </div>
                {badge && (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    {badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}

        <div className="pt-6 mt-4 border-t border-slate-800/80">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-2">Bots</p>
          {BOT_SLOTS.map((slot) => (
            <NavLink
              key={slot}
              to={`/settings/bots/${slot}`}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                  isActive
                    ? 'bg-slate-800 text-white shadow-sm border-l-4 border-indigo-500'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Bot size={18} className={isActive ? 'text-indigo-400' : 'text-slate-400'} />
                  <span className="truncate">{botName(bots, slot)}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>

        {/* Calendar section */}
        <div className="pt-6 mt-4 border-t border-slate-800/80">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-2">Calendar & Branch</p>
          <NavLink
            to="/settings/calendars"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-slate-800 text-white shadow-sm border-l-4 border-indigo-500'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <CalendarPlus size={18} className={isActive ? 'text-indigo-400' : 'text-slate-400'} />
                <span>Store Branches</span>
              </>
            )}
          </NavLink>
        </div>

        <div className="pt-6 mt-4 border-t border-slate-800/80">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-2">Promotional Stand</p>
          <NavLink
            to="/promotional-stand"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-slate-800 text-white shadow-sm border-l-4 border-indigo-500'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Store size={18} className={isActive ? 'text-indigo-400' : 'text-slate-400'} />
                <span>Stand leads</span>
              </>
            )}
          </NavLink>
        </div>
      </nav>

    </aside>
  );
}
