import React, { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { dismissToast, toastStore } from '../../lib/toast';

export const Toaster: React.FC = () => {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get);
  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[80] flex flex-col items-center gap-2 lg:bottom-6"
    >
      <AnimatePresence>
        {toasts.map(({ id, kind, message }) => (
          <motion.div
            key={id}
            layout
            role={kind === 'error' ? 'alert' : 'status'}
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl p-4 text-sm shadow-xl ${
              kind === 'error' ? 'bg-rose-700 text-white' : 'bg-emerald-800 text-white'
            }`}
          >
            {kind === 'error' ? <AlertCircle className="size-5 shrink-0" /> : <CheckCircle2 className="size-5 shrink-0" />}
            <span className="flex-1 leading-snug">{message}</span>
            <button onClick={() => dismissToast(id)} aria-label="Dismiss" className="-m-1.5 rounded-full p-1.5 hover:bg-white/15">
              <X className="size-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
};
