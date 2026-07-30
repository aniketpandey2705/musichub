import { NavLink } from 'react-router-dom'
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
    <div className="flex h-screen flex-col overflow-hidden bg-nb-white text-nb-black md:flex-row">
      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <aside className="flex flex-none border-b-4 border-nb-black bg-nb-white md:w-56 md:flex-col md:border-b-0 md:border-r-4">
        {/* Branding */}
        <div className="flex flex-none items-center gap-3 px-4 py-5 md:border-b-4 md:border-nb-black">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-nb border-3 border-nb-black bg-accent text-nb-white shadow-nb">
            <Disc3 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="block text-base font-extrabold tracking-tight text-nb-black">
              MusicHub
            </span>
            <span className="hidden text-xs font-bold text-nb-black md:block">
              YouTube music player
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav
          className="flex flex-1 items-center gap-1 px-2 py-2 md:flex-col md:items-stretch md:gap-1 md:px-3 md:py-4"
          aria-label="Main navigation"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `group relative flex items-center gap-2.5 rounded-nb px-3 py-2.5 text-sm font-bold transition-all duration-150 btn-press ${
                  isActive
                    ? 'border-3 border-nb-black bg-accent text-nb-white shadow-nb'
                    : 'border-3 border-transparent text-nb-black hover:border-nb-black hover:bg-nb-white hover:shadow-nb'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={`h-5 w-5 flex-shrink-0 ${
                      isActive ? 'text-nb-white' : 'text-nb-black'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="flex-1">{item.label}</span>
                  {item.to === '/downloads' && activeCount > 0 && (
                    <span className="flex h-6 min-w-6 items-center justify-center rounded-nb border-3 border-nb-black bg-nb-black px-1 text-xs font-bold tabular-nums text-nb-white">
                      {activeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User footer */}
        <div className="hidden border-t-4 border-nb-black p-3 md:flex md:flex-col md:gap-2">
          {user && (
            <div className="flex items-center justify-between rounded-nb border-3 border-nb-black bg-nb-white px-3 py-2 shadow-nb">
              <span className="truncate text-xs font-bold text-nb-black" title={user.email}>
                {user.email}
              </span>
              <button
                onClick={() => logout()}
                className="ml-2 flex-shrink-0 rounded-nb border-3 border-nb-black p-1 text-nb-black hover:bg-nb-black hover:text-nb-white btn-press"
                title="Log out"
              >
                <span className="sr-only">Log out</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              </button>
            </div>
          )}
          <p className="text-xs font-bold text-nb-black px-1 mt-2">Space = play/pause</p>
        </div>
      </aside>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-nb-white">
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
