import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LogIn, Search, Trash2 } from 'lucide-react';
import { useSneeze } from './SneezeProvider';
import {
  addDays,
  buildDailySeries,
  buildWeekdaySeries,
  buildWeeklySeries,
  computeAggregatedStats,
  formatDisplayDate,
  formatTimeShort,
} from '../lib/stats';
import type { AppView } from '../types';

type TrendMode = 'daily' | 'weekly';
type DailyWindow = 7 | 14 | 30;
type WeeklyWindow = 8 | 12;
type HistoryFilter = 'all' | 'regular' | 'shabbat';

interface TrendsViewProps {
  onNavigate: (view: AppView) => void;
}

export function TrendsView({ onNavigate }: TrendsViewProps) {
  const {
    user,
    dataLoading,
    signingIn,
    signInWithGoogle,
    sneezes,
    shabbatDays,
    holidayDates,
    todayKey,
    deleteSneeze,
    setShabbatCount,
  } = useSneeze();

  const [mode, setMode] = useState<TrendMode>('daily');
  const [dailyWindow, setDailyWindow] = useState<DailyWindow>(14);
  const [weeklyWindow, setWeeklyWindow] = useState<WeeklyWindow>(12);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const rangeStart = useMemo(() => {
    if (mode === 'daily') return addDays(todayKey, -(dailyWindow - 1));
    return addDays(todayKey, -(weeklyWindow * 7 - 1));
  }, [mode, dailyWindow, weeklyWindow, todayKey]);

  const stats = useMemo(
    () =>
      computeAggregatedStats(
        sneezes,
        shabbatDays,
        rangeStart,
        todayKey,
        mode === 'daily' ? `Last ${dailyWindow} days` : `Last ${weeklyWindow} weeks`
      ),
    [sneezes, shabbatDays, rangeStart, todayKey, mode, dailyWindow, weeklyWindow]
  );

  const dailyData = useMemo(
    () => buildDailySeries(sneezes, shabbatDays, dailyWindow, holidayDates),
    [sneezes, shabbatDays, dailyWindow, holidayDates]
  );

  const weeklyData = useMemo(
    () => buildWeeklySeries(sneezes, shabbatDays, weeklyWindow),
    [sneezes, shabbatDays, weeklyWindow]
  );

  const trendChartData = useMemo(
    () =>
      (mode === 'daily' ? dailyData : weeklyData).map((pt) => ({
        label: pt.label,
        regular: pt.regular,
        shabbat: pt.shabbat,
        total: pt.total,
      })),
    [mode, dailyData, weeklyData]
  );

  const weekdayChartData = useMemo(() => buildWeekdaySeries(stats), [stats]);

  const unifiedHistory = useMemo(() => {
    type Row =
      | {
          kind: 'regular';
          id: string;
          sortKey: string;
          dateKey: string;
          timeLabel: string;
        }
      | {
          kind: 'shabbat';
          id: string;
          sortKey: string;
          dateKey: string;
          count: number;
          mode: 'saturday' | 'holiday';
        };

    const rows: Row[] = [];
    if (historyFilter === 'all' || historyFilter === 'regular') {
      for (const s of sneezes) {
        rows.push({
          kind: 'regular',
          id: s.id,
          sortKey: `${s.dateKey}T${s.occurredAtIso || '00:00'}`,
          dateKey: s.dateKey,
          timeLabel: formatTimeShort(s.occurredAtIso),
        });
      }
    }
    if (historyFilter === 'all' || historyFilter === 'shabbat') {
      for (const d of shabbatDays) {
        if (d.count <= 0) continue;
        rows.push({
          kind: 'shabbat',
          id: d.dateKey,
          sortKey: `${d.dateKey}T23:59`,
          dateKey: d.dateKey,
          count: d.count,
          mode: d.mode,
        });
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? rows.filter((r) => {
          if (r.kind === 'shabbat') {
            return (
              r.dateKey.includes(q) ||
              formatDisplayDate(r.dateKey).toLowerCase().includes(q) ||
              r.mode.includes(q) ||
              'shabbat'.includes(q) ||
              'holiday'.includes(q) ||
              'chag'.includes(q)
            );
          }
          return (
            r.dateKey.includes(q) ||
            formatDisplayDate(r.dateKey).toLowerCase().includes(q) ||
            'sneeze'.includes(q)
          );
        })
      : rows;

    filtered.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    return filtered;
  }, [sneezes, shabbatDays, historyFilter, searchQuery]);

  if (!user) {
    return (
      <div className="max-w-5xl mx-auto px-4 md:px-6 pt-12 pb-24">
        <div className="poster-card p-8 md:p-12 text-center space-y-5">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
            Trends &amp; History
          </h1>
          <p className="text-sm md:text-base text-[#52524E] max-w-md mx-auto">
            Sign in with Google to view your daily and weekly sneeze graphs, streaks, and Shabbat totals across devices.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={signingIn}
            className="poster-btn inline-flex items-center gap-2 bg-[#111111] text-white px-6 py-3 text-sm font-bold cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {signingIn ? 'Signing in…' : 'Sign in with Google'}
          </button>
        </div>
      </div>
    );
  }

  const totalAllTime =
    sneezes.length + shabbatDays.reduce((acc, d) => acc + d.count, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 pt-8 pb-24 md:pb-16 space-y-8">
      {/* Page Title & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#111111] pb-5">
        <div>
          <p className="font-mono text-xs text-[#1D4ED8] font-semibold">Analytics</p>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-0.5">
            Sneeze Trends
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border-2 border-[#111111] bg-white">
            <button
              type="button"
              onClick={() => setMode('daily')}
              className={`min-h-[40px] px-4 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                mode === 'daily' ? 'bg-[#111111] text-white' : 'text-[#111111] hover:bg-[#EFECE3]'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setMode('weekly')}
              className={`min-h-[40px] px-4 text-xs font-bold cursor-pointer whitespace-nowrap border-l-2 border-[#111111] transition-colors ${
                mode === 'weekly' ? 'bg-[#111111] text-white' : 'text-[#111111] hover:bg-[#EFECE3]'
              }`}
            >
              Weekly
            </button>
          </div>

          {mode === 'daily' ? (
            <div className="inline-flex border-2 border-[#111111] bg-white">
              {([7, 14, 30] as DailyWindow[]).map((days, idx) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setDailyWindow(days)}
                  className={`min-h-[40px] px-3 font-mono text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                    idx > 0 ? 'border-l-2 border-[#111111]' : ''
                  } ${
                    dailyWindow === days ? 'bg-[#FACC15] text-[#111111]' : 'text-[#52524E] hover:text-[#111111]'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
          ) : (
            <div className="inline-flex border-2 border-[#111111] bg-white">
              {([8, 12] as WeeklyWindow[]).map((wks, idx) => (
                <button
                  key={wks}
                  type="button"
                  onClick={() => setWeeklyWindow(wks)}
                  className={`min-h-[40px] px-3 font-mono text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                    idx > 0 ? 'border-l-2 border-[#111111]' : ''
                  } ${
                    weeklyWindow === wks ? 'bg-[#FACC15] text-[#111111]' : 'text-[#52524E] hover:text-[#111111]'
                  }`}
                >
                  {wks}w
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="poster-card-sm p-4 md:p-5">
          <p className="text-xs font-bold text-[#52524E]">Total ({stats.rangeLabel})</p>
          <p className="font-mono text-3xl md:text-4xl font-bold tabular-nums mt-1">
            {dataLoading ? '—' : stats.totalSneezes}
          </p>
        </div>
        <div className="poster-card-sm p-4 md:p-5">
          <p className="text-xs font-bold text-[#52524E]">Avg per day</p>
          <p className="font-mono text-3xl md:text-4xl font-bold tabular-nums mt-1 text-[#1D4ED8]">
            {dataLoading ? '—' : stats.avgPerDay.toFixed(2)}
          </p>
        </div>
        <div className="poster-card-sm p-4 md:p-5">
          <p className="text-xs font-bold text-[#52524E]">Shabbat / Chag</p>
          <p className="font-mono text-3xl md:text-4xl font-bold tabular-nums mt-1">
            {dataLoading ? '—' : stats.shabbatSneezes}
          </p>
        </div>
        <div className="poster-card-sm p-4 md:p-5">
          <p className="text-xs font-bold text-[#52524E]">Peak day</p>
          <p className="font-mono text-3xl md:text-4xl font-bold tabular-nums mt-1 text-[#E6392E]">
            {dataLoading ? '—' : stats.peakDay ? stats.peakDay.count : 0}
          </p>
        </div>
      </div>

      {/* Main Trend Chart */}
      <section className="poster-card p-5 md:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">
              {mode === 'daily' ? `Daily trend · last ${dailyWindow} days` : `Weekly trend · last ${weeklyWindow} weeks`}
            </h2>
            <p className="text-xs text-[#52524E] mt-0.5">
              Blue bars are regular sneezes; yellow bars are Shabbat / Chag and backfilled daily counts.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold text-[#111111]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 bg-[#1D4ED8] border border-[#111111]" />
              Regular
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 bg-[#FACC15] border border-[#111111]" />
              Shabbat / Chag
            </span>
          </div>
        </div>

        {totalAllTime === 0 && !dataLoading ? (
          <div className="py-12 text-center space-y-3 border-2 border-dashed border-[#D4CFC4]">
            <p className="font-semibold text-[#111111]">No sneeze data yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('today')}
              className="poster-btn bg-[#E6392E] text-white px-5 py-2.5 text-sm font-bold cursor-pointer"
            >
              Log your first sneeze
            </button>
          </div>
        ) : (
          <div className="h-64 md:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={trendChartData}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD2" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#52524E', fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: '#111111', strokeWidth: 2 }}
                  tickLine={false}
                  interval={mode === 'daily' && dailyWindow === 30 ? 4 : 'preserveStartEnd'}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#52524E', fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#EFECE3' }}
                  contentStyle={{
                    border: '2px solid #111111',
                    borderRadius: '0px',
                    boxShadow: '3px 3px 0px #111111',
                    fontFamily: 'JetBrains Mono',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="regular" name="Regular" stackId="a" fill="#1D4ED8" stroke="#111111" strokeWidth={1.5} />
                <Bar dataKey="shabbat" name="Shabbat / Chag" stackId="a" fill="#FACC15" stroke="#111111" strokeWidth={1.5} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Weekday Rhythm & Streak Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="poster-card p-5 md:p-6 space-y-4 lg:col-span-2">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">Day-of-week rhythm</h2>
            <p className="text-xs text-[#52524E]">
              Total sneezes by weekday in {stats.rangeLabel.toLowerCase()}
              {stats.busiestWeekday ? ` · Busiest: ${stats.busiestWeekday}` : ''}
            </p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weekdayChartData}
                margin={{ top: 4, right: 8, left: -20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD2" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 12, fill: '#111111', fontFamily: 'JetBrains Mono', fontWeight: 700 }}
                  axisLine={{ stroke: '#111111', strokeWidth: 2 }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#52524E', fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#EFECE3' }}
                  contentStyle={{
                    border: '2px solid #111111',
                    borderRadius: '0px',
                    boxShadow: '3px 3px 0px #111111',
                    fontFamily: 'JetBrains Mono',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Sneezes" fill="#E6392E" stroke="#111111" strokeWidth={1.5} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="poster-card p-5 md:p-6 flex flex-col justify-between gap-4 bg-[#111111] text-white">
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold tracking-tight">Streak snapshot</h2>
            <div>
              <p className="text-xs text-white/70">Longest active streak</p>
              <p className="font-mono text-4xl font-bold tabular-nums text-[#FACC15] mt-1">
                {stats.longestStreakDays} {stats.longestStreakDays === 1 ? 'day' : 'days'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/20">
              <div>
                <p className="text-xs text-white/70">Active days</p>
                <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">{stats.activeDays}</p>
              </div>
              <div>
                <p className="text-xs text-white/70">Clear days</p>
                <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">{stats.quietDays}</p>
              </div>
            </div>
          </div>
          {stats.peakDay && (
            <p className="font-mono text-xs text-white/75 pt-3 border-t border-white/20">
              Top date: {formatDisplayDate(stats.peakDay.dateKey)} ({stats.peakDay.count})
            </p>
          )}
        </section>
      </div>

      {/* History Ledger */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-[#111111] pb-3">
          <h2 className="text-lg font-extrabold tracking-tight">History log</h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-48">
              <Search className="w-4 h-4 text-[#52524E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search date"
                className="w-full h-10 pl-9 pr-3 bg-white border-2 border-[#111111] text-xs font-medium focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div className="inline-flex border-2 border-[#111111] bg-white">
              {(['all', 'regular', 'shabbat'] as HistoryFilter[]).map((f, idx) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setHistoryFilter(f)}
                  className={`min-h-[36px] px-3 text-xs font-bold capitalize cursor-pointer whitespace-nowrap ${
                    idx > 0 ? 'border-l-2 border-[#111111]' : ''
                  } ${
                    historyFilter === f ? 'bg-[#111111] text-white' : 'text-[#52524E] hover:text-[#111111]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {unifiedHistory.length === 0 ? (
          <p className="py-8 text-sm text-[#52524E] text-center border-b border-[#D4CFC4]">
            No entries match your filter.
          </p>
        ) : (
          <ul className="divide-y divide-[#D4CFC4] border-b border-[#D4CFC4]">
            {unifiedHistory.slice(0, 80).map((row) => (
              <li
                key={`${row.kind}-${row.id}`}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                {row.kind === 'shabbat' ? (
                  <>
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-11 h-11 shrink-0 bg-[#FACC15] border-2 border-[#111111] text-[#111111] font-mono text-base font-bold flex items-center justify-center tabular-nums">
                        {row.count}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#111111] truncate">
                          {row.mode === 'holiday' ? 'Chag / daily tally' : 'Shabbat tally'} · {row.count}
                        </p>
                        <p className="text-xs font-mono text-[#52524E] tabular-nums">
                          {formatDisplayDate(row.dateKey)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void setShabbatCount(0, row.dateKey)}
                      aria-label={`Clear ${row.dateKey} count`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#52524E] hover:text-[#E6392E] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-11 h-11 shrink-0 bg-[#1D4ED8] border-2 border-[#111111] text-white font-mono text-base font-bold flex items-center justify-center tabular-nums">
                        1
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#111111] truncate">Sneeze logged</p>
                        <p className="text-xs font-mono text-[#52524E] tabular-nums truncate">
                          {formatDisplayDate(row.dateKey)}
                          {row.timeLabel ? ` · ${row.timeLabel}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteSneeze(row.id)}
                      aria-label="Delete sneeze entry"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#52524E] hover:text-[#E6392E] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
