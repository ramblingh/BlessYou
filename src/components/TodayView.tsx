import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  LogIn,
  Minus,
  Pencil,
  Plus,
} from 'lucide-react';
import shabbatArt from '../assets/images/shabbat_minimal_art_1797791555980.jpg';
import { NoseIcon } from './NoseIcon';
import { useSneeze } from './SneezeProvider';
import { QuickLogModal } from './QuickLogModal';
import {
  addDays,
  formatDisplayDate,
  formatLongDate,
  isSaturdayDateKey,
} from '../lib/stats';
import type { AppView } from '../types';

interface TodayViewProps {
  onNavigate: (view: AppView) => void;
}

export function TodayView({ onNavigate }: TodayViewProps) {
  const {
    user,
    authReady,
    dataLoading,
    signingIn,
    signInWithGoogle,
    sneezes,
    shabbatDays,
    holidayDates,
    todayKey,
    isTodaySaturday,
    isTodayHolidayOverride,
    isTodayShabbatMode,
    todayCount,
    yearTotal,
    yearDailyAvg,
    currentDayOfYear,
    logSneeze,
    setShabbatCount,
    toggleHolidayDate,
  } = useSneeze();

  const [tapPop, setTapPop] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editDateKey, setEditDateKey] = useState<string>(todayKey);
  const [shabbatImgFailed, setShabbatImgFailed] = useState(false);

  const [shabbatDateKey, setShabbatDateKey] = useState<string>(todayKey);
  useEffect(() => {
    setShabbatDateKey(todayKey);
  }, [todayKey]);

  const selectedShabbatEntry = shabbatDays.find((d) => d.dateKey === shabbatDateKey);
  const selectedShabbatCount = selectedShabbatEntry ? selectedShabbatEntry.count : 0;
  const isSelectedDateSaturday = isSaturdayDateKey(shabbatDateKey);
  const isSelectedDateHoliday = holidayDates.includes(shabbatDateKey);

  // Build daily summary rows beneath the big button (one crisp row per day)
  const dailyLogRows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const s of sneezes) {
      totals.set(s.dateKey, (totals.get(s.dateKey) || 0) + 1);
    }
    for (const d of shabbatDays) {
      if (d.count > 0 || d.dateKey === todayKey) {
        totals.set(d.dateKey, (totals.get(d.dateKey) || 0) + d.count);
      }
    }

    const yesterdayKey = addDays(todayKey, -1);
    const holidaySet = new Set(holidayDates);

    return Array.from(totals.entries())
      .filter(([, count]) => count > 0)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 14)
      .map(([dateKey, count]) => ({
        dateKey,
        count,
        isToday: dateKey === todayKey,
        isYesterday: dateKey === yesterdayKey,
        isShabbat: isSaturdayDateKey(dateKey),
        isHoliday: holidaySet.has(dateKey),
      }));
  }, [sneezes, shabbatDays, todayKey, holidayDates]);

  const handleInstantSneeze = () => {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    // Zero-latency optimistic log + tactile bounce
    setTapPop(true);
    window.setTimeout(() => setTapPop(false), 150);
    logSneeze(todayKey);
  };

  const openEditDay = (dateKey: string) => {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    setEditDateKey(dateKey);
    setEditOpen(true);
  };

  const handleShabbatAdjust = (delta: number) => {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    const next = Math.min(500, Math.max(0, selectedShabbatCount + delta));
    setShabbatCount(next, shabbatDateKey);
  };

  const handleShabbatDirect = (raw: string) => {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    const parsed = raw === '' ? 0 : parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.min(500, Math.max(0, parsed));
    setShabbatCount(clamped, shabbatDateKey);
  };

  // --- SHABBAT & CHAG MINIMALIST MODE ---
  if (isTodayShabbatMode) {
    const canGoNextDay = shabbatDateKey < todayKey;
    return (
      <div className="min-h-[calc(100vh-3.5rem)] md:min-h-[calc(100vh-4rem)] shabbat-surface pb-24 md:pb-16">
        <div className="max-w-2xl mx-auto px-5 md:px-6 pt-8 md:pt-12 space-y-8">
          <div className="text-center space-y-2">
            <p className="font-mono text-xs text-[#52524E] tracking-wide">
              {isSelectedDateSaturday
                ? 'Shabbat Mode'
                : isSelectedDateHoliday
                ? 'Chag / Holiday Mode'
                : 'Quiet Count Mode'}
              <span className="mx-2">·</span>
              {formatLongDate(shabbatDateKey)}
            </p>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#111111]">
              {isTodaySaturday ? 'Shabbat Shalom' : 'Chag Sameach'}
            </h1>
            <p className="text-sm text-[#52524E] max-w-md mx-auto leading-relaxed">
              Select the day and record how many times you sneezed.
            </p>
          </div>

          <div className="max-w-md mx-auto overflow-hidden border border-[#D4CFC4] bg-[#F6F3EC]">
            {!shabbatImgFailed ? (
              <img
                src={shabbatArt}
                alt="Minimalist candle line illustration"
                referrerPolicy="no-referrer"
                onError={() => setShabbatImgFailed(true)}
                className="w-full h-36 md:h-44 object-cover opacity-90"
              />
            ) : (
              <div className="w-full h-32 flex items-center justify-center text-[#52524E] font-mono text-xs">
                Quiet Day Counter
              </div>
            )}
          </div>

          <div className="border border-[#D4CFC4] bg-white px-5 md:px-8 py-8 md:py-10 text-center space-y-7">
            <div className="flex flex-col items-center gap-2 pb-5 border-b border-[#E6E2D8]">
              <span className="text-xs font-medium text-[#52524E]">
                Which day did it occur on?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShabbatDateKey((d) => addDays(d, -1))}
                  aria-label="Previous day"
                  className="min-h-[40px] min-w-[40px] border border-[#D4CFC4] bg-[#F4F1EA] flex items-center justify-center text-[#111111] hover:border-[#111111] cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  max={todayKey}
                  aria-label="Select Shabbat or Chag date"
                  value={shabbatDateKey}
                  onChange={(e) => {
                    if (e.target.value) {
                      setShabbatDateKey(
                        e.target.value <= todayKey ? e.target.value : todayKey
                      );
                    }
                  }}
                  className="h-10 px-3 border border-[#D4CFC4] bg-white font-mono text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!canGoNextDay}
                  onClick={() =>
                    setShabbatDateKey((d) => (d < todayKey ? addDays(d, 1) : todayKey))
                  }
                  aria-label="Next day"
                  className="min-h-[40px] min-w-[40px] border border-[#D4CFC4] bg-[#F4F1EA] flex items-center justify-center text-[#111111] hover:border-[#111111] disabled:opacity-35 cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {shabbatDateKey !== todayKey && (
                <button
                  type="button"
                  onClick={() => setShabbatDateKey(todayKey)}
                  className="text-xs font-medium text-[#52524E] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
                >
                  Back to today
                </button>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-[#52524E]">
                {shabbatDateKey === todayKey
                  ? 'Sneezes today'
                  : `Sneezes on ${formatDisplayDate(shabbatDateKey)}`}
              </p>
              <div className="font-mono text-7xl md:text-8xl font-semibold tabular-nums text-[#111111] leading-none">
                {user && dataLoading ? '—' : selectedShabbatCount}
              </div>
            </div>

            {!user && authReady ? (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="inline-flex items-center gap-2 border border-[#111111] bg-[#111111] text-white px-6 py-3 text-sm font-medium cursor-pointer hover:bg-[#333333] transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {signingIn ? 'Signing in…' : 'Sign in to save count'}
              </button>
            ) : (
              <div className="space-y-5 max-w-xs mx-auto">
                <div className="flex items-center justify-center gap-4">
                  <button
                    type="button"
                    disabled={selectedShabbatCount === 0}
                    onClick={() => handleShabbatAdjust(-1)}
                    aria-label="Decrease selected day count"
                    className="min-h-[56px] min-w-[56px] border border-[#111111] bg-[#F4F1EA] flex items-center justify-center text-[#111111] hover:bg-[#E7E2D7] disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    <Minus className="w-6 h-6" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={500}
                    aria-label="Selected day sneeze count"
                    value={selectedShabbatCount}
                    onChange={(e) => handleShabbatDirect(e.target.value)}
                    className="w-24 h-14 text-center font-mono text-2xl font-medium tabular-nums border border-[#D4CFC4] focus:border-[#111111] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleShabbatAdjust(1)}
                    aria-label="Increase selected day count"
                    className="min-h-[56px] min-w-[56px] border border-[#111111] bg-[#111111] text-white flex items-center justify-center hover:bg-[#2C2C2C] cursor-pointer transition-colors"
                  >
                    <Plus className="w-6 h-6" />
                  </button>
                </div>

                <div className="flex items-center justify-center gap-3 text-xs font-mono">
                  {[3, 5, 10].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => handleShabbatAdjust(inc)}
                      className="min-h-[40px] px-4 border border-[#D4CFC4] text-[#52524E] hover:border-[#111111] hover:text-[#111111] cursor-pointer transition-colors"
                    >
                      +{inc}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-6 border-t border-[#E6E2D8] flex items-center justify-center gap-6 text-xs font-mono tabular-nums text-[#52524E]">
              <span>Year {yearTotal}</span>
              <span aria-hidden="true">·</span>
              <span>Avg {yearDailyAvg.toFixed(2)}/day</span>
            </div>
          </div>

          <div className="text-center space-y-3">
            {isTodaySaturday ? (
              <p className="text-xs text-[#52524E]">
                Shabbat mode activates automatically every Saturday and is counted accurately in Sneeze Wrapped.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void toggleHolidayDate(todayKey)}
                className="text-xs font-medium text-[#52524E] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
              >
                Turn off manual holiday mode for today
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- STANDARD POP-POSTER MAIN VIEW ---
  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 pt-8 md:pt-12 pb-24 md:pb-16 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs font-medium text-[#52524E]">
          {formatLongDate(todayKey)}
          <span className="mx-2">·</span>
          Day {currentDayOfYear} of {todayKey.slice(0, 4)}
        </p>

        {user && (
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => openEditDay(addDays(todayKey, -1))}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52524E] hover:text-[#111111] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5" />
              Backdate sneeze
            </button>
            <button
              type="button"
              onClick={() => void toggleHolidayDate(todayKey)}
              className="text-xs font-semibold text-[#52524E] hover:text-[#111111] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {isTodayHolidayOverride ? 'Exit holiday mode' : 'Switch to Shabbat / Chag mode'}
            </button>
          </div>
        )}
      </div>

      {/* Tally Trio above the big button */}
      <section aria-label="Sneeze tallies" className="grid grid-cols-3 gap-3 md:gap-5">
        <div className="poster-card p-4 md:p-6">
          <p className="text-xs md:text-sm font-bold text-[#52524E]">Today</p>
          <p
            className={`font-mono text-3xl sm:text-5xl md:text-6xl font-bold tabular-nums tracking-tight mt-2 text-[#111111] leading-none transition-transform duration-150 ${
              tapPop ? 'scale-110' : 'scale-100'
            }`}
          >
            {user && dataLoading ? '—' : todayCount}
          </p>
        </div>

        <div className="poster-card p-4 md:p-6 bg-[#FACC15]">
          <p className="text-xs md:text-sm font-bold text-[#111111]">This year</p>
          <p className="font-mono text-3xl sm:text-5xl md:text-6xl font-bold tabular-nums tracking-tight mt-2 text-[#111111] leading-none">
            {user && dataLoading ? '—' : yearTotal}
          </p>
        </div>

        <div className="poster-card p-4 md:p-6">
          <p className="text-xs md:text-sm font-bold text-[#52524E]">Daily avg</p>
          <p className="font-mono text-3xl sm:text-5xl md:text-6xl font-bold tabular-nums tracking-tight mt-2 text-[#1D4ED8] leading-none">
            {user && dataLoading ? '—' : yearDailyAvg.toFixed(2)}
          </p>
        </div>
      </section>

      {/* Instant One-Tap Dominant Focal Anchor */}
      <section className="flex flex-col items-center gap-6">
        <button
          type="button"
          onClick={handleInstantSneeze}
          className="poster-btn-hero w-full bg-[#E6392E] hover:bg-[#D53127] text-white px-6 py-12 md:py-16 flex flex-col items-center justify-center gap-3 cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          <span className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-none text-center">
            I just sneezed
          </span>
          <span className="text-sm md:text-base font-medium text-white/90">
            {user
              ? 'One tap adds +1 instantly'
              : 'Sign in with Google to save across phone and desktop'}
          </span>
        </button>

        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('wrapped')}
            className="poster-btn bg-[#1D4ED8] text-white px-6 py-4 flex items-center justify-between gap-4 cursor-pointer"
          >
            <div className="flex items-center gap-3 text-left">
              <NoseIcon className="w-6 h-6 shrink-0 text-[#FACC15]" strokeWidth={2.2} />
              <div>
                <p className="font-display text-base font-bold leading-tight">Sneeze Wrapped</p>
                <p className="text-xs text-white/85">Story recap for any date range</p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('trends')}
            className="poster-btn bg-white text-[#111111] px-6 py-4 flex items-center justify-between gap-4 cursor-pointer"
          >
            <div className="text-left">
              <p className="font-display text-base font-bold leading-tight">Daily &amp; weekly trends</p>
              <p className="text-xs text-[#52524E]">Charts, streaks, and full history</p>
            </div>
            <ArrowRight className="w-5 h-5 shrink-0" />
          </button>
        </div>
      </section>

      {/* Daily Log beneath the button (tap day or Edit to adjust count) */}
      <section className="pt-2 space-y-4">
        <div className="flex items-baseline justify-between border-b-2 border-[#111111] pb-2">
          <h2 className="text-lg font-extrabold tracking-tight">Daily log</h2>
          <span className="font-mono text-xs text-[#52524E] tabular-nums">
            Tap any day to edit
          </span>
        </div>

        {!user && authReady ? (
          <div className="py-8 text-center space-y-3 border-b border-[#D4CFC4]">
            <p className="text-sm text-[#52524E]">
              Sign in with Google so every sneeze syncs securely between your phone and PC.
            </p>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="poster-btn inline-flex items-center gap-2 bg-[#111111] text-white px-5 py-2.5 text-sm font-bold cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign in with Google
            </button>
          </div>
        ) : dataLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-14 bg-[#EFECE3] animate-pulse" />
            ))}
          </div>
        ) : dailyLogRows.length === 0 ? (
          <div className="py-10 text-center space-y-1 border-b border-[#D4CFC4]">
            <p className="text-base font-semibold text-[#111111]">Clear sinuses so far.</p>
            <p className="text-sm text-[#52524E]">
              Press the button above whenever a sneeze strikes.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#D4CFC4] border-b border-[#D4CFC4]">
            {dailyLogRows.map((row) => (
              <li key={row.dateKey}>
                <button
                  type="button"
                  onClick={() => openEditDay(row.dateKey)}
                  className="w-full py-3.5 px-1 flex items-center justify-between gap-4 hover:bg-[#EFECE3]/60 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className={`w-11 h-11 shrink-0 border-2 border-[#111111] font-mono text-lg font-bold flex items-center justify-center tabular-nums ${
                        row.isShabbat || row.isHoliday
                          ? 'bg-[#FACC15] text-[#111111]'
                          : 'bg-[#111111] text-white'
                      }`}
                    >
                      {row.count}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#111111] truncate">
                        {row.isToday
                          ? 'Today'
                          : row.isYesterday
                          ? 'Yesterday'
                          : formatDisplayDate(row.dateKey)}
                        <span className="font-mono font-normal text-xs text-[#52524E] ml-2">
                          {row.isToday || row.isYesterday ? formatDisplayDate(row.dateKey) : row.dateKey}
                        </span>
                      </p>
                      <p className="text-xs text-[#52524E] font-mono tabular-nums">
                        {row.count} {row.count === 1 ? 'sneeze' : 'sneezes'}
                        {row.isShabbat
                          ? ' · Shabbat'
                          : row.isHoliday
                          ? ' · Chag / Holiday'
                          : ''}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111] border-2 border-[#111111] bg-white px-3 py-1.5 shrink-0">
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <QuickLogModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initialDateKey={editDateKey}
      />
    </div>
  );
}
