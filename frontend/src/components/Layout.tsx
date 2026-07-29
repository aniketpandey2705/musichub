import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Disc3, Download, Heart, History, ListMusic, Search, Settings } from 'lucide-react'
import { DownloadQueue } from './DownloadQueue'
import { DownloadModal } from './DownloadModal'
import { Player } from './Player'
import { Toasts } from './Toasts'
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
      <aside className="flex flex-none border-b border-border-subtle bg-bg-surface md:w-52 md:flex-col md:border-b-0 md:border-r">
        {/* Branding */}
        <div className="flex flex-none items-center gap-2.5 px-4 py-4 md:border-b md:border-border-subtle">
          <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-accent text-accent-ink shadow-card">
            <Disc3 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-semibold tracking-tight text-text-primary">
              MusicHub
            </span>
            <span className="hidden text-2xs text-text-tertiary md:block">
              YouTube music player
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav
          className="flex flex-1 items-center gap-0.5 px-2 py-1 md:flex-col md:items-stretch md:space-y-0.5 md:px-2 md:py-3"
          aria-label="Main navigation"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `group relative flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                  isActive
                    ? 'bg-bg-elevated font-medium text-text-primary shadow-card'
                    : 'text-text-secondary hover:bg-bg-elevated/60 hover:text-text-primary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.div
                      layoutId="nav-active"
                      className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent shadow-[0_0_8px_rgba(200,119,58,0.6)]"
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  <item.icon
                    className={`h-4 w-4 flex-shrink-0 transition-colors ${
                      isActive ? 'text-accent' : 'text-text-tertiary group-hover:text-text-secondary'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="flex-1">{item.label}</span>
                  {/* Badge for active downloads on the Downloads nav item */}
                  {item.to === '/downloads' && activeCount > 0 && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-2xs font-semibold tabular-nums text-accent-ink">
                      {activeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer hint & User Profile */}
        <div className="hidden border-t border-border-subtle p-3 md:flex md:flex-col md:gap-2">
          {user && (
            <div className="flex items-center justify-between rounded-md bg-bg-elevated/40 px-3 py-2">
              <span className="truncate text-xs font-medium text-text-secondary" title={user.email}>
                {user.email}
              </span>
              <button
                onClick={() => logout()}
                className="ml-2 flex-shrink-0 text-text-tertiary hover:text-text-primary transition-all active:scale-95"
                title="Log out"
              >
                <span className="sr-only">Log out</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
              </button>
            </div>
          )}
          <p className="text-2xs text-text-tertiary px-1">Press Space to play/pause</p>
        </div>
      </aside>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto pb-[132px] md:pb-[88px]">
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
