import { useEffect } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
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
import { usePlayerStore } from '@/stores/playerStore'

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
  const navigate = useNavigate()
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'

      // Handle Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.code === 'KeyK')) {
        e.preventDefault()
        navigate('/search')
        setTimeout(() => {
          const searchInput = document.getElementById('search-input')
          if (searchInput) searchInput.focus()
        }, 50)
      } 
      // Handle forward slash '/'
      else if (e.key === '/' && !isInput) {
        e.preventDefault()
        navigate('/search')
        setTimeout(() => {
          const searchInput = document.getElementById('search-input')
          if (searchInput) searchInput.focus()
        }, 50)
      }
    }
    window.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true })
  }, [navigate])

  const activeDownloads = useDownloadStore((s) => s.activeDownloads)
  const activeCount = Array.from(activeDownloads.values()).filter(
    (d) => d.status === 'downloading' || d.status === 'converting' || d.status === 'pending'
  ).length

  const { user, logout } = useAuthStore()
  const isFullPlayerOpen = usePlayerStore((s) => s.isFullPlayerOpen)
  const isQueueOpen = usePlayerStore((s) => s.isQueueOpen)

  // Is any library sub-page active?
  const isLibrarySection = libraryItems.some(item => location.pathname.startsWith(item.to))

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-black text-text-primary">

      {/* ── Main area: sidebar + content ─────────────────────────────────── */}
      <div 
        className={`flex flex-1 min-h-0 bg-bg-base transition-[transform,opacity,border-radius,filter] duration-500 origin-top ease-[cubic-bezier(0.2,0.8,0.2,1)] ${isQueueOpen ? 'md:mr-[380px]' : ''}`}
        style={{
          transform: isFullPlayerOpen ? 'scale(0.92) translateY(2vh)' : 'scale(1) translateY(0)',
          borderRadius: isFullPlayerOpen ? '32px' : '0px',
          opacity: isFullPlayerOpen ? 0.3 : 1,
          filter: isFullPlayerOpen ? 'blur(16px)' : 'blur(0px)',
          pointerEvents: isFullPlayerOpen ? 'none' : 'auto',
          boxShadow: isFullPlayerOpen ? '0 20px 40px rgba(0,0,0,0.5)' : 'none',
        }}
      >

        {/* ── Sidebar (left) — professional premium redesign ─────── */}
        <aside
          className="
            flex flex-none flex-col bg-[#0a0a0a] backdrop-blur-xl
            border-r border-white/[0.08]
            w-16 md:w-[240px]
            z-30
            shadow-[4px_0_24px_rgba(0,0,0,0.5)]
          "
          style={{ minHeight: 0 }}
        >
          {/* Logo */}
          <div className="flex-none flex items-center gap-3 px-3 py-4 md:px-5 md:py-6 mb-2">
            <img src="/images/logo-1.png" alt="Logo" className="w-8 h-8 md:w-9 md:h-9 object-cover rounded-xl drop-shadow-sm p-1 bg-black border border-white/10" />
            <div className="hidden md:block min-w-0">
              <span className="block text-xl font-black tracking-tight text-white drop-shadow-md">MusicHub</span>
            </div>
          </div>

          {/* Navigation */}
          <nav
            className="flex flex-1 flex-col items-center gap-1 px-2 py-3 md:items-stretch md:px-0 md:py-4 overflow-y-auto"
            aria-label="Main navigation"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `group relative flex flex-col items-center justify-center gap-0.5 rounded-2xl p-2 transition-all duration-300 btn-press
                   md:flex-row md:gap-4 md:px-6 md:py-3.5 md:items-center md:mx-0 md:mb-0.5 md:rounded-none md:border-l-[3px]
                   ${isActive
                     ? 'text-white bg-white/[0.08] md:border-accent shadow-[inset_4px_0_0_0_transparent]'
                     : 'text-text-secondary hover:text-white hover:bg-white/[0.04] md:border-transparent'
                   }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="relative flex flex-col items-center">
                      <item.icon
                        className={`h-5 w-5 flex-shrink-0 transition-all duration-300 ${
                          isActive ? 'text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'text-text-tertiary group-hover:text-text-secondary'
                        }`}
                        aria-hidden="true"
                      />
                      {/* Active dot for mobile only now */}
                      {isActive && <span className="nav-dot md:hidden" />}
                    </div>
                    <span className={`hidden text-xs font-bold md:block flex-1 transition-colors ${isActive ? 'text-white' : ''}`}>
                      {item.label}
                    </span>
                    {/* Download badge */}
                    {item.to === '/library' && activeCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-black text-accent-ink shadow-accent-glow">
                        {activeCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}

            {/* Library sub-items — shown when in library section, desktop only */}
            {isLibrarySection && (
              <div className="hidden md:flex flex-col gap-0.5 mt-1">
                {libraryItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all duration-300 btn-press md:rounded-none md:px-12 md:py-3 md:border-l-[3px] ${
                        isActive
                          ? 'text-white bg-white/[0.06] md:border-accent'
                          : 'text-text-secondary hover:text-white hover:bg-white/[0.03] md:border-transparent'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={`h-4 w-4 flex-shrink-0 transition-colors ${isActive ? 'text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.5)]' : 'text-text-tertiary'}`} />
                        {item.label}
                        {item.to === '/downloads' && activeCount > 0 && (
                          <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-black text-accent-ink shadow-sm">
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

        </aside>

        {/* ── Main content ──────────────────────────────────────────────── */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-bg-base">
          <ServiceStatusBanner />
          <div 
            className="flex-1 min-h-0 relative flex flex-col"
            style={{ 
              maskImage: 'linear-gradient(to bottom, transparent, black 16px, black calc(100% - 96px), transparent calc(100% - 72px), transparent)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 16px, black calc(100% - 96px), transparent calc(100% - 72px), transparent)'
            }}
          >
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
