import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useToastStore } from '@/stores/toastStore'

const iconMap = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

export function Toasts() {
  const { toasts, dismissToast } = useToastStore()

  return (
    <div className="fixed right-3 top-3 z-[80] w-[calc(100vw-24px)] max-w-sm space-y-2">
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon = iconMap[toast.kind]
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              className="flex items-start gap-2 rounded-md border border-border-default bg-bg-elevated p-3 text-sm shadow-xl"
            >
              <Icon className={`mt-0.5 h-4 w-4 flex-shrink-0 ${toast.kind === 'error' ? 'text-danger' : toast.kind === 'success' ? 'text-success' : 'text-accent'}`} />
              <p className="min-w-0 flex-1 text-xs text-text-secondary">{toast.message}</p>
              <button onClick={() => dismissToast(toast.id)} className="text-text-tertiary hover:text-text-primary" aria-label="Dismiss notification">
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
