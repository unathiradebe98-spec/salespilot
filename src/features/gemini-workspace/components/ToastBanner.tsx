import { AnimatePresence, motion } from "motion/react";
import type { ToastNotice } from "../types/crm";
import { TOAST_TRANSITION } from "../utils/motion";
import { AppIcon } from "./AppIcon";

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: ToastNotice | null;
  onDismiss: () => void;
}) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.message}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.97 }}
          transition={TOAST_TRANSITION}
          className="fixed bottom-5 right-5 z-50 max-w-md rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white shadow-xl flex items-center gap-3.5"
        >
          <span className="flex-1 leading-snug">{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                onDismiss();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AppIcon name="undo" size={13} />
              <span>{toast.undoLabel || "Undo"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <AppIcon name="close" size={15} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
