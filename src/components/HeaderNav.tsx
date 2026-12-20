import type { ComponentType } from 'react';
import { BarChart3, Flame, LogIn, Settings } from 'lucide-react';
import { NoseIcon } from './NoseIcon';
import { useSneeze } from './SneezeProvider';
import type { AppView } from '../types';

interface HeaderNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'today', label: 'Today', icon: Flame },
  { id: 'trends', label: 'Trends', icon: BarChart3 },
  { id: 'wrapped', label: 'Wrapped', icon: NoseIcon },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function HeaderNav({ activeView, onSelectView }: HeaderNavProps) {
  const { user, authReady, signingIn, signInWithGoogle, isTodayShabbatMode } = useSneeze();
  const isCalm = activeView === 'today' && isTodayShabbatMode;

  return (
    <>
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header
        className={`sticky top-0 z-30 h-14 md:h-16 transition-colors ${
          isCalm
            ? 'bg-[#F4F1EA]/95 border-b border-[#D4CFC4]'
            : 'bg-[#F6F3EC] border-b-2 border-[#111111]'
        }`}
      >
        <div className="max-w-6xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onSelectView('today')}
            className="font-display text-xl md:text-2xl font-extrabold tracking-tight text-[#111111] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
          >
            BlessYou
          </button>

          {/* Zone 2: 4 clean single-line text nav links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-semibold"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] ${
                    active
                      ? isCalm
                        ? 'text-[#111111] border-[#111111]'
                        : 'text-[#111111] border-[#E6392E]'
                      : 'text-[#52524E] border-transparent hover:text-[#111111]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary auth action */}
          <div className="flex items-center shrink-0">
            {!authReady ? (
              <div className="h-9 w-24 bg-[#EFECE3] animate-pulse" aria-hidden="true" />
            ) : user ? (
              <button
                type="button"
                onClick={() => onSelectView('settings')}
                className={`inline-flex items-center gap-2 h-9 px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  isCalm
                    ? 'border border-[#D4CFC4] bg-white text-[#111111] hover:bg-[#EFECE3]'
                    : 'poster-btn bg-white text-[#111111] hover:bg-[#FACC15]'
                }`}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 object-cover border border-[#111111]"
                  />
                ) : (
                  <span className="w-5 h-5 inline-flex items-center justify-center bg-[#111111] text-white font-mono text-[10px]">
                    {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="max-w-[110px] truncate">
                  {user.displayName?.split(' ')[0] || 'Account'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className={`inline-flex items-center gap-2 h-9 px-4 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  isCalm
                    ? 'border border-[#111111] bg-[#111111] text-white hover:bg-[#333333]'
                    : 'poster-btn bg-[#111111] text-white hover:bg-[#1D4ED8]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                {signingIn ? 'Signing in…' : 'Sign in'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe transition-colors ${
          isCalm
            ? 'bg-[#F4F1EA]/95 border-t border-[#D4CFC4]'
            : 'bg-[#FFFFFF] border-t-2 border-[#111111]'
        }`}
      >
        <div className="grid grid-cols-4 h-14">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer transition-colors ${
                  active
                    ? isCalm
                      ? 'text-[#111111] font-bold'
                      : 'text-[#E6392E] font-bold'
                    : 'text-[#52524E] font-medium'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.5 : 2} />
                <span className="text-[11px] leading-none whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
