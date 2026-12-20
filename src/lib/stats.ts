import type {
  AggregatedStats,
  ShabbatDay,
  SneezeEvent,
  TriggerType,
} from '../types';

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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

  const triggerCounts: Record<TriggerType, number> = {
    light: 0,
    food: 0,
    other: 0,
    unknown: 0,
  };
  const intensityCounts: Record<string, number> = {
    '1': 0,
    '2': 0,
    '3': 0,
    '4': 0,
    '5': 0,
  };

  let intensitySum = 0;
  let maxIntensity = 0;
  let totalShocked = 0;
  let maxShockedSingle = 0;
  const recentOtherNotes: string[] = [];

  for (const s of filteredSneezes) {
    const existing = dayTotals.get(s.dateKey) || { count: 0, isShabbat: false };
    dayTotals.set(s.dateKey, { count: existing.count + 1, isShabbat: existing.isShabbat });

    intensitySum += s.intensity;
    if (s.intensity > maxIntensity) maxIntensity = s.intensity;
    intensityCounts[String(s.intensity)] = (intensityCounts[String(s.intensity)] || 0) + 1;

    totalShocked += s.peopleShocked;
    if (s.peopleShocked > maxShockedSingle) maxShockedSingle = s.peopleShocked;

    for (const trig of s.triggers) {
      if (trig in triggerCounts) {
        triggerCounts[trig] += 1;
      }
    }

    if (s.otherNote && s.otherNote.trim().length > 0 && recentOtherNotes.length < 10) {
      recentOtherNotes.push(s.otherNote.trim().slice(0, 120));
    }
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
  }

  let peakDay: AggregatedStats['peakDay'] = null;
  for (const [dateKey, info] of dayTotals.entries()) {
    if (!peakDay || info.count > peakDay.count) {
      peakDay = { dateKey, count: info.count, isShabbat: info.isShabbat };
    }
  }

  const detailedSneezes = filteredSneezes.length;
  const totalSneezes = detailedSneezes + shabbatSneezes;
  const totalDaysInRange = diffDaysInclusive(startDate, endDate);
  const avgPerDay = Number((totalSneezes / totalDaysInRange).toFixed(2));
  const avgIntensity =
    detailedSneezes > 0 ? Number((intensitySum / detailedSneezes).toFixed(2)) : 0;

  return {
    rangeLabel,
    startDate,
    endDate,
    totalSneezes,
    detailedSneezes,
    shabbatSneezes,
    shabbatDaysLogged,
    holidayDaysLogged,
    activeDays: dayTotals.size,
    totalDaysInRange,
    avgPerDay,
    avgIntensity,
    maxIntensity,
    totalShocked,
    maxShockedSingle,
    triggerCounts,
    intensityCounts,
    peakDay,
    recentOtherNotes,
  };
}

export interface DailyPoint {
  dateKey: string;
  label: string;
  detailed: number;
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
  const detailedMap = new Map<string, number>();
  const shabbatMap = new Map<string, number>();
  const holidaySet = new Set(holidayDates);

  for (const s of sneezes) {
    detailedMap.set(s.dateKey, (detailedMap.get(s.dateKey) || 0) + 1);
  }
  for (const d of shabbatDays) {
    shabbatMap.set(d.dateKey, (shabbatMap.get(d.dateKey) || 0) + d.count);
  }

  const points: DailyPoint[] = [];
  for (let i = daysBack - 1; i >= 0; i--) {
    const dateKey = addDays(todayKey, -i);
    const d = parseDateKey(dateKey);
    const detailed = detailedMap.get(dateKey) || 0;
    const shabbat = shabbatMap.get(dateKey) || 0;
    points.push({
      dateKey,
      label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      detailed,
      shabbat,
      total: detailed + shabbat,
      isShabbatDay: d.getDay() === 6 || holidaySet.has(dateKey) || shabbat > 0,
    });
  }
  return points;
}

export interface WeeklyPoint {
  weekKey: string;
  label: string;
  detailed: number;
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
      detailed: 0,
      shabbat: 0,
      total: 0,
    });
  }

  for (const s of sneezes) {
    const weekKey = toLocalDateKey(getWeekStartSunday(parseDateKey(s.dateKey)));
    const bucket = buckets.get(weekKey);
    if (bucket) {
      bucket.detailed += 1;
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

export function exportHistoryCsv(sneezes: SneezeEvent[], shabbatDays: ShabbatDay[]): string {
  const rows: string[] = [
    'type,date,time,count,intensity,triggers,people_shocked,note,mode',
  ];

  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

  for (const s of sneezes) {
    rows.push(
      [
        'detailed',
        s.dateKey,
        escapeCsv(formatTimeShort(s.occurredAtIso)),
        '1',
        String(s.intensity),
        escapeCsv(s.triggers.join('; ')),
        String(s.peopleShocked),
        escapeCsv(s.otherNote || ''),
        'regular',
      ].join(',')
    );
  }

  for (const d of shabbatDays) {
    rows.push(
      [
        'shabbat_tally',
        d.dateKey,
        '',
        String(d.count),
        '',
        '',
        '',
        '',
        d.mode,
      ].join(',')
    );
  }

  return rows.join('\n');
}
