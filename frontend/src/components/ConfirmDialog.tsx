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
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={isLoading ? undefined : onCancel}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed left-1/2 top-1/2 z-[110] w-[calc(100vw-32px)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg border border-border-default bg-bg-elevated shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            aria-describedby="dialog-description"
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${isDanger ? 'bg-danger/10 text-danger' : 'bg-accent/10 text-accent'}`}>
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="mt-0.5 min-w-0 flex-1">
                  <h3 id="dialog-title" className="text-base font-semibold leading-tight text-text-primary">
                    {title}
                  </h3>
                  <p id="dialog-description" className="mt-2 text-sm text-text-secondary leading-snug">
                    {description}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-border-subtle bg-bg-surface px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={onCancel}
                disabled={isLoading}
                className="rounded px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-60"
              >
                {cancelText}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isLoading}
                className={`flex items-center gap-2 rounded px-4 py-2 text-sm font-medium transition-all active:scale-95 focus:outline-none focus-visible:ring-2 disabled:opacity-60 disabled:active:scale-100 ${
                  isDanger
                    ? 'bg-danger text-white hover:bg-danger/90 focus-visible:ring-danger'
                    : 'bg-accent text-accent-ink hover:bg-accent-hover focus-visible:ring-accent/60'
                }`}
              >
                {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {confirmText}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
