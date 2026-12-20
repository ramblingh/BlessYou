import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LogIn,
  RotateCcw,
} from 'lucide-react';
import { NoseIcon } from './NoseIcon';
import { useSneeze } from './SneezeProvider';
import { addDays, computeAggregatedStats, getYearStartKey } from '../lib/stats';
import type { WrappedData, WrappedSlideKind } from '../types';

const WRAPPED_HERO_ART = '/src/assets/images/wrapped_hero_poster_1797791558155.jpg';

const SLIDE_THEMES: Record<
  WrappedSlideKind,
  { bg: string; fg: string; accent: string; sub: string }
> = {
  cover: { bg: 'bg-[#E6392E]', fg: 'text-white', accent: 'text-[#FACC15]', sub: 'text-white/90' },
  volume: { bg: 'bg-[#FACC15]', fg: 'text-[#111111]', accent: 'text-[#1D4ED8]', sub: 'text-[#111111]/80' },
  triggers: { bg: 'bg-[#1D4ED8]', fg: 'text-white', accent: 'text-[#FACC15]', sub: 'text-white/90' },
  shocked: { bg: 'bg-[#111111]', fg: 'text-white', accent: 'text-[#E6392E]', sub: 'text-white/85' },
  shabbat: { bg: 'bg-[#F4F1EA]', fg: 'text-[#111111]', accent: 'text-[#111111]', sub: 'text-[#52524E]' },
  finale: { bg: 'bg-white', fg: 'text-[#111111]', accent: 'text-[#E6392E]', sub: 'text-[#52524E]' },
};

type PresetId = 'month' | '30d' | '90d' | 'year' | 'custom';

export function WrappedView() {
  const { user, signingIn, signInWithGoogle, sneezes, shabbatDays, todayKey } = useSneeze();

  const [preset, setPreset] = useState<PresetId>('30d');
  const [startDate, setStartDate] = useState(() => addDays(todayKey, -29));
  const [endDate, setEndDate] = useState(() => todayKey);
  const [imgFailed, setImgFailed] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wrapped, setWrapped] = useState<WrappedData | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);

  const applyPreset = (id: PresetId) => {
    setPreset(id);
    setError(null);
    if (id === 'month') {
      setStartDate(`${todayKey.slice(0, 7)}-01`);
      setEndDate(todayKey);
    } else if (id === '30d') {
      setStartDate(addDays(todayKey, -29));
      setEndDate(todayKey);
    } else if (id === '90d') {
      setStartDate(addDays(todayKey, -89));
      setEndDate(todayKey);
    } else if (id === 'year') {
      setStartDate(getYearStartKey());
      setEndDate(todayKey);
    }
  };

  const rangeLabel = useMemo(() => {
    if (preset === 'month') return 'This Month';
    if (preset === '30d') return 'Last 30 Days';
    if (preset === '90d') return 'Last 90 Days';
    if (preset === 'year') return `Year ${todayKey.slice(0, 4)}`;
    return `${startDate} to ${endDate}`;
  }, [preset, startDate, endDate, todayKey]);

  const invalidRange = startDate > endDate;

  const stats = useMemo(
    () => computeAggregatedStats(sneezes, shabbatDays, startDate, endDate, rangeLabel),
    [sneezes, shabbatDays, startDate, endDate, rangeLabel]
  );

  // Keyboard navigation for story deck
  useEffect(() => {
    if (!wrapped) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setSlideIndex((idx) => Math.min(wrapped.slides.length - 1, idx + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIndex((idx) => Math.max(0, idx - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [wrapped]);

  const handleGenerate = async () => {
    if (invalidRange) {
      setError('Start date must be on or before end date.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gemini/wrapped', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stats }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not generate Sneeze Wrapped.');
      }
      if (!data?.wrapped || !Array.isArray(data.wrapped.slides)) {
        throw new Error('Unexpected response format from Gemini.');
      }
      setWrapped(data.wrapped as WrappedData);
      setSlideIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-5xl mx-auto px-4 md:px-6 pt-12 pb-24">
        <div className="poster-card p-8 md:p-12 text-center space-y-5">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">Sneeze Wrapped</h1>
          <p className="text-sm md:text-base text-[#52524E] max-w-md mx-auto">
            Sign in with Google so Gemini can turn your real sneeze history and Shabbat totals into a pop-poster story recap.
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

  // Active Story Deck
  if (wrapped && wrapped.slides.length > 0) {
    const slide = wrapped.slides[slideIndex] || wrapped.slides[0];
    const theme = SLIDE_THEMES[slide.kind] || SLIDE_THEMES.cover;

    return (
      <div className="max-w-2xl mx-auto px-4 md:px-6 pt-6 pb-24 md:pb-16 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-xs font-semibold text-[#52524E]">
            {rangeLabel}
            <span className="mx-1.5">·</span>
            Slide {slideIndex + 1} of {wrapped.slides.length}
          </p>
          <button
            type="button"
            onClick={() => setWrapped(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111] underline underline-offset-4 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Change range
          </button>
        </div>

        {/* Clickable Story Progress Bars */}
        <div className="grid grid-cols-6 gap-1.5" role="tablist" aria-label="Wrapped slides">
          {wrapped.slides.map((s, idx) => (
            <button
              key={`${s.kind}-${idx}`}
              type="button"
              role="tab"
              aria-selected={idx === slideIndex}
              aria-label={`Slide ${idx + 1}: ${s.kicker}`}
              onClick={() => setSlideIndex(idx)}
              className={`h-2.5 border border-[#111111] cursor-pointer transition-colors ${
                idx <= slideIndex ? 'bg-[#111111]' : 'bg-white'
              }`}
            />
          ))}
        </div>

        {/* Active Pop-Poster Story Slide */}
        <article
          key={slideIndex}
          className={`min-h-[420px] md:min-h-[480px] border-3 border-[#111111] shadow-[8px_8px_0px_#111111] p-7 md:p-11 flex flex-col justify-between gap-8 animate-slide-up ${theme.bg} ${theme.fg}`}
        >
          <div className="space-y-3">
            <p className={`font-mono text-xs font-bold ${theme.accent}`}>
              {slide.kicker}
            </p>
            <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-[1.05]">
              {slide.headline}
            </h2>
          </div>

          <div className="space-y-4">
            <p className={`font-mono text-5xl sm:text-6xl md:text-7xl font-bold tabular-nums leading-none ${theme.accent}`}>
              {slide.bigStat}
            </p>
            <p className={`text-base md:text-lg leading-relaxed max-w-lg ${theme.sub}`}>
              {slide.body}
            </p>
          </div>

          <div className="pt-4 border-t border-current/20 flex items-center justify-between text-xs font-mono opacity-85">
            <span>{wrapped.archetype}</span>
            <span>BlessYou</span>
          </div>
        </article>

        {/* Slide Controls */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={slideIndex === 0}
            onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            className="poster-btn min-h-[48px] px-5 bg-white text-[#111111] inline-flex items-center gap-1.5 text-sm font-bold cursor-pointer disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>

          {slideIndex < wrapped.slides.length - 1 ? (
            <button
              type="button"
              onClick={() => setSlideIndex((i) => Math.min(wrapped.slides.length - 1, i + 1))}
              className="poster-btn min-h-[48px] px-6 bg-[#111111] text-white inline-flex items-center gap-1.5 text-sm font-bold cursor-pointer"
            >
              Next slide
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={loading}
              className="poster-btn min-h-[48px] px-6 bg-[#E6392E] text-white inline-flex items-center gap-1.5 text-sm font-bold cursor-pointer"
            >
              <NoseIcon className="w-4 h-4" />
              {loading ? 'Remixing…' : 'Remix Wrapped'}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Range Picker & Hero
  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 pt-8 pb-24 md:pb-16 space-y-8">
      {/* Poster Banner */}
      <div className="poster-card overflow-hidden grid grid-cols-1 md:grid-cols-2 items-stretch">
        <div className="p-7 md:p-10 flex flex-col justify-between gap-6 bg-white">
          <div className="space-y-3">
            <p className="font-mono text-xs text-[#E6392E] font-semibold">
              Powered by Google Gemini
            </p>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-[1.05]">
              Sneeze Wrapped
            </h1>
            <p className="text-sm md:text-base text-[#52524E] leading-relaxed">
              Pick any date range and generate a playful 6-slide recap of your peak volume, top triggers, shocked bystanders, and Shabbat / holiday counts.
            </p>
          </div>

          <button
            type="button"
            disabled={loading || invalidRange}
            onClick={() => void handleGenerate()}
            className="poster-btn min-h-[52px] w-full sm:w-auto px-7 bg-[#E6392E] text-white inline-flex items-center justify-center gap-2 text-sm font-extrabold cursor-pointer disabled:opacity-60"
          >
            <NoseIcon className="w-4 h-4" />
            {loading ? 'Generating Wrapped…' : 'Generate Sneeze Wrapped'}
          </button>
        </div>

        <div className="relative min-h-[200px] md:min-h-[280px] border-t-2 md:border-t-0 md:border-l-2 border-[#111111] bg-[#FACC15]">
          {!imgFailed ? (
            <img
              src={WRAPPED_HERO_ART}
              alt="Bold geometric pop-poster illustration for Sneeze Wrapped"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center font-display text-2xl font-extrabold text-[#111111]">
              BlessYou Wrapped
            </div>
          )}
        </div>
      </div>

      {/* Date Range Controls */}
      <section className="poster-card p-5 md:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold tracking-tight">Choose date range</h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['month', 'This Month'],
                ['30d', 'Last 30 Days'],
                ['90d', 'Last 90 Days'],
                ['year', 'This Year'],
                ['custom', 'Custom'],
              ] as [PresetId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => applyPreset(id)}
                className={`min-h-[40px] px-3.5 text-xs font-bold border-2 border-[#111111] cursor-pointer whitespace-nowrap transition-colors ${
                  preset === id
                    ? 'bg-[#1D4ED8] text-white shadow-[2px_2px_0px_#111111]'
                    : 'bg-white text-[#111111] hover:bg-[#EFECE3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="wrapped-start" className="block text-xs font-bold text-[#52524E] mb-1.5">
              Start date
            </label>
            <input
              id="wrapped-start"
              type="date"
              value={startDate}
              max={todayKey}
              onChange={(e) => {
                setPreset('custom');
                setStartDate(e.target.value);
              }}
              className="w-full h-11 px-3 bg-white border-2 border-[#111111] font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div>
            <label htmlFor="wrapped-end" className="block text-xs font-bold text-[#52524E] mb-1.5">
              End date
            </label>
            <input
              id="wrapped-end"
              type="date"
              value={endDate}
              max={todayKey}
              onChange={(e) => {
                setPreset('custom');
                setEndDate(e.target.value);
              }}
              className="w-full h-11 px-3 bg-white border-2 border-[#111111] font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        {/* Live Range Preview */}
        <div className="pt-4 border-t border-[#D4CFC4] grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-[#52524E] font-semibold">Total sneezes</p>
            <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">{stats.totalSneezes}</p>
          </div>
          <div>
            <p className="text-xs text-[#52524E] font-semibold">Detailed logs</p>
            <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">{stats.detailedSneezes}</p>
          </div>
          <div>
            <p className="text-xs text-[#52524E] font-semibold">Shabbat / Holiday</p>
            <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">{stats.shabbatSneezes}</p>
          </div>
          <div>
            <p className="text-xs text-[#52524E] font-semibold">People shocked</p>
            <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">{stats.totalShocked}</p>
          </div>
        </div>

        {invalidRange && (
          <p className="text-sm font-semibold text-[#E6392E]">
            Start date must be on or before the end date.
          </p>
        )}

        {error && (
          <div className="border-2 border-[#E6392E] bg-white p-4 text-sm font-semibold text-[#E6392E]">
            {error}
          </div>
        )}
      </section>
    </div>
  );
}
