import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useToastStore } from '@/stores/toastStore'
import { useThemeStore } from '@/stores/themeStore'
import { LiquidGlassSurface } from './LiquidGlassButton'

const iconMap = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

const iconStyles = {
  success: 'text-emerald-400 bg-emerald-400/15',
  error: 'text-[#FF2D55] bg-[#FF2D55]/15',
  info: 'text-accent bg-accent/15',
}

export function Toasts() {
  const { toasts, dismissToast } = useToastStore()
  const isLight = useThemeStore((s) => s.theme === 'light')

  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[140] w-[calc(100vw-32px)] max-w-[400px] flex flex-col items-center gap-2.5 pointer-events-none">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const Icon = iconMap[toast.kind]
          return (
            <motion.div
              layout="position"
              key={toast.id}
              initial={{ opacity: 0, y: -12, scaleX: 0.48, scaleY: 0.58, filter: 'blur(14px)' }}
              animate={{ opacity: 1, y: 0, scaleX: 1, scaleY: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -16, scaleX: 0.75, scaleY: 0.75, filter: 'blur(10px)', transition: { duration: 0.18 } }}
              transition={{
                layout: { type: 'spring', stiffness: 440, damping: 28, mass: 0.7 },
                type: 'spring',
                stiffness: 340,
                damping: 22,
                mass: 0.78,
              }}
              style={{ transformOrigin: 'center top' }}
              className="relative w-full pointer-events-auto"
            >
              {/* Concentric Liquid Ripple Rings forming from behind */}
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0.45, scaleY: 0.5, opacity: 0.75 }}
                animate={{ scaleX: 1.18, scaleY: 1.7, opacity: 0 }}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-0 rounded-[22px]"
                style={{
                  border: isLight
                    ? '1.5px solid rgba(255,255,255,0.85)'
                    : '1.5px solid rgba(255,255,255,0.38)',
                  boxShadow: isLight
                    ? '0 0 24px rgba(255,255,255,0.5)'
                    : '0 0 24px rgba(255,255,255,0.18)',
                }}
              />
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0.55, scaleY: 0.6, opacity: 0.55 }}
                animate={{ scaleX: 1.3, scaleY: 2.0, opacity: 0 }}
                transition={{ duration: 0.9, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-0 rounded-[24px]"
                style={{
                  border: isLight
                    ? '1px solid rgba(255,255,255,0.6)'
                    : '1px solid rgba(255,255,255,0.22)',
                }}
              />

              <LiquidGlassSurface
                radius={20}
                blur={22}
                className="w-full px-3.5 py-2.5 flex items-center gap-3"
                style={{
                  background: isLight
                    ? 'linear-gradient(135deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.64) 100%)'
                    : 'linear-gradient(135deg, rgba(24,24,28,0.74) 0%, rgba(12,12,15,0.64) 100%)',
                }}
              >
                {/* Liquid Glass Specular Sheen Sweep */}
                <motion.span
                  aria-hidden="true"
                  initial={{ x: '-120%', opacity: 0.7 }}
                  animate={{ x: '220%', opacity: 0 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12"
                  style={{
                    background: isLight
                      ? 'linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)'
                      : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent)',
                  }}
                />
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${iconStyles[toast.kind]}`}>
                  <Icon className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-[13px] font-semibold leading-tight ${
                      isLight ? 'text-neutral-900' : 'text-[#ffffff]'
                    }`}
                  >
                    {toast.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors focus:outline-none ${
                    isLight
                      ? 'text-neutral-500 hover:bg-black/10 hover:text-neutral-900'
                      : 'text-white/50 hover:bg-white/10 hover:text-[#ffffff]'
                  }`}
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </LiquidGlassSurface>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
