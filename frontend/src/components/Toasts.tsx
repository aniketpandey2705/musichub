import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useToastStore } from '@/stores/toastStore'

const iconMap = {
  success: CheckCircle2,
  error:   AlertCircle,
  info:    Info,
}

const kindStyles = {
  success: 'border-l-8 border-l-nb-black',
  error:   'border-l-8 border-l-nb-black',
  info:    'border-l-8 border-l-accent',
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
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={`flex items-start gap-3 rounded-nb border-4 border-nb-black bg-nb-white p-3 shadow-nb ${kindStyles[toast.kind]}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 flex-shrink-0 text-nb-black`} />
              <p className="min-w-0 flex-1 text-sm font-bold text-nb-black">{toast.message}</p>
              <button
                onClick={() => dismissToast(toast.id)}
                className="flex-shrink-0 rounded-nb border-3 border-nb-black p-0.5 text-nb-black transition-all hover:bg-nb-black hover:text-nb-white btn-press"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
