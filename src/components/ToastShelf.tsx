import { X } from 'lucide-react';
import { useSneeze } from './SneezeProvider';

export function ToastShelf() {
  const { toasts, dismissToast } = useSneeze();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-16 md:bottom-6 left-4 right-4 md:left-auto md:right-6 z-50 flex flex-col gap-2 md:w-80 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto border-2 border-[#111111] shadow-[4px_4px_0px_#111111] px-4 py-3 flex items-center justify-between gap-3 text-sm font-semibold animate-slide-up ${
            toast.tone === 'error'
              ? 'bg-[#E6392E] text-white'
              : toast.tone === 'success'
              ? 'bg-[#111111] text-white'
              : 'bg-white text-[#111111]'
          }`}
        >
          <span className="min-w-0">{toast.message}</span>
          <div className="flex items-center gap-2 shrink-0">
            {toast.undoAction && (
              <button
                type="button"
                onClick={() => {
                  toast.undoAction?.();
                  dismissToast(toast.id);
                }}
                className="underline underline-offset-2 text-[#FACC15] text-xs font-bold cursor-pointer"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
