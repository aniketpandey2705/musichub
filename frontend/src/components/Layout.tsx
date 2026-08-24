import { NavLink } from 'react-router-dom'
import { Disc3, Download, Heart, History, ListMusic, LogOut, Search, Settings } from 'lucide-react'
import { DownloadQueue } from './DownloadQueue'
import { DownloadModal } from './DownloadModal'
import { Player } from './Player'
import { Toasts } from './Toasts'
import { ServiceStatusBanner } from './ServiceStatusBanner'
import { useDownloadStore } from '@/stores/downloadStore'
import { useAuthStore } from '@/stores/authStore'

const navItems = [
  { to: '/',           label: 'Search',    icon: Search,    end: true  },
  { to: '/favorites',  label: 'Favorites', icon: Heart,     end: false },
  { to: '/playlists',  label: 'Playlists', icon: ListMusic, end: false },
  { to: '/downloads',  label: 'Downloads', icon: Download,  end: false },
  { to: '/history',    label: 'History',   icon: History,   end: false },
  { to: '/settings',   label: 'Settings',  icon: Settings,  end: false },
]

export function Layout({ children }: { children: React.ReactNode }) {
  const activeDownloads = useDownloadStore((s) => s.activeDownloads)
  const activeCount = Array.from(activeDownloads.values()).filter(
    (d) => d.status === 'downloading' || d.status === 'converting' || d.status === 'pending'
  ).length

  const { user, logout } = useAuthStore()

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-bg-base text-text-primary md:flex-row">
      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <aside className="flex flex-none border-b border-glass-border bg-black/90 backdrop-blur-xl md:w-60 md:flex-col md:border-b-0 md:border-r border-glass-border">
        {/* Branding */}
        <div className="flex flex-none items-center gap-3 px-5 py-5 border-b border-glass-border">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-accent-glow">
            <Disc3 className="h-6 w-6 animate-spin-slow" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="block text-base font-extrabold tracking-tight text-text-primary">
              MusicHub
            </span>
            <span className="hidden text-xs font-medium text-text-tertiary md:block">
              YouTube music player
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav
          className="flex flex-1 items-center gap-1.5 px-3 py-3 md:flex-col md:items-stretch md:gap-1.5 md:px-3 md:py-4"
          aria-label="Main navigation"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all duration-200 btn-press ${
                  isActive
                    ? 'bg-accent/15 text-accent border border-accent/30 shadow-accent-glow'
                    : 'text-text-secondary hover:bg-white/[0.06] hover:text-text-primary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={`h-5 w-5 flex-shrink-0 transition-colors ${
                      isActive ? 'text-accent' : 'text-text-tertiary group-hover:text-text-primary'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="flex-1">{item.label}</span>
                  {isActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-accent-glow" />
                  )}
                  {item.to === '/downloads' && activeCount > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-ink">
                      {activeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User footer */}
        <div className="hidden border-t border-glass-border p-3.5 md:flex md:flex-col md:gap-2">
          {user && (
            <div className="flex items-center justify-between rounded-xl bg-white/[0.04] border border-glass-border px-3 py-2.5">
              <span className="truncate text-xs font-medium text-text-secondary" title={user.email}>
                {user.email}
              </span>
              <button
                onClick={() => logout()}
                className="ml-2 flex-shrink-0 rounded-lg p-1.5 text-text-tertiary hover:bg-white/[0.1] hover:text-text-primary transition-colors btn-press"
                title="Log out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
          <p className="text-[11px] font-medium text-text-tertiary px-1 mt-1 text-center">Press Space to play/pause</p>
        </div>
      </aside>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-bg-base">
        <ServiceStatusBanner />
        <div className="flex-1 overflow-y-auto pb-[140px] md:pb-[96px]">
          {children}
        </div>
      </main>

      <DownloadQueue />
      <DownloadModal />
      <Player />
      <Toasts />
    </div>
  )
}

