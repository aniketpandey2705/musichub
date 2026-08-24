import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useToastStore } from '@/stores/toastStore'

const iconMap = {
  success: CheckCircle2,
  error:   AlertCircle,
  info:    Info,
}

const kindStyles = {
  success: 'text-success border-success/30 bg-success/10',
  error:   'text-danger border-danger/30 bg-danger/10',
  info:    'text-accent border-accent/30 bg-accent/10',
}

export function Toasts() {
  const { toasts, dismissToast } = useToastStore()

  return (
    <div className="fixed right-4 top-4 z-[120] w-[calc(100vw-32px)] max-w-sm space-y-2.5">
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon = iconMap[toast.kind]
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={`flex items-center gap-3 rounded-2xl border bg-black/85 backdrop-blur-2xl p-3.5 shadow-float ${kindStyles[toast.kind]}`}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              <p className="min-w-0 flex-1 text-xs font-semibold text-text-primary leading-tight">{toast.message}</p>
              <button
                onClick={() => dismissToast(toast.id)}
                className="flex-shrink-0 rounded-full p-1 text-text-tertiary hover:bg-white/10 hover:text-text-primary transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

