import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  LogIn,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import { NoseIcon } from './NoseIcon';
import { useSneeze } from './SneezeProvider';
import {
  addDays,
  computeAggregatedStats,
  exportHistoryCsv,
  formatDisplayDate,
  getYearStartKey,
} from '../lib/stats';
import type { DisplayFormat } from '../types';

const DISPLAY_BANNER_ART = '/src/assets/images/display_studio_banner_1797791558912.jpg';

type SettingsTab = 'display' | 'general';
type DisplayRange = 'today' | '7d' | '30d' | 'year';

const FORMAT_OPTIONS: {
  id: DisplayFormat;
  label: string;
  cardClass: string;
  titleText: string;
}[] = [
  { id: 'scientific', label: 'Scientific report', cardClass: 'bg-white font-mono', titleText: 'Peer-Reviewed Field Study' },
  { id: 'news', label: 'News bulletin', cardClass: 'bg-[#EFECE3] font-serif', titleText: 'Breaking Sneeze Dispatch' },
  { id: 'sports', label: 'Sports commentary', cardClass: 'bg-[#1D4ED8] text-white', titleText: 'Play-by-Play Recap' },
  { id: 'weather', label: 'Weather forecast', cardClass: 'bg-[#FACC15] text-[#111111]', titleText: 'Atmospheric Outlook' },
  { id: 'poem', label: 'Poem', cardClass: 'bg-white', titleText: 'Lyrical Verse' },
  { id: 'haiku', label: 'Haiku', cardClass: 'bg-[#F4F1EA]', titleText: 'Three 5-7-5 Haikus' },
  { id: 'monologue', label: 'Dramatic monologue', cardClass: 'bg-[#111111] text-white', titleText: 'Stage Soliloquy' },
  { id: 'social', label: 'Social media card', cardClass: 'bg-[#E6392E] text-white', titleText: 'Shareable Post' },
  { id: 'custom', label: 'Custom prompt', cardClass: 'bg-white', titleText: 'Custom AI Format' },
];

export function SettingsView() {
  const {
    user,
    signingIn,
    signInWithGoogle,
    signOutUser,
    sneezes,
    shabbatDays,
    holidayDates,
    todayKey,
    isTodaySaturday,
    isTodayHolidayOverride,
    toggleHolidayDate,
    addHolidayDate,
    removeHolidayDate,
    pushToast,
  } = useSneeze();

  const [activeTab, setActiveTab] = useState<SettingsTab>('display');
  const [bannerFailed, setBannerFailed] = useState(false);

  // Display studio state
  const [displayRange, setDisplayRange] = useState<DisplayRange>('30d');
  const [format, setFormat] = useState<DisplayFormat>('sports');
  const [customPrompt, setCustomPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [displayError, setDisplayError] = useState<string | null>(null);
  const [displayOutput, setDisplayOutput] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Holiday date picker
  const [newHolidayDate, setNewHolidayDate] = useState('');

  const { startDate, rangeLabel } = useMemo(() => {
    if (displayRange === 'today') return { startDate: todayKey, rangeLabel: 'Today' };
    if (displayRange === '7d') return { startDate: addDays(todayKey, -6), rangeLabel: 'Last 7 Days' };
    if (displayRange === '30d') return { startDate: addDays(todayKey, -29), rangeLabel: 'Last 30 Days' };
    return { startDate: getYearStartKey(), rangeLabel: `Year ${todayKey.slice(0, 4)}` };
  }, [displayRange, todayKey]);

  const stats = useMemo(
    () => computeAggregatedStats(sneezes, shabbatDays, startDate, todayKey, rangeLabel),
    [sneezes, shabbatDays, startDate, todayKey, rangeLabel]
  );

  const selectedFormatMeta =
    FORMAT_OPTIONS.find((f) => f.id === format) || FORMAT_OPTIONS[0];

  const handleGenerateDisplay = async () => {
    if (format === 'custom' && customPrompt.trim().length < 2) {
      setDisplayError('Please describe the format you would like Gemini to use.');
      return;
    }
    setGenerating(true);
    setDisplayError(null);
    setCopied(false);
    try {
      const res = await fetch('/api/gemini/display', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          customPrompt: format === 'custom' ? customPrompt.trim() : undefined,
          stats,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not generate stats display.');
      }
      setDisplayOutput(String(data.content || ''));
    } catch (err) {
      setDisplayError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!displayOutput) return;
    try {
      await navigator.clipboard.writeText(displayOutput);
      setCopied(true);
      pushToast('Copied display to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast('Could not copy text.', 'error');
    }
  };

  const handleExportCsv = () => {
    const csv = exportHistoryCsv(sneezes, shabbatDays);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `blessyou-history-${todayKey}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast('Downloaded CSV export.', 'success');
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayDate) return;
    await addHolidayDate(newHolidayDate);
    setNewHolidayDate('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 pt-8 pb-24 md:pb-16 space-y-8">
      {/* Header + Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#111111] pb-5">
        <div>
          <p className="font-mono text-xs text-[#1D4ED8] font-semibold">Preferences &amp; AI Formats</p>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-0.5">
            Settings
          </h1>
        </div>

        <div className="inline-flex border-2 border-[#111111] bg-white self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('display')}
            className={`min-h-[42px] px-5 text-sm font-bold cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === 'display'
                ? 'bg-[#111111] text-white'
                : 'text-[#111111] hover:bg-[#EFECE3]'
            }`}
          >
            Display
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`min-h-[42px] px-5 text-sm font-bold cursor-pointer whitespace-nowrap border-l-2 border-[#111111] transition-colors ${
              activeTab === 'general'
                ? 'bg-[#111111] text-white'
                : 'text-[#111111] hover:bg-[#EFECE3]'
            }`}
          >
            General
          </button>
        </div>
      </div>

      {/* --- DISPLAY TAB (GEMINI STATS FORMATTER) --- */}
      {activeTab === 'display' && (
        <div className="space-y-6">
          {/* Banner */}
          <div className="poster-card overflow-hidden grid grid-cols-1 md:grid-cols-3 items-stretch">
            <div className="md:col-span-2 p-6 md:p-8 flex flex-col justify-center gap-2 bg-white">
              <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                Gemini Display Studio
              </h2>
              <p className="text-sm text-[#52524E] leading-relaxed">
                Transform your live sneeze stats into a lab report, breaking news bulletin, sports commentary, weather forecast, poem, haiku, monologue, social post, or any custom format.
              </p>
            </div>
            <div className="border-t-2 md:border-t-0 md:border-l-2 border-[#111111] bg-[#EFECE3] min-h-[130px]">
              {!bannerFailed ? (
                <img
                  src={DISPLAY_BANNER_ART}
                  alt="Pop-art risograph editorial collage representing broadcast, newsprint, and weather formats"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-mono text-xs text-[#52524E]">
                  Display Formats
                </div>
              )}
            </div>
          </div>

          {!user ? (
            <div className="poster-card p-8 text-center space-y-4">
              <p className="text-sm text-[#52524E]">
                Sign in with Google to generate formatted displays from your saved sneeze stats.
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
          ) : (
            <>
              <section className="poster-card p-5 md:p-7 space-y-6">
                {/* Range Picker */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-bold text-[#111111]">Stats timeframe</p>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ['today', 'Today'],
                        ['7d', 'Last 7 Days'],
                        ['30d', 'Last 30 Days'],
                        ['year', 'This Year'],
                      ] as [DisplayRange, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setDisplayRange(id)}
                        className={`min-h-[38px] px-3 text-xs font-bold border-2 border-[#111111] cursor-pointer whitespace-nowrap ${
                          displayRange === id
                            ? 'bg-[#FACC15] text-[#111111]'
                            : 'bg-white text-[#52524E] hover:text-[#111111]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Format Grid */}
                <div className="space-y-2.5">
                  <p className="text-sm font-bold text-[#111111]">Choose a format</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {FORMAT_OPTIONS.map((opt) => {
                      const active = format === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setFormat(opt.id);
                            setDisplayError(null);
                          }}
                          className={`min-h-[46px] px-3.5 text-left text-xs sm:text-sm font-bold border-2 border-[#111111] cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1D4ED8] text-white shadow-[3px_3px_0px_#111111]'
                              : 'bg-white text-[#111111] hover:bg-[#EFECE3]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Prompt Input */}
                {format === 'custom' && (
                  <div>
                    <label htmlFor="custom-display-prompt" className="block text-xs font-bold text-[#52524E] mb-1.5">
                      Describe your desired display format
                    </label>
                    <textarea
                      id="custom-display-prompt"
                      rows={3}
                      maxLength={400}
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      placeholder="Write it like a Victorian pirate captain's logbook, or a recipe card…"
                      className="w-full p-3 bg-white border-2 border-[#111111] text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#D4CFC4]">
                  <p className="font-mono text-xs text-[#52524E] tabular-nums">
                    {stats.totalSneezes} sneezes · {stats.detailedSneezes} detailed · {stats.shabbatSneezes} Shabbat/holiday
                  </p>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleGenerateDisplay()}
                    className="poster-btn min-h-[48px] px-6 bg-[#E6392E] text-white inline-flex items-center gap-2 text-sm font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    <NoseIcon className="w-4 h-4" />
                    {generating ? 'Rendering…' : 'Render display'}
                  </button>
                </div>

                {displayError && (
                  <div className="border-2 border-[#E6392E] bg-white p-3 text-sm font-semibold text-[#E6392E]">
                    {displayError}
                  </div>
                )}
              </section>

              {/* Output Showcase Card */}
              {displayOutput && (
                <article
                  className={`border-3 border-[#111111] shadow-[6px_6px_0px_#111111] p-6 md:p-9 space-y-5 animate-slide-up ${selectedFormatMeta.cardClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-current/25">
                    <div>
                      <p className="font-mono text-xs font-bold opacity-80">{rangeLabel}</p>
                      <h3 className="text-xl md:text-2xl font-extrabold tracking-tight">
                        {selectedFormatMeta.titleText}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1.5 border-2 border-current px-3 py-1.5 text-xs font-bold cursor-pointer hover:opacity-80"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="whitespace-pre-wrap text-sm md:text-base leading-relaxed max-w-2xl">
                    {displayOutput}
                  </div>
                </article>
              )}
            </>
          )}
        </div>
      )}

      {/* --- GENERAL TAB (SHABBAT / HOLIDAYS, EXPORT, ACCOUNT) --- */}
      {activeTab === 'general' && (
        <div className="space-y-6">
          {/* Shabbat & Holiday Controls */}
          <section className="poster-card p-5 md:p-7 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold tracking-tight">Shabbat &amp; Holiday mode</h2>
              <p className="text-sm text-[#52524E] leading-relaxed">
                Every Saturday automatically switches BlessYou to the minimalist counter with no triggers, ratings, or shocked counts. You can also toggle holiday mode manually for today or schedule upcoming dates.
              </p>
            </div>

            {user ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-[#D4CFC4]">
                  <div>
                    <p className="text-sm font-bold text-[#111111]">
                      Today ({formatDisplayDate(todayKey)})
                    </p>
                    <p className="text-xs text-[#52524E]">
                      {isTodaySaturday
                        ? 'Automatic Saturday Shabbat mode is active.'
                        : isTodayHolidayOverride
                        ? 'Manual holiday mode is currently active.'
                        : 'Standard detailed logging mode is active.'}
                    </p>
                  </div>
                  {!isTodaySaturday && (
                    <button
                      type="button"
                      onClick={() => void toggleHolidayDate(todayKey)}
                      className={`poster-btn min-h-[42px] px-5 text-xs font-bold cursor-pointer ${
                        isTodayHolidayOverride
                          ? 'bg-[#111111] text-white'
                          : 'bg-[#FACC15] text-[#111111]'
                      }`}
                    >
                      {isTodayHolidayOverride ? 'Turn off for today' : 'Turn on for today'}
                    </button>
                  )}
                </div>

                <form onSubmit={(e) => void handleAddHoliday(e)} className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    aria-label="Schedule a holiday date"
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                    className="h-11 px-3 bg-white border-2 border-[#111111] font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <button
                    type="submit"
                    disabled={!newHolidayDate}
                    className="poster-btn h-11 px-4 bg-white text-[#111111] inline-flex items-center gap-1.5 text-sm font-bold cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                    Add holiday date
                  </button>
                </form>

                {holidayDates.length > 0 && (
                  <ul className="divide-y divide-[#D4CFC4] border-t border-[#D4CFC4]">
                    {holidayDates.map((dateKey) => (
                      <li key={dateKey} className="py-2.5 flex items-center justify-between gap-3">
                        <span className="font-mono text-sm font-medium text-[#111111] tabular-nums">
                          {dateKey}
                          <span className="mx-2 text-[#52524E]">·</span>
                          <span className="font-sans text-xs text-[#52524E]">
                            {formatDisplayDate(dateKey)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeHolidayDate(dateKey)}
                          aria-label={`Remove holiday date ${dateKey}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#52524E] hover:text-[#E6392E] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-sm text-[#52524E]">
                Sign in with Google to save custom holiday dates across your devices.
              </p>
            )}
          </section>

          {/* Data & Account */}
          <section className="poster-card p-5 md:p-7 space-y-5">
            <h2 className="text-xl font-extrabold tracking-tight">Account &amp; Data</h2>

            {user ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111111] truncate">
                      {user.displayName || 'Google User'}
                    </p>
                    <p className="font-mono text-xs text-[#52524E] truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="poster-btn min-h-[42px] px-4 bg-white text-[#111111] inline-flex items-center gap-2 text-xs font-bold cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>

                <div className="pt-4 border-t border-[#D4CFC4] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-[#111111]">Export sneeze history</p>
                    <p className="text-xs text-[#52524E]">
                      Download all detailed logs and Shabbat/holiday counts as CSV.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="poster-btn min-h-[42px] px-4 bg-[#1D4ED8] text-white inline-flex items-center gap-2 text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download CSV
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="poster-btn inline-flex items-center gap-2 bg-[#111111] text-white px-5 py-2.5 text-sm font-bold cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Sign in with Google
              </button>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
