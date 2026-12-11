import { useNavigate } from 'react-router-dom'
import { useThemeStore } from '@/stores/themeStore'
import { TOUR_REPLAY_EVENT } from '@/components/OnboardingTour'
import { APP_VERSION, WHATS_NEW_OPEN_EVENT } from '@/components/WhatsNewModal'

const WHATS_NEW_ITEMS = [
  {
    num: '01',
    title: 'Depth & Airplane Lyrics Modes',
    desc: '3D Z-axis depth lyrics with curved-line liquid glass refraction and refracting clock, plus multi-directional Airplane 3D flight lyrics.',
    actionLabel: 'Open Player',
    to: '/',
  },
  {
    num: '02',
    title: 'Enhanced Music Discovery',
    desc: 'Debounced search across Songs, Artists, and Albums, full artist discographies, Top Charts by region, and Save Album to Playlist.',
    actionLabel: 'Explore Search',
    to: '/search',
  },
  {
    num: '03',
    title: 'YouTube Cookies & Low RAM Mode',
    desc: 'Sign in once locally in Settings to unlock age-restricted tracks, or enable Low RAM Mode to disable heavy WebGL shaders.',
    actionLabel: 'Open Settings',
    to: '/settings',
  },
]

const NAV_DESTINATIONS = [
  { to: '/', title: 'Home', desc: 'Daily greeting, Featured Mix, Top Listening, and Recent Plays.' },
  { to: '/search', title: 'Search', desc: 'Find songs, artists, albums, and Top Charts with debounced typing.' },
  { to: '/library', title: 'Library', desc: 'Unified hub for playlists, top artists, liked songs, and downloads.' },
  { to: '/favorites', title: 'Liked Songs', desc: 'Saved tracks collection with Play All, Shuffle, and instant filter.' },
  { to: '/playlists', title: 'Playlists', desc: 'Create, organize, pin to sidebar, and play custom playlists.' },
  { to: '/downloads', title: 'Downloads', desc: 'Track MP3 / M4A downloads and play offline files anytime.' },
  { to: '/history', title: 'History', desc: 'Review your recently played tracks and listening history.' },
  { to: '/settings', title: 'Profile & Settings', desc: 'Profile Card, YouTube Cookies, Low RAM Mode, theme, and cache.' },
]

const WORKFLOWS = [
  {
    num: '01',
    title: 'Right-Click Quick Menu',
    desc: 'Right-click any song card or row to queue with Play Next or Add to Queue, toggle Like, download offline, or add to a playlist.',
  },
  {
    num: '02',
    title: 'Floating Mini Player',
    desc: 'Minimize the desktop window to reveal the compact top-center pill. Drag it anywhere, click the cover or title to expand, and click the background to collapse.',
  },
  {
    num: '03',
    title: 'Data Safety & Privacy',
    desc: 'YouTube cookies, stream caches, and offline downloads stay strictly on your device with zero third-party ad or tracking SDKs.',
  },
]

const SHORTCUTS = [
  { keys: ['E'], action: 'Toggle Experience / Fullscreen Mode (inside Full Player)' },
  { keys: ['L'], action: 'Toggle synced Lyrics (inside Full Player)' },
  { keys: ['Ctrl + K', '/'], action: 'Jump straight to Search from anywhere' },
  { keys: ['Space'], action: 'Play or pause the active track' },
  { keys: ['N', 'P'], action: 'Next track / Previous track' },
  { keys: ['←', '→'], action: 'Seek backward or forward 5 seconds' },
  { keys: ['↑', '↓'], action: 'Adjust volume up or down 5%' },
  { keys: ['Right-Click'], action: 'Open quick menu on any song' },
  { keys: ['Scroll Up'], action: 'Scroll up on the MiniPlayer bar to open Full Player' },
  { keys: ['Esc'], action: 'Close Full Player, modals, queue, or context menus' },
]

export function Guide() {
  const navigate = useNavigate()
  const isLight = useThemeStore((s) => s.theme === 'light')

  const cardSurface = isLight
    ? 'bg-white border-neutral-200/90 shadow-sm'
    : 'bg-white/[0.025] border-white/[0.08]'

  return (
    <div className="h-full overflow-y-auto bg-bg-base pb-[110px]">
      <div className="mx-auto max-w-5xl px-6 md:px-10 pt-10 space-y-10">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
          <div className="space-y-2">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-accent">
              Audixel v{APP_VERSION} · User Guide
            </p>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-text-primary">
              Navigate &amp; Master Audixel
            </h1>
            <p className="text-sm text-text-secondary max-w-2xl leading-relaxed">
              Release highlights, navigation directory, keyboard shortcuts, and data safety controls.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-end flex-shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(WHATS_NEW_OPEN_EVENT))}
              className={`px-4 py-2 rounded-full border text-xs font-bold transition-colors btn-press ${
                isLight
                  ? 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-800'
                  : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-white'
              }`}
            >
              Side Popup
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(TOUR_REPLAY_EVENT))}
              className="px-4 py-2 rounded-full bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-xs font-bold text-white transition-colors btn-press"
            >
              Replay Tour
            </button>
          </div>
        </header>

        {/* What's New (At Very Top) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-full bg-accent/15 border border-accent/30 text-[10px] font-black uppercase tracking-wider text-accent">
                New in v{APP_VERSION}
              </span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-tertiary">
                What&apos;s New
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/legal?tab=safety')}
              className="text-xs font-bold text-text-secondary hover:text-accent transition-colors"
            >
              View Data Safety →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {WHATS_NEW_ITEMS.map((item) => (
              <div
                key={item.num}
                className={`rounded-[18px] p-5 border flex flex-col justify-between gap-4 ${cardSurface}`}
              >
                <div className="space-y-2">
                  <span className="text-[11px] font-black tabular-nums text-accent">
                    {item.num}
                  </span>
                  <h3 className="text-sm font-bold text-text-primary">{item.title}</h3>
                  <p className="text-xs text-text-secondary leading-relaxed">{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(item.to)}
                  className="self-start text-xs font-bold text-accent hover:underline"
                >
                  {item.actionLabel} →
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Where to Go */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-tertiary">
            Where to Go
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {NAV_DESTINATIONS.map((item) => (
              <button
                key={item.to}
                type="button"
                onClick={() => navigate(item.to)}
                className={`group text-left rounded-[16px] p-4 border transition-all btn-press flex flex-col justify-between gap-2 ${
                  isLight
                    ? 'bg-white border-neutral-200/90 hover:border-neutral-300 shadow-sm'
                    : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.05] hover:border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-text-primary group-hover:text-accent transition-colors">
                    {item.title}
                  </h3>
                  <span className="text-xs text-text-tertiary opacity-0 group-hover:opacity-100 transition-opacity">
                    →
                  </span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">{item.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Core Workflows & Data Safety */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-tertiary">
            Key Experiences
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {WORKFLOWS.map((wf) => (
              <div
                key={wf.num}
                className={`rounded-[18px] p-5 border space-y-2 ${cardSurface}`}
              >
                <span className="text-[11px] font-black tabular-nums text-text-tertiary">
                  {wf.num}
                </span>
                <h3 className="text-sm font-bold text-text-primary">{wf.title}</h3>
                <p className="text-xs text-text-secondary leading-relaxed">{wf.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Keyboard & Mouse Shortcuts */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-tertiary">
            Shortcuts &amp; Gestures
          </h2>
          <div
            className={`rounded-[18px] border divide-y ${
              isLight
                ? 'bg-white border-neutral-200/90 divide-neutral-200/70'
                : 'bg-white/[0.025] border-white/[0.08] divide-white/[0.06]'
            }`}
          >
            {SHORTCUTS.map((s) => (
              <div
                key={s.action}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5"
              >
                <span className="text-xs font-medium text-text-primary">{s.action}</span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {s.keys.map((k) => (
                    <kbd
                      key={k}
                      className={`px-2.5 py-1 rounded-[8px] text-[11px] font-bold border ${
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
      </div>
    </div>
  )
}
