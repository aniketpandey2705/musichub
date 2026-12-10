import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, Loader2 } from 'lucide-react'

interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  onConfirm: () => void
  onCancel: () => void
  isDanger?: boolean
  isLoading?: boolean
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  isDanger = true,
  isLoading = false,
}: ConfirmDialogProps) {
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={isLoading ? undefined : onCancel}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed left-1/2 top-1/2 z-[110] w-[calc(100vw-32px)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-glass-border bg-bg-sheet/95 backdrop-blur-2xl shadow-float"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            aria-describedby="dialog-description"
          >
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl border border-danger/30 bg-danger/15 text-danger shadow-subtle">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="mt-0.5 min-w-0 flex-1">
                  <h3 id="dialog-title" className="text-base font-extrabold leading-tight text-text-primary">
                    {title}
                  </h3>
                  <p id="dialog-description" className="mt-1.5 text-xs font-medium text-text-tertiary leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-glass-border bg-black/40 px-6 py-4">
              <button
                type="button"
                onClick={onCancel}
                disabled={isLoading}
                className="rounded-[8px] border border-glass-border bg-white/[0.04] px-4 py-2 text-xs font-semibold text-text-secondary transition-all hover:bg-white/10 hover:text-text-primary focus:outline-none disabled:opacity-60 btn-press"
              >
                {cancelText}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isLoading}
                className="flex items-center gap-2 rounded-[8px] bg-danger px-4 py-2 text-xs font-bold text-white shadow-subtle hover:scale-105 transition-all btn-press disabled:opacity-60"
              >
                {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {confirmText}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  )
}

