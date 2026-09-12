import { NavLink, useLocation } from 'react-router-dom'
import {
  Disc3, Download, Heart, History, ListMusic, LogOut, Settings, Home, Search,
} from 'lucide-react'
import { DownloadQueue } from './DownloadQueue'
import { DownloadModal } from './DownloadModal'
import { Player } from './Player'
import { Toasts } from './Toasts'
import { ServiceStatusBanner } from './ServiceStatusBanner'
import { useDownloadStore } from '@/stores/downloadStore'
import { useAuthStore } from '@/stores/authStore'

/** Bottom tab items — same 4 tabs as mobile navigation */
const navItems = [
  { to: '/',          label: 'Home',     icon: Home,      end: true  },
  { to: '/search',    label: 'Search',   icon: Search,    end: false },
  { to: '/library',   label: 'Library',  icon: ListMusic, end: false },
  { to: '/settings',  label: 'Settings', icon: Settings,  end: false },
]

/** Sub-pages shown in sidebar under Library */
const libraryItems = [
  { to: '/favorites',  label: 'Liked Songs',  icon: Heart    },
  { to: '/playlists',  label: 'Playlists',    icon: ListMusic},
  { to: '/downloads',  label: 'Downloads',    icon: Download },
  { to: '/history',    label: 'History',      icon: History  },
]

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const activeDownloads = useDownloadStore((s) => s.activeDownloads)
  const activeCount = Array.from(activeDownloads.values()).filter(
    (d) => d.status === 'downloading' || d.status === 'converting' || d.status === 'pending'
  ).length

  const { user, logout } = useAuthStore()

  // Is any library sub-page active?
  const isLibrarySection = libraryItems.some(item => location.pathname.startsWith(item.to))

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-bg-base text-text-primary">

      {/* ── Main area: sidebar + content ─────────────────────────────────── */}
      <div className="flex flex-1 min-h-0">

        {/* ── Sidebar (left) — adapts the mobile tab bar vertically ─────── */}
        <aside
          className="
            flex flex-none flex-col bg-black
            border-r border-glass-border
            w-16 md:w-[220px]
            z-30
          "
          style={{ minHeight: 0 }}
        >
          {/* Logo */}
          <div className="flex-none flex items-center gap-3 px-3 py-4 md:px-5 md:py-5 border-b border-glass-border">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-accent-glow">
              <Disc3 className="h-5 w-5 animate-spin-slow" aria-hidden="true" />
            </div>
            <div className="hidden md:block min-w-0">
              <span className="block text-[15px] font-extrabold tracking-tight text-text-primary">MusicHub</span>
              <span className="block text-[11px] font-medium text-text-tertiary">YouTube music player</span>
            </div>
          </div>

          {/* Navigation — matches mobile tab bar icons + labels */}
          <nav
            className="flex flex-1 flex-col items-center gap-1 px-2 py-3 md:items-stretch md:px-3 md:py-4 overflow-y-auto"
            aria-label="Main navigation"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `group relative flex flex-col items-center justify-center gap-0.5 rounded-xl p-2 transition-all duration-200 btn-press
                   md:flex-row md:gap-3 md:px-3 md:py-3 md:items-center
                   ${isActive
                     ? 'text-accent'
                     : 'text-text-tertiary hover:text-text-primary hover:bg-white/[0.05]'
                   }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="relative flex flex-col items-center">
                      <item.icon
                        className={`h-6 w-6 flex-shrink-0 transition-all duration-200 ${
                          isActive ? 'text-accent icon-glow' : 'text-text-tertiary group-hover:text-text-primary'
                        }`}
                        aria-hidden="true"
                      />
                      {/* Active dot — exactly like mobile activeDot */}
                      {isActive && <span className="nav-dot" />}
                    </div>
                    <span className={`hidden text-[11px] font-semibold md:block flex-1 ${isActive ? 'text-accent' : ''}`}>
                      {item.label}
                    </span>
                    {/* Download badge */}
                    {item.to === '/library' && activeCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-ink">
                        {activeCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}

            {/* Library sub-items — shown when in library section, desktop only */}
            {isLibrarySection && (
              <div className="hidden md:flex flex-col gap-0.5 mt-1 pl-4 border-l border-glass-border ml-3">
                {libraryItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all duration-150 btn-press ${
                        isActive
                          ? 'text-accent bg-accent/10'
                          : 'text-text-tertiary hover:text-text-primary hover:bg-white/[0.05]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={`h-3.5 w-3.5 flex-shrink-0 ${isActive ? 'text-accent' : ''}`} />
                        {item.label}
                        {item.to === '/downloads' && activeCount > 0 && (
                          <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-ink">
                            {activeCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </nav>

          {/* User footer — desktop only */}
          {user && (
            <div className="hidden md:flex flex-none border-t border-glass-border p-3">
              <div className="flex items-center justify-between w-full rounded-xl bg-white/[0.04] border border-glass-border px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-text-primary">{user.email?.split('@')[0]}</p>
                  <p className="truncate text-[10px] font-medium text-text-tertiary">{user.email}</p>
                </div>
                <button
                  onClick={() => logout()}
                  className="ml-2 flex-shrink-0 circle-btn !w-8 !h-8 btn-press"
                  title="Log out"
                  aria-label="Log out"
                >
                  <LogOut className="h-3.5 w-3.5 text-text-tertiary" />
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* ── Main content ──────────────────────────────────────────────── */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-bg-base">
          <ServiceStatusBanner />
          {/* Padding bottom accounts for the bottom player bar */}
          <div className="flex-1 overflow-y-auto pb-[84px]">
            {children}
          </div>
        </main>
      </div>

      {/* ── Overlays & Player ─────────────────────────────────────────────── */}
      <DownloadQueue />
      <DownloadModal />
      <Player />
      <Toasts />
    </div>
  )
}
