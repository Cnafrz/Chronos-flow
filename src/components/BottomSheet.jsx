import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

export default function BottomSheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={title || "Panel"}
        >
          {/* Backdrop scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
            aria-hidden="true"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Spring Drag-to-Close Sheet */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 280, damping: 29, mass: 0.85 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.06, bottom: 0.65 }}
            onDragEnd={(_, info) => {
              if (info.velocity.y > 420 || info.offset.y > 110) {
                onClose?.();
              }
            }}
            className="cf-glass relative z-10 w-full rounded-t-[26px] rounded-b-none border-b-0 px-4 pt-2.5 shadow-[0_-20px_50px_-15px_rgba(0,0,0,0.65)]"
            style={{
              paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
            }}
          >
            {/* Grabber */}
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 dark:bg-white/25" aria-hidden="true" />

            {title && (
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <h2 className="font-heading text-[15px] font-semibold text-foreground">{title}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-muted-foreground hover:text-foreground active:scale-[0.94] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
