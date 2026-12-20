import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { NoseIcon } from './NoseIcon';
import { useSneeze } from './SneezeProvider';
import { addDays, formatLongDate, isSaturdayDateKey } from '../lib/stats';

interface YesterdayCheckInModalProps {
  onBackdateDetailed: (dateKey: string) => void;
}

function getAckKey(uid: string, dateKey: string): string {
  return `blessyou_yesterday_ack_${uid}_${dateKey}`;
}

export function YesterdayCheckInModal({ onBackdateDetailed }: YesterdayCheckInModalProps) {
  const {
    user,
    authReady,
    dataLoading,
    sneezes,
    shabbatDays,
    holidayDates,
    todayKey,
    setShabbatCount,
    pushToast,
  } = useSneeze();

  const yesterdayKey = addDays(todayKey, -1);
  const isYesterdayShabbat =
    isSaturdayDateKey(yesterdayKey) || holidayDates.includes(yesterdayKey);

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'ask' | 'input'>('ask');
  const [count, setCount] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user || dataLoading) {
      setOpen(false);
      return;
    }

    const ackKey = getAckKey(user.uid, yesterdayKey);
    try {
      if (window.localStorage.getItem(ackKey)) {
        return;
      }
    } catch {
      // ignore storage access issues
    }

    const hasDetailedYesterday = sneezes.some((s) => s.dateKey === yesterdayKey);
    const hasShabbatDocYesterday = shabbatDays.some((d) => d.dateKey === yesterdayKey);

    if (!hasDetailedYesterday && !hasShabbatDocYesterday) {
      setStep('ask');
      setCount(1);
      setError(null);
      setOpen(true);
    } else {
      setOpen(false);
    }
  }, [authReady, user, dataLoading, sneezes, shabbatDays, yesterdayKey]);

  const markAcknowledged = () => {
    if (!user) return;
    try {
      window.localStorage.setItem(getAckKey(user.uid, yesterdayKey), 'done');
    } catch {
      // ignore storage access issues
    }
  };

  const handleDidNotSneeze = () => {
    markAcknowledged();
    setOpen(false);
    pushToast('All clear for yesterday.', 'neutral');
  };

  const handleSkipDay = () => {
    markAcknowledged();
    setOpen(false);
    pushToast('Yesterday skipped.', 'neutral');
  };

  const handleSaveCount = async () => {
    setError(null);
    setSaving(true);
    try {
      const clamped = Math.min(500, Math.max(0, Math.round(count)));
      await setShabbatCount(clamped, yesterdayKey);
      markAcknowledged();
      setOpen(false);
      pushToast(
        clamped === 0
          ? 'Saved 0 sneezes for yesterday.'
          : `Saved ${clamped} ${clamped === 1 ? 'sneeze' : 'sneezes'} for yesterday.`,
        'success'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save count.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDetailed = () => {
    markAcknowledged();
    setOpen(false);
    onBackdateDetailed(yesterdayKey);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/60 p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yesterday-checkin-title"
    >
      <div className="w-full max-w-md bg-[#F6F3EC] border-3 border-[#111111] shadow-[8px_8px_0px_#111111] p-6 md:p-7 space-y-6 animate-slide-up">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 shrink-0 bg-[#FACC15] border-2 border-[#111111] flex items-center justify-center">
            <NoseIcon className="w-6 h-6 text-[#111111]" strokeWidth={2.2} />
          </div>
          <div>
            <p className="font-mono text-xs text-[#52524E]">
              {isYesterdayShabbat ? 'Yesterday · Shabbat / Chag' : 'Yesterday'}
              <span className="mx-1.5">·</span>
              {formatLongDate(yesterdayKey)}
            </p>
            <h2
              id="yesterday-checkin-title"
              className="text-2xl font-extrabold tracking-tight leading-tight mt-0.5"
            >
              {step === 'ask'
                ? 'No sneezes recorded yesterday'
                : 'Log yesterday’s sneezes?'}
            </h2>
          </div>
        </div>

        {step === 'ask' ? (
          <div className="space-y-5">
            <p className="text-sm text-[#52524E] leading-relaxed">
              Did you genuinely stay sneeze-free yesterday, or did you forget to record them?
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleDidNotSneeze}
                className="poster-btn min-h-[48px] px-4 bg-white text-[#111111] text-sm font-bold cursor-pointer"
              >
                Didn&apos;t sneeze
              </button>
              <button
                type="button"
                onClick={() => setStep('input')}
                className="poster-btn min-h-[48px] px-4 bg-[#E6392E] text-white text-sm font-extrabold cursor-pointer"
              >
                I forgot to log
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-[#52524E] leading-relaxed">
              Enter the total number of sneezes from yesterday, or just skip the day.
            </p>

            <div className="space-y-3">
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setCount((c) => Math.max(0, c - 1))}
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
                  aria-label="Yesterday sneeze count"
                  value={count}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '') {
                      setCount(0);
                      return;
                    }
                    const parsed = parseInt(val, 10);
                    if (!Number.isNaN(parsed)) {
                      setCount(Math.min(500, Math.max(0, parsed)));
                    }
                  }}
                  className="w-24 h-12 text-center font-mono text-2xl font-bold tabular-nums bg-white border-2 border-[#111111] focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={() => setCount((c) => Math.min(500, c + 1))}
                  aria-label="Increase count"
                  className="poster-btn min-h-[48px] min-w-[48px] bg-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 font-mono text-xs">
                {[3, 5, 10].map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => setCount((c) => Math.min(500, c + inc))}
                    className="min-h-[36px] px-3 border-2 border-[#111111] bg-white hover:bg-[#FACC15] font-bold cursor-pointer"
                  >
                    +{inc}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="text-xs font-semibold text-[#E6392E] border-2 border-[#E6392E] bg-white px-3 py-2">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={handleSkipDay}
                className="poster-btn min-h-[46px] px-4 bg-white text-[#111111] text-sm font-bold cursor-pointer"
              >
                Skip the day
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveCount()}
                className="poster-btn min-h-[46px] px-4 bg-[#111111] text-white text-sm font-extrabold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save count'}
              </button>
            </div>

            {!isYesterdayShabbat && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={handleOpenDetailed}
                  className="text-xs font-semibold text-[#52524E] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
                >
                  Log with triggers and intensity instead
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
