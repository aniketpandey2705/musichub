import { useEffect } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Disc3, Download, Heart, History, ListMusic, LogOut, Settings, Home, Search,
  Radio, Mic2, Music2, Star, Grid, ExternalLink, ChevronDown, BookOpen
} from 'lucide-react'
import { DownloadQueue } from './DownloadQueue'
import { DownloadModal } from './DownloadModal'
import { SongContextMenu } from './SongContextMenu'
import { OnboardingTour } from './OnboardingTour'
import { WhatsNewModal } from './WhatsNewModal'
import { Player } from './Player'
import { Toasts } from './Toasts'
import { ServiceStatusBanner } from './ServiceStatusBanner'
import { useDownloadStore } from '@/stores/downloadStore'
import { useAuthStore } from '@/stores/authStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useSidebarStore } from '@/stores/sidebarStore'
import { getPlaylists } from '@/api/playlists'
import audixelLogo from '@/assets/audixel-geometric-logo.svg'

const navItems = [
  { to: '/',          label: 'Home',     icon: Home,      end: true  },
  { to: '/search',    label: 'Search',   icon: Search,    end: false },
  { to: '/library',   label: 'Library',  icon: ListMusic, end: false },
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
  const activeTrack = usePlayerStore((s) => s.activeTrack)
  const isFullPlayerOpen = usePlayerStore((s) => s.isFullPlayerOpen)
  const isQueueOpen = usePlayerStore((s) => s.isQueueOpen)
  const showFullPlayerBlur = isFullPlayerOpen && !!activeTrack

  const { data: userPlaylists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: getPlaylists,
    staleTime: 30_000,
  })

  const pinnedPlaylistIds = useSidebarStore((s) => s.pinnedPlaylistIds)
  const pinnedPlaylists = userPlaylists.filter((pl) => pinnedPlaylistIds.includes(pl.id))

  // Is any library sub-page active?
  const isLibrarySection = libraryItems.some(item => location.pathname.startsWith(item.to))

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-black text-text-primary">
      {/* ── Drag Region (for Frameless Electron Window) ────────────────── */}
      <div 
        className="fixed top-0 left-0 right-0 h-8 z-20" 
        style={{ WebkitAppRegion: 'drag' } as any} 
      />

      {/* ── Main area: sidebar + content ─────────────────────────────────── */}
      <div 
        className="flex flex-1 min-h-0 bg-bg-base transition-[transform,opacity,border-radius,filter] duration-500 origin-top ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{
          transform: showFullPlayerBlur ? 'scale(0.92) translateY(2vh)' : 'scale(1) translateY(0)',
          borderRadius: showFullPlayerBlur ? '32px' : '0px',
          opacity: showFullPlayerBlur ? 0.3 : 1,
          filter: showFullPlayerBlur ? 'blur(16px)' : 'blur(0px)',
          pointerEvents: showFullPlayerBlur ? 'none' : 'auto',
          boxShadow: showFullPlayerBlur ? 'var(--shadow-queue)' : 'none',
        }}
      >

        {/* ── Sidebar (left) — professional premium redesign ─────── */}
        <aside
          className="
            flex flex-none flex-col bg-transparent
            border-r border-glass-border
            w-16 md:w-[240px]
            z-30
          "
          style={{ minHeight: 0 }}
        >
          {/* Logo / Drag Region */}
          <div 
            className="flex-none flex items-center gap-3 px-3 py-4 md:px-5 md:py-6 mb-2"
            style={{ WebkitAppRegion: 'drag' } as any}
          >
            <img 
              src={audixelLogo} 
              alt="Audixel" 
              className="w-8 h-8 md:w-9 md:h-9 object-contain rounded-xl drop-shadow-sm shadow-sm" 
              style={{ WebkitAppRegion: 'no-drag' } as any}
            />
            <div className="hidden md:flex items-center gap-2 min-w-0">
              <span className="text-xl font-black tracking-tight text-white drop-shadow-md">Audixel</span>
              <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] text-[9px] font-bold uppercase tracking-wider text-white/45">
                0.1.1
              </span>
            </div>
          </div>

          {/* Navigation Container */}
          <nav className="flex flex-1 flex-col overflow-y-auto" aria-label="Main navigation">
            
            {/* 1. Mobile-only Navigation (Bottom-tab style on left for very small screens) */}
            <div className="flex md:hidden flex-1 flex-col items-center gap-1 px-2 py-3">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `group relative flex flex-col items-center justify-center gap-0.5 rounded-2xl p-2 transition-all duration-300 btn-press
                     ${isActive ? 'text-white bg-white/[0.08]' : 'text-text-secondary hover:text-white hover:bg-white/[0.04]'}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="relative flex flex-col items-center">
                        <item.icon className={`h-5 w-5 flex-shrink-0 transition-all duration-300 ${isActive ? 'text-white' : 'text-text-tertiary'}`} />
                        {isActive && <span className="nav-dot" />}
                      </div>
                    </>
                  )}
                </NavLink>
              ))}
            </div>

            {/* 2. Desktop Navigation (Audixel Studio) */}
            <div className="hidden md:flex flex-col flex-1 pb-6 gap-5 mt-1">
              
              {/* Search Box */}
              <div className="px-4">
                <div 
                  className="flex items-center justify-between gap-2 bg-white/[0.04] hover:bg-white/[0.08] rounded-[10px] px-3 py-2 border border-white/[0.06] transition-all cursor-text"
                  onClick={() => {
                    navigate('/search')
                    setTimeout(() => document.getElementById('search-input')?.focus(), 50)
                  }}
                >
                  <div className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 text-white/45" />
                    <span className="text-[13px] text-white/45 font-medium">Search</span>
                  </div>
                  <kbd className="text-[10px] font-bold text-white/30 px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">
                    Ctrl K
                  </kbd>
                </div>
              </div>

              {/* Main Nav */}
              <div className="flex flex-col gap-0.5">
                <NavLink to="/" end className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2.5 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <Home className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-semibold">Home</span>
                    </>
                  )}
                </NavLink>
                <NavLink to="/search" className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2.5 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <Grid className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-semibold">Discover</span>
                    </>
                  )}
                </NavLink>
                <NavLink to="/library" className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2.5 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <Radio className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-semibold">Library</span>
                    </>
                  )}
                </NavLink>
              </div>

              {/* Your Library Section */}
              <div className="flex flex-col gap-0.5">
                <h3 className="px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35 mb-1.5">Your Library</h3>
                <NavLink to="/history" className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <History className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-medium">Play History</span>
                    </>
                  )}
                </NavLink>
                <NavLink to="/top-artists" className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <Mic2 className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-medium">Top Artists</span>
                    </>
                  )}
                </NavLink>
                <NavLink to="/made-for-you" className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <Star className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-medium">Made for You</span>
                    </>
                  )}
                </NavLink>
              </div>

              {/* Collections Section */}
              <div className="flex flex-col gap-0.5">
                <h3 className="px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35 mb-1.5">Collections</h3>
                <NavLink to="/playlists" className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <ListMusic className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-medium">All Playlists</span>
                    </>
                  )}
                </NavLink>
                <NavLink to="/favorites" className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <Heart className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-medium">Liked Songs</span>
                    </>
                  )}
                </NavLink>
                <NavLink to="/downloads" className={({ isActive }) => `group flex items-center gap-2.5 px-5 py-2 transition-all btn-press ${isActive ? 'bg-accent/15 text-white' : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <Download className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-medium flex-1">Downloads</span>
                      {activeCount > 0 && (
                        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-black text-accent-ink">{activeCount}</span>
                      )}
                    </>
                  )}
                </NavLink>

                {/* User's pinned playlists */}
                {pinnedPlaylists.length > 0 && (
                  <>
                    {pinnedPlaylists.map((pl) => (
                      <NavLink
                        key={pl.id}
                        to={`/playlists?active=${pl.id}`}
                        className={({ isActive }) =>
                          `group flex items-center gap-2.5 px-5 py-2 transition-all btn-press ${
                            isActive && location.search.includes(pl.id)
                              ? 'bg-accent/15 text-white'
                              : 'text-text-secondary hover:bg-white/[0.04] hover:text-white'
                          }`
                        }
                      >
                        {({ isActive }) => {
                          const active = isActive && location.search.includes(pl.id)
                          return (
                            <>
                              <ListMusic className={`h-[17px] w-[17px] flex-shrink-0 transition-colors ${active ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                              <span className="text-[13px] font-medium truncate flex-1">{pl.title}</span>
                            </>
                          )
                        }}
                      </NavLink>
                    ))}
                  </>
                )}
              </div>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Bottom Actions */}
              <div className="flex flex-col gap-0.5 pt-4 border-t border-white/[0.08]">
                <NavLink
                  to="/guide"
                  className={({ isActive }) =>
                    `group flex items-center gap-2.5 px-5 py-2 transition-all btn-press ${
                      isActive ? 'bg-accent/15 text-white' : 'text-text-tertiary hover:bg-white/[0.04] hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <BookOpen className={`h-[17px] w-[17px] transition-colors ${isActive ? 'text-accent' : 'text-white/40 group-hover:text-white/80'}`} />
                      <span className="text-[13px] font-medium">App Guide</span>
                    </>
                  )}
                </NavLink>
                <div className="group flex items-center gap-2.5 px-5 py-2 transition-colors btn-press text-text-tertiary hover:bg-white/[0.04] hover:text-white cursor-pointer" onClick={() => window.open('https://github.com/aniketpandey2705/musichub', '_blank')}>
                  <ExternalLink className="h-[17px] w-[17px] text-white/40 group-hover:text-white/80 transition-colors" />
                  <span className="text-[13px] font-medium">Open Web Version ↗</span>
                </div>
              </div>

            </div>
          </nav>

        </aside>

        {/* ── Main content ──────────────────────────────────────────────── */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-bg-base relative">
          
          <ServiceStatusBanner />
          <div className="flex-1 min-h-0 relative flex flex-col">
            {children}
          </div>
        </main>
      </div>

      {/* ── Overlays & Player ─────────────────────────────────────────────── */}
      <DownloadQueue />
      <DownloadModal />
      <SongContextMenu />
      <OnboardingTour />
      <WhatsNewModal />
      <Player />
      <Toasts />
    </div>
  )
}
