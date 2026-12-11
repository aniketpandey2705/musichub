import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useThemeStore } from '@/stores/themeStore'

export const TOUR_STORAGE_KEY = 'audixel_tour_done'
export const TOUR_REPLAY_EVENT = 'audixel:replay-tour'

const TOUR_STEPS = [
  {
    title: 'Welcome to Audixel v0.1.1',
    body: 'Browse Home for daily picks, press Ctrl + K or / anytime to search Songs, Artists, Albums, and Top Charts, and save albums straight to your playlists.',
    highlights: ['Ctrl + K / / Search', 'Artists & Albums', 'Top Charts'],
  },
  {
    title: 'Depth, Airplane & Experience Modes',
    body: 'Click or scroll up on the MiniPlayer to open the Full Player. Press L for Lyrics and E for fullscreen — switch between Experience, Aura, Depth (glass refraction), and Airplane (3D flight).',
    highlights: ['L — Lyrics', 'E — Fullscreen', 'Depth & Airplane'],
  },
  {
    title: 'Right-Click Song Menu',
    body: 'Right-click any song card or row to queue with Play Next or Add to Queue, toggle Like, or hover Download and Add to Playlist.',
    highlights: ['Right-Click Song', 'Queue & Playlist'],
  },
  {
    title: 'Floating Minimize Player',
    body: 'Minimize the desktop window to reveal the compact pill at top-center. Drag it anywhere, click the cover or title to expand, and click the background to collapse.',
    highlights: ['Minimize Window', 'Click to Expand / Collapse'],
  },
  {
    title: 'Settings, Cookies & Low RAM Mode',
    body: 'Control playback with Space, N / P, ← / →, and ↑ / ↓. Visit Settings to connect YouTube Account Cookies for age-restricted tracks or enable Low RAM Mode.',
    highlights: ['YouTube Cookies', 'Low RAM Mode', 'Data Safety'],
  },
]

export function OnboardingTour() {
  const isLight = useThemeStore((s) => s.theme === 'light')
  const [isOpen, setIsOpen] = useState(false)
  const [step, setStep] = useState(0)

  useEffect(() => {
    try {
      if (localStorage.getItem(TOUR_STORAGE_KEY) !== 'true') {
        setIsOpen(true)
      }
    } catch {
      // Ignore storage errors
    }

    const onReplay = () => {
      setStep(0)
      setIsOpen(true)
    }
    window.addEventListener(TOUR_REPLAY_EVENT, onReplay)
    return () => window.removeEventListener(TOUR_REPLAY_EVENT, onReplay)
  }, [])

  const finishTour = () => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, 'true')
    } catch {
      // Ignore storage errors
    }
    setIsOpen(false)
  }

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishTour()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  const current = TOUR_STEPS[step]
  const isLast = step === TOUR_STEPS.length - 1
  const stepLabel = `${String(step + 1).padStart(2, '0')} / ${String(TOUR_STEPS.length).padStart(2, '0')}`

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
          <motion.div
            key="tour-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={finishTour}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />

          <motion.div
            key="tour-card"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={`relative z-10 w-full max-w-md rounded-[20px] border p-6 md:p-7 shadow-2xl space-y-5 ${
              isLight
                ? 'bg-[#ffffff] border-neutral-200'
                : 'bg-[#0c0c0e] border-white/[0.10]'
            }`}
            role="dialog"
            aria-modal="true"
            aria-label="App Tour"
          >
            {/* Top Row */}
            <div className="flex items-center justify-between">
              <span
                className={`text-[11px] font-bold tracking-[0.16em] tabular-nums ${
                  isLight ? 'text-neutral-400' : 'text-white/45'
                }`}
              >
                {stepLabel}
              </span>
              <button
                type="button"
                onClick={finishTour}
                className={`text-xs font-semibold transition-colors ${
                  isLight
                    ? 'text-neutral-500 hover:text-neutral-900'
                    : 'text-white/50 hover:text-[#ffffff]'
                }`}
              >
                Skip tour
              </button>
            </div>

            {/* Content */}
            <div className="space-y-2.5">
              <h2
                className={`text-xl font-bold tracking-tight ${
                  isLight ? 'text-neutral-900' : 'text-[#ffffff]'
                }`}
              >
                {current.title}
              </h2>
              <p
                className={`text-[13px] leading-relaxed ${
                  isLight ? 'text-neutral-600' : 'text-white/65'
                }`}
              >
                {current.body}
              </p>
            </div>

            {/* Highlights */}
            <div className="flex flex-wrap gap-1.5">
              {current.highlights.map((item) => (
                <span
                  key={item}
                  className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border ${
                    isLight
                      ? 'bg-neutral-50 border-neutral-200 text-neutral-700'
                      : 'bg-white/[0.04] border-white/[0.08] text-white/80'
                  }`}
                >
                  {item}
                </span>
              ))}
            </div>

            {/* Footer */}
            <div
              className={`pt-4 border-t flex items-center justify-between ${
                isLight ? 'border-neutral-200/80' : 'border-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {TOUR_STEPS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setStep(idx)}
                    aria-label={`Go to step ${idx + 1}`}
                    className={`h-1 rounded-full transition-all ${
                      idx === step
                        ? 'w-5 bg-[#FF2D55]'
                        : isLight
                          ? 'w-1.5 bg-neutral-300 hover:bg-neutral-400'
                          : 'w-1.5 bg-white/20 hover:bg-white/40'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                    className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                      isLight
                        ? 'bg-[#ffffff] border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                        : 'bg-transparent border-white/10 text-white/75 hover:bg-white/[0.06] hover:text-[#ffffff]'
                    }`}
                  >
                    Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => (isLast ? finishTour() : setStep((s) => s + 1))}
                  className="px-4 py-2 rounded-[10px] bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-xs font-bold text-[#ffffff] transition-colors"
                >
                  {isLast ? 'Get Started' : 'Next'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
