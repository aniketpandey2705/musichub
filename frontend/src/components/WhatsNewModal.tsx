import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useThemeStore } from '@/stores/themeStore'
import { useAuthStore } from '@/stores/authStore'
import { TOUR_STORAGE_KEY } from './OnboardingTour'

export const APP_VERSION = '0.1.3'
export const WHATS_NEW_STORAGE_KEY = 'audixel_whats_new_version'
export const WHATS_NEW_OPEN_EVENT = 'audixel:open-whats-new'

const HIGHLIGHTS = [
  {
    num: '01',
    title: 'Experience Studio & Glitch Mode',
    desc: 'Unified studio customizer with Pure Black, Art Gradient, Flowing Glass, and music-reactive Glitch Sketch backdrops across Experience, Depth, and Airplane modes.',
  },
  {
    num: '02',
    title: 'iMessage Chatbox & Comet Edge',
    desc: 'Single-line iPhone iMessage lyric bubbles with sequential chunk sending, subtle camera focus, and faster comet-arc edge light.',
  },
  {
    num: '03',
    title: 'Minimal Queue, Dissolve Art & Shortcuts',
    desc: 'Redesigned Up Next queue, center-outward radial artwork dissolve, snappy Play/Pause morph, minimal volume bar, and Ctrl + Left/Right track shortcuts.',
  },
]

export function WhatsNewModal() {
  const navigate = useNavigate()
  const isLight = useThemeStore((s) => s.theme === 'light')
  const user = useAuthStore((s) => s.user)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const handleOpen = () => setOpen(true)
    window.addEventListener(WHATS_NEW_OPEN_EVENT, handleOpen)
    return () => window.removeEventListener(WHATS_NEW_OPEN_EVENT, handleOpen)
  }, [])

  useEffect(() => {
    if (!user) return
    try {
      const seen = localStorage.getItem(WHATS_NEW_STORAGE_KEY)
      const tourDone = localStorage.getItem(TOUR_STORAGE_KEY) === 'true'
      if (seen !== APP_VERSION && tourDone) {
        const timer = window.setTimeout(() => setOpen(true), 600)
        return () => window.clearTimeout(timer)
      }
    } catch {}
  }, [user])

  const dismiss = () => {
    try {
      localStorage.setItem(WHATS_NEW_STORAGE_KEY, APP_VERSION)
    } catch {}
    setOpen(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ opacity: 0, x: 24, y: 8 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={{ opacity: 0, x: 24, y: 8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed bottom-24 right-5 z-[115] w-[360px] max-w-[calc(100vw-2.5rem)] rounded-2xl border p-5 shadow-2xl backdrop-blur-xl ${
            isLight
              ? 'bg-white/95 border-neutral-200 text-neutral-900'
              : 'bg-[#111115]/95 border-white/10 text-white'
          }`}
          role="dialog"
          aria-label={`What's new in Audixel v${APP_VERSION}`}
        >
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-accent">
                What&apos;s New · v{APP_VERSION}
              </span>
              <h2 className="text-lg font-black tracking-tight mt-0.5">
                Release Highlights
              </h2>
            </div>
            <button
              type="button"
              onClick={dismiss}
              className={`text-[11px] font-bold px-2 py-1 rounded-md transition-colors ${
                isLight ? 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900' : 'text-white/45 hover:bg-white/10 hover:text-white'
              }`}
            >
              Close
            </button>
          </div>

          <div
            className={`divide-y rounded-xl border mb-4 ${
              isLight
                ? 'border-neutral-200/80 divide-neutral-200/70 bg-neutral-50/70'
                : 'border-white/[0.07] divide-white/[0.06] bg-white/[0.02]'
            }`}
          >
            {HIGHLIGHTS.map((item) => (
              <div key={item.num} className="p-3 flex items-start gap-3">
                <span className="text-[10px] font-black tabular-nums text-accent pt-0.5">
                  {item.num}
                </span>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold">{item.title}</h3>
                  <p className={`text-[11px] leading-relaxed mt-0.5 ${isLight ? 'text-neutral-600' : 'text-white/55'}`}>
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  dismiss()
                  navigate('/guide')
                }}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                  isLight
                    ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'
                    : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/85'
                }`}
              >
                Open Guide
              </button>
              <button
                type="button"
                onClick={() => {
                  dismiss()
                  navigate('/legal?tab=safety')
                }}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  isLight ? 'text-neutral-500 hover:text-neutral-900' : 'text-white/45 hover:text-white'
                }`}
              >
                Data Safety
              </button>
            </div>
            <button
              type="button"
              onClick={dismiss}
              className="px-4 py-1.5 rounded-full bg-accent text-white text-[11px] font-bold hover:brightness-110 transition-all btn-press"
            >
              Got It
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
