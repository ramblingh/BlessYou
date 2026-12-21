export interface UserProfile {
  uid: string;
  displayName: string;
  holidayDates: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SneezeEvent {
  id: string;
  uid: string;
  dateKey: string;
  occurredAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ShabbatMode = 'saturday' | 'holiday';

export interface ShabbatDay {
  dateKey: string;
  uid: string;
  count: number;
  mode: ShabbatMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppView = 'today' | 'trends' | 'wrapped' | 'settings';

export type DisplayFormat =
  | 'scientific'
  | 'news'
  | 'sports'
  | 'weather'
  | 'poem'
  | 'haiku'
  | 'monologue'
  | 'social'
  | 'custom';

export interface AggregatedStats {
  rangeLabel: string;
  startDate: string;
  endDate: string;
  totalSneezes: number;
  regularSneezes: number;
  shabbatSneezes: number;
  shabbatDaysLogged: number;
  holidayDaysLogged: number;
  activeDays: number;
  longestStreakDays: number;
  quietDays: number;
  totalDaysInRange: number;
  avgPerDay: number;
  dayOfWeekCounts: Record<string, number>;
  busiestWeekday: string | null;
  peakDay: {
    dateKey: string;
    count: number;
    isShabbat: boolean;
  } | null;
}

export type WrappedSlideKind =
  | 'cover'
  | 'volume'
  | 'streak'
  | 'peak'
  | 'shabbat'
  | 'finale';

export interface WrappedSlide {
  kind: WrappedSlideKind;
  kicker: string;
  headline: string;
  bigStat: string;
  body: string;
}

export interface WrappedData {
  title: string;
  archetype: string;
  archetypeBlurb: string;
  slides: WrappedSlide[];
}

export interface ToastNotice {
  id: string;
  message: string;
  tone?: 'neutral' | 'success' | 'error';
  undoAction?: () => void;
}
