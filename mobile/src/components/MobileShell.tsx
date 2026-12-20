import { NavLink } from 'react-router-dom'
import { Home, Search, Library, Settings } from 'lucide-react'
import { MiniPlayer } from './MiniPlayer'
import { FullPlayer } from './FullPlayer'
import { useToastStore } from '../stores/toastStore'
import { usePlayerStore } from '../stores/playerStore'

const TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/search', label: 'Discover', icon: Search, end: false },
  { to: '/library', label: 'Library', icon: Library, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
]

export function MobileShell({ children }: { children: React.ReactNode }) {
  const toasts = useToastStore((s) => s.toasts)
  const hasTrack = usePlayerStore((s) => s.currentIndex >= 0 && s.queue.length > 0)

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <main className={`flex-1 ${hasTrack ? 'pb-36' : 'pb-20'}`}>{children}</main>

      <MiniPlayer />
      <FullPlayer />

      {/* Bottom Tab Bar */}
      <nav
        aria-label="Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-30 h-16 bg-black/90 backdrop-blur-xl border-t border-white/[0.08] flex items-center justify-around px-2 pb-[env(safe-area-inset-bottom)]"
      >
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 px-4 py-1.5 rounded-full transition-colors ${
                isActive ? 'text-accent' : 'text-white/45 hover:text-white/80'
              }`
            }
          >
            <t.icon className="h-5 w-5" />
            <span className="text-[10px] font-semibold">{t.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Toasts */}
      <div className="fixed top-4 inset-x-4 z-50 flex flex-col items-center gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2 rounded-full text-xs font-bold shadow-xl backdrop-blur-md border ${
              t.type === 'error'
                ? 'bg-red-500/90 border-red-400 text-white'
                : t.type === 'success'
                  ? 'bg-emerald-500/90 border-emerald-400 text-black'
                  : 'bg-white/90 border-white text-black'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  )
}
