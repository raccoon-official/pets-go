import { Bell, LogOut, PawPrint } from 'lucide-react';
import type { User } from '../types';

export type ActiveView = 'marketplace' | 'orders' | 'owner';

interface NavbarProps {
  user: User | null;
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onLogout: () => void;
}

export function Navbar({
  user,
  activeView,
  onNavigate,
  unreadCount,
  onOpenNotifications,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#EAE3DC] bg-[#FAF9F7]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('marketplace')}
          className="flex items-center gap-2 text-xl font-bold tracking-tight text-[#2C2528] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D7E] rounded-lg px-1 py-0.5"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FDEAF0] text-[#C24668]">
            <PawPrint className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display">Petsgo</span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors border-b-2 ${
              activeView === 'marketplace'
                ? 'border-[#D95D7E] text-[#2C2528] font-semibold'
                : 'border-transparent text-[#6E6367] hover:text-[#2C2528]'
            }`}
          >
            Marketplace
          </button>

          {user && (
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors border-b-2 ${
                activeView === 'orders'
                  ? 'border-[#D95D7E] text-[#2C2528] font-semibold'
                  : 'border-transparent text-[#6E6367] hover:text-[#2C2528]'
              }`}
            >
              My Orders
            </button>
          )}

          {user?.role === 'owner' && (
            <button
              type="button"
              onClick={() => onNavigate('owner')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors border-b-2 ${
                activeView === 'owner'
                  ? 'border-[#D95D7E] text-[#2C2528] font-semibold'
                  : 'border-transparent text-[#6E6367] hover:text-[#2C2528]'
              }`}
            >
              Owner Dashboard
            </button>
          )}
        </nav>

        {/* Zone 3: Primary User Actions */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#EAE3DC] bg-white text-[#2C2528] hover:bg-[#F7F3EF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D7E]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D95D7E] px-1 text-[11px] font-semibold text-white tabular-nums">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              <div className="hidden sm:flex items-center gap-2 text-sm text-[#6E6367] max-w-[160px]">
                <span className="truncate font-medium text-[#2C2528]">
                  {user.username}
                </span>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="flex items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#2C2528] hover:bg-[#F7F3EF] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D7E]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-xl bg-[#D95D7E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#C24668] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D7E] focus-visible:ring-offset-2"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
