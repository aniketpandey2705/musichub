import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, ShieldCheck, Sparkles, Compass, Keyboard, Layers, LogOut } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import { useAuthStore } from '@/stores/authStore'
import { TOUR_REPLAY_EVENT } from '@/components/OnboardingTour'
import { APP_VERSION, WHATS_NEW_OPEN_EVENT } from '@/components/WhatsNewModal'

type GuideSection = 'all' | 'whats-new' | 'features' | 'navigation' | 'shortcuts'

const TABS: { id: GuideSection; label: string }[] = [
  { id: 'all', label: 'Overview' },
  { id: 'whats-new', label: "What's New" },
  { id: 'features', label: 'Features' },
  { id: 'navigation', label: 'Navigation' },
  { id: 'shortcuts', label: 'Shortcuts' },
]

const WHATS_NEW_ITEMS = [
  {
    num: '01',
    title: 'Experience Studio & Glitch Backdrop',
    desc: 'Unified studio customizer across Experience, Depth, and Airplane modes with Pure Black, Art Gradient, Flowing Glass, and music-reactive Glitch Sketch backdrops.',
    actionLabel: 'Open Player',
    to: '/',
  },
  {
    num: '02',
    title: 'iMessage Chatbox & Comet Edge Light',
    desc: 'Single-line iPhone iMessage lyric bubbles with sequential chunk sending, subtle camera focus, and a faster head-and-tail edge light streak.',
    actionLabel: 'Explore Player',
    to: '/',
  },
  {
    num: '03',
    title: 'Redesigned Queue, Dissolve Art & Ctrl Shortcuts',
    desc: 'Minimal frosted Up Next drawer, center-outward artwork dissolve, snappy Play/Pause morph, slim volume bar, and Ctrl + Left/Right track skipping.',
    actionLabel: 'Open Settings',
    to: '/settings',
  },
]

const FEATURES = [
  {
    num: '01',
    title: 'Import YT Music & Spotify Playlists',
    desc: 'Open All Playlists and click "YT / Spotify" to paste any public playlist link. Audixel matches and imports all tracks automatically.',
    to: '/playlists',
    actionLabel: 'All Playlists',
  },
  {
    num: '02',
    title: 'Save Albums & Artist Discographies',
    desc: 'Open any artist or album from Search to browse top songs and full releases, or save an entire album straight into a playlist.',
    to: '/search',
    actionLabel: 'Search Music',
  },
  {
    num: '03',
    title: 'Right-Click Quick Menu',
    desc: 'Right-click any song row or card to queue with Play Next or Add to Queue, toggle Like, download offline, or add to a playlist.',
  },
  {
    num: '04',
    title: 'Offline Downloads & Themes',
    desc: 'Download tracks or playlists as MP3 / M4A for offline listening, and customize Dark/Light theme, accent color, and Low RAM Mode.',
    to: '/downloads',
    actionLabel: 'Downloads',
  },
  {
    num: '05',
    title: 'Floating Mini Player',
    desc: 'Minimize the desktop window to reveal the compact top-center pill. Drag it anywhere, click cover or title to expand, or click outside to collapse.',
  },
  {
    num: '06',
    title: 'Local-First Data Safety',
    desc: 'YouTube cookies, stream caches, and offline downloads stay strictly on your device with zero third-party ad or tracking SDKs.',
    to: '/legal?tab=safety',
    actionLabel: 'Data Safety',
  },
]

const NAV_DESTINATIONS = [
  { to: '/', title: 'Home', desc: 'Daily greeting, Featured Mix, Top Listening, and Recent Plays.' },
  { to: '/search', title: 'Search', desc: 'Find songs, artists, albums, and regional Top Charts.' },
  { to: '/library', title: 'My Music', desc: 'Unified hub for playlists, top artists, liked songs, and downloads.' },
  { to: '/playlists', title: 'All Playlists', desc: 'Create playlists, import YT Music or Spotify links, reorder, and pin.' },
  { to: '/favorites', title: 'Liked Songs', desc: 'Saved tracks with Play All, Shuffle, and instant filtering.' },
  { to: '/downloads', title: 'Downloads', desc: 'Manage MP3 / M4A downloads and play offline files anytime.' },
  { to: '/history', title: 'History', desc: 'Review recently played tracks and listening history.' },
  { to: '/settings', title: 'Settings', desc: 'Profile Card, YouTube Cookies, Low RAM Mode, theme, and cache.' },
]

const SHORTCUTS = [
  { keys: ['Ctrl + K', '/'], action: 'Jump to Search from anywhere' },
  { keys: ['Space'], action: 'Play or pause active track' },
  { keys: ['N', 'P'], action: 'Next / Previous track' },
  { keys: ['←', '→'], action: 'Seek backward or forward 5s' },
  { keys: ['↑', '↓'], action: 'Adjust volume by 5%' },
  { keys: ['E'], action: 'Toggle Experience Mode (Full Player)' },
  { keys: ['L'], action: 'Toggle synced Lyrics (Full Player)' },
  { keys: ['Right-Click'], action: 'Open quick menu on any song' },
  { keys: ['Scroll Up'], action: 'Scroll up on MiniPlayer to expand' },
  { keys: ['Esc'], action: 'Close Full Player, modals, or menus' },
]

export function Guide() {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const isLight = useThemeStore((s) => s.theme === 'light')
  const [activeTab, setActiveTab] = useState<GuideSection>('all')

  const handleRelogin = () => {
    logout()
    navigate('/auth')
  }

  const showSection = (section: Exclude<GuideSection, 'all'>) =>
    activeTab === 'all' || activeTab === section

  const surface = isLight
    ? 'bg-white border-neutral-200/80 shadow-sm'
    : 'bg-white/[0.025] border-white/[0.08]'

  const interactiveSurface = isLight
    ? 'bg-white border-neutral-200/80 hover:border-neutral-300 shadow-sm'
    : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.05] hover:border-white/20'

  return (
    <div className={`h-full overflow-y-auto pb-28 ${isLight ? 'bg-bg-base' : 'bg-black'}`}>
      <div className="mx-auto max-w-5xl px-4 md:px-8 pt-10 space-y-8">
        {/* Editorial Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-6 border-b border-white/[0.08]">
          <div>
            <div className="w-8 h-[3px] bg-accent rounded-full mb-3" />
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                Audixel v{APP_VERSION}
              </span>
              <span className="text-xs text-white/25">·</span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-text-tertiary">
                User Guide
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-text-primary">
              App Guide
            </h1>
            <p className="text-xs md:text-sm font-medium text-text-secondary mt-1.5 max-w-xl leading-relaxed">
              Everything you need to discover music, import playlists, customize lyrics, and navigate Audixel effortlessly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-end flex-shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(WHATS_NEW_OPEN_EVENT))}
              className={`px-4 py-2 rounded-full border text-xs font-semibold transition-all btn-press ${
                isLight
                  ? 'bg-transparent border-transparent text-neutral-700 hover:bg-neutral-100 hover:border-neutral-200'
                  : 'bg-transparent border-transparent text-white/70 hover:text-white hover:bg-white/[0.08] hover:border-white/15'
              }`}
            >
              What&apos;s New Popup
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(TOUR_REPLAY_EVENT))}
              className="px-5 py-2 rounded-full bg-accent text-xs font-bold text-accent-ink shadow-accent-glow hover:scale-[1.02] transition-all btn-press"
            >
              Replay Tour
            </button>
          </div>
        </header>

        {/* Minimal Section Filter */}
        <nav aria-label="Guide sections" className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {TABS.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all btn-press ${
                  active
                    ? 'bg-white text-black border-white'
                    : isLight
                      ? 'bg-transparent border-transparent text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                      : 'bg-transparent border-transparent text-white/55 hover:text-white hover:bg-white/[0.07] hover:border-white/15'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </nav>

        {/* What's New */}
        {showSection('whats-new') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-bold tracking-tight text-text-primary">
                  What&apos;s New in v{APP_VERSION}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/legal?tab=safety')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-accent transition-colors"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Data Safety
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {WHATS_NEW_ITEMS.map((item) => (
                <div
                  key={item.num}
                  className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 ${surface}`}
                >
                  <div className="space-y-2">
                    <span className="text-[11px] font-black tabular-nums text-accent">
                      {item.num}
                    </span>
                    <h3 className="text-sm font-bold text-text-primary leading-snug">{item.title}</h3>
                    <p className="text-xs text-text-secondary leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(item.to)}
                    className="inline-flex items-center gap-1 self-start text-xs font-bold text-accent hover:underline"
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Features & Workflows */}
        {showSection('features') && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-text-tertiary" />
              <h2 className="text-sm font-bold tracking-tight text-text-primary">
                Key Features &amp; Workflows
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {FEATURES.map((feat) => (
                <div
                  key={feat.num}
                  className={`rounded-2xl p-5 border flex flex-col justify-between gap-3 ${surface}`}
                >
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-black tabular-nums text-text-tertiary">
                      {feat.num}
                    </span>
                    <h3 className="text-sm font-bold text-text-primary leading-snug">{feat.title}</h3>
                    <p className="text-xs text-text-secondary leading-relaxed">{feat.desc}</p>
                  </div>
                  {feat.to && feat.actionLabel && (
                    <button
                      type="button"
                      onClick={() => navigate(feat.to!)}
                      className="inline-flex items-center gap-1 self-start text-xs font-semibold text-white/65 hover:text-accent transition-colors"
                    >
                      <span>{feat.actionLabel}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Navigation Directory */}
        {showSection('navigation') && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-text-tertiary" />
              <h2 className="text-sm font-bold tracking-tight text-text-primary">
                Where to Go
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {NAV_DESTINATIONS.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className={`group text-left rounded-2xl px-5 py-4 border transition-all btn-press flex items-center justify-between gap-4 ${interactiveSurface}`}
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-text-primary group-hover:text-accent transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-text-tertiary opacity-40 group-hover:opacity-100 group-hover:text-accent transition-all flex-shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Shortcuts & Gestures */}
        {showSection('shortcuts') && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-text-tertiary" />
              <h2 className="text-sm font-bold tracking-tight text-text-primary">
                Shortcuts &amp; Gestures
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {SHORTCUTS.map((s) => (
                <div
                  key={s.action}
                  className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${surface}`}
                >
                  <span className="text-xs font-medium text-text-primary">{s.action}</span>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {s.keys.map((k) => (
                      <kbd
                        key={k}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold border ${
                          isLight
                            ? 'bg-neutral-100 border-neutral-200 text-neutral-800'
                            : 'bg-white/[0.06] border-white/[0.12] text-white/90'
                        }`}
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Funky Quick Fix Note */}
        <section className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${surface}`}>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-text-primary">
              Track acting shy or page looking empty? :)
            </h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              If a song fails to play, smash the <strong className="text-text-primary">Retry</strong> button right on the player! And if content isn&apos;t visible when you open the app, just log out &amp; log back in — works like magic :)
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleRelogin}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-white transition-all btn-press"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out &amp; In</span>
            </button>
          </div>
        </section>

        {/* Minimal Footer */}
        <footer className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-text-tertiary">
          <span>Audixel v{APP_VERSION} · Local-first desktop music player</span>
          <button
            type="button"
            onClick={() => navigate('/legal?tab=safety')}
            className="self-start sm:self-auto font-semibold text-text-secondary hover:text-accent transition-colors"
          >
            Data Safety &amp; Legal →
          </button>
        </footer>
      </div>
    </div>
  )
}
