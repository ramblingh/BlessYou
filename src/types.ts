export type TriggerType = 'light' | 'food' | 'other' | 'unknown';

export const TRIGGER_OPTIONS: { value: TriggerType; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'food', label: 'Food' },
  { value: 'other', label: 'Other' },
  { value: 'unknown', label: 'Unknown' },
];

export const INTENSITY_LABELS: Record<number, string> = {
  1: 'Soft',
  2: 'Mild',
  3: 'Medium',
  4: 'Strong',
  5: 'Explosive',
};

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
  intensity: number;
  triggers: TriggerType[];
  otherNote: string;
  peopleShocked: number;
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
  detailedSneezes: number;
  shabbatSneezes: number;
  shabbatDaysLogged: number;
  holidayDaysLogged: number;
  activeDays: number;
  totalDaysInRange: number;
  avgPerDay: number;
  avgIntensity: number;
  maxIntensity: number;
  totalShocked: number;
  maxShockedSingle: number;
  triggerCounts: Record<TriggerType, number>;
  intensityCounts: Record<string, number>;
  peakDay: {
    dateKey: string;
    count: number;
    isShabbat: boolean;
  } | null;
  recentOtherNotes: string[];
}

export type WrappedSlideKind =
  | 'cover'
  | 'volume'
  | 'triggers'
  | 'shocked'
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
