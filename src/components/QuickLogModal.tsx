import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { isSaturdayDateKey } from '../lib/stats';
import { INTENSITY_LABELS, TRIGGER_OPTIONS, type TriggerType } from '../types';
import { useSneeze } from './SneezeProvider';

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
  initialDateKey?: string;
}

export function QuickLogModal({ open, onClose, initialDateKey }: QuickLogModalProps) {
  const { logSneeze, setShabbatCount, todayKey, holidayDates, pushToast } = useSneeze();
  const [dateKey, setDateKey] = useState<string>(todayKey);
  const [intensity, setIntensity] = useState<number>(3);
  const [triggers, setTriggers] = useState<TriggerType[]>(['unknown']);
  const [otherNote, setOtherNote] = useState<string>('');
  const [peopleShocked, setPeopleShocked] = useState<number>(0);
  const [shabbatCountInput, setShabbatCountInput] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDateKey(initialDateKey && initialDateKey <= todayKey ? initialDateKey : todayKey);
      setIntensity(3);
      setTriggers(['unknown']);
      setOtherNote('');
      setPeopleShocked(0);
      setShabbatCountInput(1);
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialDateKey, todayKey]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isSelectedShabbat = isSaturdayDateKey(dateKey) || holidayDates.includes(dateKey);

  const toggleTrigger = (val: TriggerType) => {
    setTriggers((prev) => {
      if (prev.includes(val)) {
        const next = prev.filter((t) => t !== val);
        return next.length > 0 ? next : ['unknown'];
      }
      if (val === 'unknown') {
        return ['unknown'];
      }
      const withoutUnknown = prev.filter((t) => t !== 'unknown');
      return [...withoutUnknown, val];
    });
  };

  const handleShockedChange = (val: string) => {
    if (val === '') {
      setPeopleShocked(0);
      return;
    }
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed)) return;
    setPeopleShocked(Math.min(500, Math.max(0, parsed)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isSelectedShabbat) {
        const clamped = Math.min(500, Math.max(0, Math.round(shabbatCountInput)));
        await setShabbatCount(clamped, dateKey);
        pushToast(`Saved ${clamped} for ${dateKey}.`, 'success');
      } else {
        await logSneeze({
          dateKey,
          intensity,
          triggers,
          otherNote,
          peopleShocked,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save sneeze.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#111111]/60 p-0 md:p-6 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-log-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full md:max-w-lg bg-[#F6F3EC] border-t-3 md:border-3 border-[#111111] md:shadow-[8px_8px_0px_#111111] max-h-[92vh] overflow-y-auto animate-slide-up"
      >
        {/* Mobile grab affordance */}
        <div className="md:hidden pt-2.5 flex justify-center">
          <div className="w-10 h-1 bg-[#111111]/30" />
        </div>

        <div className="px-5 md:px-7 pt-4 md:pt-6 pb-4 flex items-start justify-between gap-4 border-b-2 border-[#111111]">
          <div>
            <p className="font-mono text-xs text-[#E6392E] font-semibold">
              {dateKey === todayKey ? 'Quick Log' : 'Backdated Log'}
            </p>
            <h2 id="quick-log-title" className="text-2xl md:text-3xl font-extrabold tracking-tight mt-0.5">
              {dateKey === todayKey ? 'I just sneezed' : 'Log a past sneeze'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sneeze form"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border-2 border-[#111111] bg-white hover:bg-[#FACC15] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 md:px-7 py-6 space-y-6">
          {/* Date Picker for Backdating */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D4CFC4]">
            <label htmlFor="sneeze-date-input" className="text-sm font-bold text-[#111111]">
              Date
            </label>
            <div className="flex items-center gap-2">
              <input
                id="sneeze-date-input"
                type="date"
                max={todayKey}
                value={dateKey}
                onChange={(e) => {
                  if (e.target.value) {
                    setDateKey(e.target.value <= todayKey ? e.target.value : todayKey);
                  }
                }}
                className="h-10 px-3 bg-white border-2 border-[#111111] font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
              {dateKey !== todayKey && (
                <button
                  type="button"
                  onClick={() => setDateKey(todayKey)}
                  className="text-xs font-bold underline underline-offset-4 text-[#52524E] hover:text-[#111111] cursor-pointer whitespace-nowrap"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {isSelectedShabbat ? (
            <div className="space-y-4 py-2 text-center">
              <p className="text-sm text-[#52524E] leading-relaxed">
                This date is a Shabbat or holiday. Save just the total count for the day with no extra details.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setShabbatCountInput((c) => Math.max(0, c - 1))}
                  aria-label="Decrease count"
                  className="poster-btn min-h-[48px] min-w-[48px] bg-white flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={500}
                  value={shabbatCountInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '') setShabbatCountInput(0);
                    else {
                      const p = parseInt(v, 10);
                      if (!Number.isNaN(p)) setShabbatCountInput(Math.min(500, Math.max(0, p)));
                    }
                  }}
                  className="w-24 h-12 text-center font-mono text-2xl font-bold tabular-nums bg-white border-2 border-[#111111]"
                />
                <button
                  type="button"
                  onClick={() => setShabbatCountInput((c) => Math.min(500, c + 1))}
                  aria-label="Increase count"
                  className="poster-btn min-h-[48px] min-w-[48px] bg-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Intensity 1-5 */}
              <fieldset>
                <div className="flex items-baseline justify-between mb-2.5">
                  <legend className="text-sm font-bold text-[#111111]">Intensity (1 to 5)</legend>
                  <span className="font-mono text-xs text-[#52524E] tabular-nums">
                    {intensity} / 5 · {INTENSITY_LABELS[intensity]}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((num) => {
                    const active = intensity === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setIntensity(num)}
                        aria-pressed={active}
                        className={`min-h-[52px] font-mono text-lg font-bold border-2 border-[#111111] cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#E6392E] text-white shadow-[3px_3px_0px_#111111] -translate-y-0.5'
                            : 'bg-white text-[#111111] hover:bg-[#FACC15]'
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Triggers */}
              <fieldset>
                <div className="flex items-baseline justify-between mb-2.5">
                  <legend className="text-sm font-bold text-[#111111]">Triggers</legend>
                  <span className="text-xs text-[#52524E]">Pick one or more</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {TRIGGER_OPTIONS.map((opt) => {
                    const active = triggers.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleTrigger(opt.value)}
                        aria-pressed={active}
                        className={`min-h-[44px] px-3 text-sm font-bold border-2 border-[#111111] cursor-pointer transition-colors whitespace-nowrap ${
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

                {triggers.includes('other') && (
                  <div className="mt-3">
                    <label htmlFor="other-trigger-note" className="block text-xs font-semibold text-[#52524E] mb-1">
                      What triggered it? (optional)
                    </label>
                    <input
                      id="other-trigger-note"
                      type="text"
                      maxLength={120}
                      value={otherNote}
                      onChange={(e) => setOtherNote(e.target.value)}
                      placeholder="Pepper, sudden breeze, dusty shelf…"
                      className="w-full h-11 px-3 bg-white border-2 border-[#111111] text-sm font-medium focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                )}
              </fieldset>

              {/* People shocked */}
              <div>
                <div className="flex items-baseline justify-between mb-2.5">
                  <label htmlFor="people-shocked-input" className="text-sm font-bold text-[#111111]">
                    People shocked
                  </label>
                  <span className="text-xs text-[#52524E]">Bystanders startled</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPeopleShocked((c) => Math.max(0, c - 1))}
                    aria-label="Decrease people shocked"
                    className="poster-btn min-h-[48px] min-w-[48px] bg-white flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <input
                    id="people-shocked-input"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={500}
                    value={peopleShocked}
                    onChange={(e) => handleShockedChange(e.target.value)}
                    className="flex-1 h-12 text-center font-mono text-2xl font-bold tabular-nums bg-white border-2 border-[#111111] focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    onClick={() => setPeopleShocked((c) => Math.min(500, c + 1))}
                    aria-label="Increase people shocked"
                    className="poster-btn min-h-[48px] min-w-[48px] bg-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeopleShocked((c) => Math.min(500, c + 5))}
                    className="poster-btn min-h-[48px] px-3 bg-[#FACC15] text-[#111111] font-mono text-sm font-bold cursor-pointer whitespace-nowrap"
                  >
                    +5
                  </button>
                </div>
              </div>
            </>
          )}

          {error && (
            <p className="text-sm font-semibold text-[#E6392E] border-2 border-[#E6392E] bg-white px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-5 md:px-7 py-4 pb-safe border-t-2 border-[#111111] bg-white flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 text-sm font-bold text-[#52524E] hover:text-[#111111] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="poster-btn min-h-[48px] px-7 bg-[#E6392E] text-white text-sm font-extrabold tracking-tight cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'Saving…'
              : isSelectedShabbat
              ? 'Save count'
              : 'Save sneeze'}
          </button>
        </div>
      </form>
    </div>
  );
}
