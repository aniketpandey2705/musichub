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
            className="fixed inset-0 z-[100] bg-nb-black/50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed left-1/2 top-1/2 z-[110] w-[calc(100vw-32px)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-nb-xl border-4 border-nb-black bg-nb-white shadow-nb-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            aria-describedby="dialog-description"
          >
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-nb border-3 border-nb-black shadow-nb bg-nb-black text-nb-white`}>
                  <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="mt-0.5 min-w-0 flex-1">
                  <h3 id="dialog-title" className="text-lg font-extrabold leading-tight text-nb-black">
                    {title}
                  </h3>
                  <p id="dialog-description" className="mt-2 text-sm font-bold text-nb-black leading-snug">
                    {description}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 border-t-4 border-nb-black bg-nb-white px-6 py-4">
              <button
                type="button"
                onClick={onCancel}
                disabled={isLoading}
                className="rounded-nb border-3 border-nb-black bg-nb-white px-4 py-2.5 text-sm font-bold text-nb-black shadow-nb transition-all hover:shadow-nb-lg btn-press focus:outline-none disabled:opacity-60"
              >
                {cancelText}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isLoading}
                className={`
                  flex items-center gap-2 rounded-nb border-3 border-nb-black px-4 py-2.5 text-sm font-extrabold
                  shadow-nb transition-all btn-press
                  hover:shadow-nb-lg focus:outline-none disabled:opacity-60
                  bg-nb-black text-nb-white
                `}
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {confirmText}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
