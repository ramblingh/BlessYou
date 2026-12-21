import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { formatLongDate, isSaturdayDateKey } from '../lib/stats';
import { useSneeze } from './SneezeProvider';

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
  initialDateKey?: string;
}

export function QuickLogModal({ open, onClose, initialDateKey }: QuickLogModalProps) {
  const { sneezes, shabbatDays, todayKey, holidayDates, setDayTotal } = useSneeze();
  const [dateKey, setDateKey] = useState<string>(todayKey);
  const [count, setCount] = useState<number>(0);

  const isSelectedShabbat = isSaturdayDateKey(dateKey) || holidayDates.includes(dateKey);

  const getCurrentTotalForDate = useMemo(
    () => (key: string) => {
      const reg = sneezes.filter((s) => s.dateKey === key).length;
      const shab = shabbatDays.find((d) => d.dateKey === key)?.count || 0;
      return reg + shab;
    },
    [sneezes, shabbatDays]
  );

  useEffect(() => {
    if (open) {
      const nextDate = initialDateKey && initialDateKey <= todayKey ? initialDateKey : todayKey;
      setDateKey(nextDate);
      setCount(getCurrentTotalForDate(nextDate));
    }
  }, [open, initialDateKey, todayKey, getCurrentTotalForDate]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDateChange = (next: string) => {
    if (!next) return;
    const safe = next <= todayKey ? next : todayKey;
    setDateKey(safe);
    setCount(getCurrentTotalForDate(safe));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clamped = Math.min(500, Math.max(0, Math.round(count)));
    setDayTotal(dateKey, clamped);
    onClose();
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
        onSubmit={handleSubmit}
        className="w-full md:max-w-md bg-[#F6F3EC] border-t-3 md:border-3 border-[#111111] md:shadow-[8px_8px_0px_#111111] animate-slide-up"
      >
        <div className="md:hidden pt-2.5 flex justify-center">
          <div className="w-10 h-1 bg-[#111111]/30" />
        </div>

        <div className="px-5 md:px-7 pt-4 md:pt-6 pb-4 flex items-start justify-between gap-4 border-b-2 border-[#111111]">
          <div>
            <p className="font-mono text-xs text-[#E6392E] font-semibold">
              {isSelectedShabbat ? 'Shabbat / Chag Day' : 'Daily Total'}
            </p>
            <h2 id="quick-log-title" className="text-2xl font-extrabold tracking-tight mt-0.5">
              Edit day total
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border-2 border-[#111111] bg-white hover:bg-[#FACC15] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 md:px-7 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D4CFC4]">
            <div>
              <label htmlFor="sneeze-date-input" className="block text-sm font-bold text-[#111111]">
                Day
              </label>
              <p className="text-xs text-[#52524E]">{formatLongDate(dateKey)}</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="sneeze-date-input"
                type="date"
                max={todayKey}
                value={dateKey}
                onChange={(e) => handleDateChange(e.target.value)}
                className="h-10 px-3 bg-white border-2 border-[#111111] font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
              {dateKey !== todayKey && (
                <button
                  type="button"
                  onClick={() => handleDateChange(todayKey)}
                  className="text-xs font-bold underline underline-offset-4 text-[#52524E] hover:text-[#111111] cursor-pointer whitespace-nowrap"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3 text-center">
            <p className="text-sm font-bold text-[#111111]">Total sneezes for this day</p>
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
                aria-label="Sneeze count"
                value={count}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === '') setCount(0);
                  else {
                    const p = parseInt(v, 10);
                    if (!Number.isNaN(p)) setCount(Math.min(500, Math.max(0, p)));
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
              {[0, 1, 3, 5, 10].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setCount(val)}
                  className={`min-h-[36px] px-3 border-2 border-[#111111] font-bold cursor-pointer ${
                    count === val ? 'bg-[#FACC15] text-[#111111]' : 'bg-white hover:bg-[#EFECE3]'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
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
            className="poster-btn min-h-[48px] px-7 bg-[#E6392E] text-white text-sm font-extrabold tracking-tight cursor-pointer"
          >
            Save total
          </button>
        </div>
      </form>
    </div>
  );
}
