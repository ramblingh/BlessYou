import type { AggregatedStats, ShabbatDay, SneezeEvent } from '../types';

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toLocalDateKey(d);
}

export function isSaturdayDateKey(dateKey: string): boolean {
  return parseDateKey(dateKey).getDay() === 6;
}

export function getDayOfYear(date: Date = new Date()): number {
  const start = new Date(date.getFullYear(), 0, 1);
  const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = current.getTime() - start.getTime();
  return Math.max(1, Math.floor(diff / 86_400_000) + 1);
}

export function diffDaysInclusive(startKey: string, endKey: string): number {
  const start = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  if (end < start) return 1;
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

export function formatDisplayDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLongDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function getYearStartKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-01-01`;
}

export function computeAggregatedStats(
  sneezes: SneezeEvent[],
  shabbatDays: ShabbatDay[],
  startDate: string,
  endDate: string,
  rangeLabel: string
): AggregatedStats {
  const filteredSneezes = sneezes.filter(
    (s) => s.dateKey >= startDate && s.dateKey <= endDate
  );
  const filteredShabbat = shabbatDays.filter(
    (d) => d.dateKey >= startDate && d.dateKey <= endDate && d.count > 0
  );

  const dayTotals = new Map<string, { count: number; isShabbat: boolean }>();
  const dayOfWeekCounts: Record<string, number> = {
    Sun: 0,
    Mon: 0,
    Tue: 0,
    Wed: 0,
    Thu: 0,
    Fri: 0,
    Sat: 0,
  };

  for (const s of filteredSneezes) {
    const existing = dayTotals.get(s.dateKey) || { count: 0, isShabbat: false };
    dayTotals.set(s.dateKey, { count: existing.count + 1, isShabbat: existing.isShabbat });
    const wd = WEEKDAY_NAMES[parseDateKey(s.dateKey).getDay()];
    dayOfWeekCounts[wd] = (dayOfWeekCounts[wd] || 0) + 1;
  }

  let shabbatSneezes = 0;
  let shabbatDaysLogged = 0;
  let holidayDaysLogged = 0;

  for (const d of filteredShabbat) {
    shabbatSneezes += d.count;
    if (d.mode === 'holiday') {
      holidayDaysLogged += 1;
    } else {
      shabbatDaysLogged += 1;
    }
    const existing = dayTotals.get(d.dateKey);
    if (existing) {
      dayTotals.set(d.dateKey, { count: existing.count + d.count, isShabbat: true });
    } else {
      dayTotals.set(d.dateKey, { count: d.count, isShabbat: true });
    }
    const wd = WEEKDAY_NAMES[parseDateKey(d.dateKey).getDay()];
    dayOfWeekCounts[wd] = (dayOfWeekCounts[wd] || 0) + d.count;
  }

  let peakDay: AggregatedStats['peakDay'] = null;
  for (const [dateKey, info] of dayTotals.entries()) {
    if (!peakDay || info.count > peakDay.count) {
      peakDay = { dateKey, count: info.count, isShabbat: info.isShabbat };
    }
  }

  // Compute longest active streak of consecutive days with >= 1 sneeze
  const sortedActiveKeys = Array.from(dayTotals.keys()).sort();
  let longestStreakDays = 0;
  let currentStreak = 0;
  let prevKey: string | null = null;
  for (const key of sortedActiveKeys) {
    if (prevKey && addDays(prevKey, 1) === key) {
      currentStreak += 1;
    } else {
      currentStreak = 1;
    }
    if (currentStreak > longestStreakDays) {
      longestStreakDays = currentStreak;
    }
    prevKey = key;
  }

  let busiestWeekday: string | null = null;
  let busiestCount = 0;
  for (const wd of WEEKDAY_NAMES) {
    if (dayOfWeekCounts[wd] > busiestCount) {
      busiestCount = dayOfWeekCounts[wd];
      busiestWeekday = wd;
    }
  }

  const regularSneezes = filteredSneezes.length;
  const totalSneezes = regularSneezes + shabbatSneezes;
  const totalDaysInRange = diffDaysInclusive(startDate, endDate);
  const activeDays = dayTotals.size;
  const quietDays = Math.max(0, totalDaysInRange - activeDays);
  const avgPerDay = Number((totalSneezes / totalDaysInRange).toFixed(2));

  return {
    rangeLabel,
    startDate,
    endDate,
    totalSneezes,
    regularSneezes,
    shabbatSneezes,
    shabbatDaysLogged,
    holidayDaysLogged,
    activeDays,
    longestStreakDays,
    quietDays,
    totalDaysInRange,
    avgPerDay,
    dayOfWeekCounts,
    busiestWeekday,
    peakDay,
  };
}

export interface DailyPoint {
  dateKey: string;
  label: string;
  regular: number;
  shabbat: number;
  total: number;
  isShabbatDay: boolean;
}

export function buildDailySeries(
  sneezes: SneezeEvent[],
  shabbatDays: ShabbatDay[],
  daysBack: number,
  holidayDates: string[]
): DailyPoint[] {
  const todayKey = toLocalDateKey();
  const regularMap = new Map<string, number>();
  const shabbatMap = new Map<string, number>();
  const holidaySet = new Set(holidayDates);

  for (const s of sneezes) {
    regularMap.set(s.dateKey, (regularMap.get(s.dateKey) || 0) + 1);
  }
  for (const d of shabbatDays) {
    shabbatMap.set(d.dateKey, (shabbatMap.get(d.dateKey) || 0) + d.count);
  }

  const points: DailyPoint[] = [];
  for (let i = daysBack - 1; i >= 0; i--) {
    const dateKey = addDays(todayKey, -i);
    const d = parseDateKey(dateKey);
    const regular = regularMap.get(dateKey) || 0;
    const shabbat = shabbatMap.get(dateKey) || 0;
    points.push({
      dateKey,
      label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      regular,
      shabbat,
      total: regular + shabbat,
      isShabbatDay: d.getDay() === 6 || holidaySet.has(dateKey) || shabbat > 0,
    });
  }
  return points;
}

export interface WeeklyPoint {
  weekKey: string;
  label: string;
  regular: number;
  shabbat: number;
  total: number;
}

function getWeekStartSunday(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
}

export function buildWeeklySeries(
  sneezes: SneezeEvent[],
  shabbatDays: ShabbatDay[],
  weeksBack: number
): WeeklyPoint[] {
  const thisWeekStart = getWeekStartSunday(new Date());
  const buckets = new Map<string, WeeklyPoint>();

  for (let i = weeksBack - 1; i >= 0; i--) {
    const start = new Date(thisWeekStart);
    start.setDate(thisWeekStart.getDate() - i * 7);
    const weekKey = toLocalDateKey(start);
    buckets.set(weekKey, {
      weekKey,
      label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      regular: 0,
      shabbat: 0,
      total: 0,
    });
  }

  for (const s of sneezes) {
    const weekKey = toLocalDateKey(getWeekStartSunday(parseDateKey(s.dateKey)));
    const bucket = buckets.get(weekKey);
    if (bucket) {
      bucket.regular += 1;
      bucket.total += 1;
    }
  }

  for (const d of shabbatDays) {
    const weekKey = toLocalDateKey(getWeekStartSunday(parseDateKey(d.dateKey)));
    const bucket = buckets.get(weekKey);
    if (bucket) {
      bucket.shabbat += d.count;
      bucket.total += d.count;
    }
  }

  return Array.from(buckets.values());
}

export function buildWeekdaySeries(stats: AggregatedStats): { day: string; count: number }[] {
  return WEEKDAY_NAMES.map((day) => ({
    day,
    count: stats.dayOfWeekCounts[day] || 0,
  }));
}

export function exportHistoryCsv(sneezes: SneezeEvent[], shabbatDays: ShabbatDay[]): string {
  const rows: string[] = ['type,date,time,count,mode'];
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

  for (const s of sneezes) {
    rows.push(
      ['sneeze', s.dateKey, escapeCsv(formatTimeShort(s.occurredAtIso)), '1', 'regular'].join(',')
    );
  }

  for (const d of shabbatDays) {
    rows.push(['shabbat_tally', d.dateKey, '', String(d.count), d.mode].join(','));
  }

  return rows.join('\n');
}
