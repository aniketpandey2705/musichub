import { NavLink } from 'react-router-dom'
import { Disc3, Download, Heart, History, ListMusic, Search, Settings } from 'lucide-react'
import { DownloadQueue } from './DownloadQueue'
import { DownloadModal } from './DownloadModal'
import { Player } from './Player'
import { Toasts } from './Toasts'
import { useDownloadStore } from '@/stores/downloadStore'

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
                `group flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                  isActive
                    ? 'bg-bg-elevated font-medium text-text-primary shadow-card'
                    : 'text-text-secondary hover:bg-bg-elevated/60 hover:text-text-primary'
                }`
              }
            >
              {({ isActive }) => (
                <>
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

        {/* Footer hint */}
        <div className="hidden border-t border-border-subtle px-4 py-3 md:block">
          <p className="text-2xs text-text-tertiary">Press Space to play/pause</p>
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
