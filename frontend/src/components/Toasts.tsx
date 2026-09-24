import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useToastStore } from '@/stores/toastStore'

const iconMap = {
  success: CheckCircle2,
  error:   AlertCircle,
  info:    Info,
}

const kindStyles = {
  success: 'text-green-400 bg-green-400/10 border-green-400/20 shadow-[0_4px_20px_-4px_rgba(74,222,128,0.2)]',
  error:   'text-[#FF2D55] bg-[#FF2D55]/10 border-[#FF2D55]/20 shadow-[0_4px_20px_-4px_rgba(255,45,85,0.2)]',
  info:    'text-white bg-white/10 border-white/10 shadow-[0_4px_20px_-4px_rgba(255,255,255,0.1)]',
}

export function Toasts() {
  const { toasts, dismissToast } = useToastStore()

  return (
    <div className="fixed bottom-6 right-6 z-[120] w-[calc(100vw-48px)] max-w-[380px] space-y-3 pointer-events-none flex flex-col-reverse justify-end">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const Icon = iconMap[toast.kind]
          return (
            <motion.div
              layout
              key={toast.id}
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
              transition={{ 
                type: 'spring',
                stiffness: 400,
                damping: 25,
                mass: 0.8
              }}
              className={`pointer-events-auto flex items-center gap-3.5 rounded-2xl border bg-black/60 backdrop-blur-3xl p-4 ${kindStyles[toast.kind]}`}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/40 shadow-inner">
                <Icon className="h-4 w-4" />
              </div>
              
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-white leading-tight">
                  {toast.message}
                </p>
              </div>

              <button
                onClick={() => dismissToast(toast.id)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white transition-colors focus:outline-none"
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

