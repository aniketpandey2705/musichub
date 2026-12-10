import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Compass,
  Download,
  Heart,
  History,
  Home,
  Keyboard,
  ListMusic,
  Monitor,
  MousePointerClick,
  Search,
  Settings,
  User,
  ArrowRight,
} from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import { TOUR_REPLAY_EVENT } from '@/components/OnboardingTour'

const NAV_DESTINATIONS = [
  {
    to: '/',
    title: 'Home',
    desc: 'Daily greeting, Featured Mix, Top Listening, Recent Plays, and Quick Search.',
    icon: Home,
  },
  {
    to: '/search',
    title: 'Search',
    desc: 'Find any track, artist, or album with instant filters and keyboard jump.',
    icon: Search,
  },
  {
    to: '/library',
    title: 'Library',
    desc: 'Unified hub for your playlists, top artists, liked songs, and offline downloads.',
    icon: ListMusic,
  },
  {
    to: '/favorites',
    title: 'Liked Songs',
    desc: 'Collection collage of saved tracks with Play All, Shuffle, and instant filter.',
    icon: Heart,
  },
  {
    to: '/playlists',
    title: 'Playlists',
    desc: 'Create, organize, pin to sidebar, and play custom playlists.',
    icon: Compass,
  },
  {
    to: '/downloads',
    title: 'Downloads',
    desc: 'Track active MP3 / M4A downloads and play offline files anytime.',
    icon: Download,
  },
  {
    to: '/history',
    title: 'History',
    desc: 'Review your recently played tracks and listening history.',
    icon: History,
  },
  {
    to: '/settings',
    title: 'Profile & Settings',
    desc: 'Customize your Profile Card, signature song, theme, cache, and shareable PNG.',
    icon: Settings,
  },
]

const SHORTCUTS = [
  { keys: ['E'], action: 'Toggle Experience Mode (inside Full Player)' },
  { keys: ['L'], action: 'Toggle synced Lyrics (inside Full Player)' },
  { keys: ['Ctrl + K', '/'], action: 'Jump straight to Search from anywhere' },
  { keys: ['Space'], action: 'Play or pause the active track' },
  { keys: ['N', 'P'], action: 'Next track / Previous track' },
  { keys: ['←', '→'], action: 'Seek backward or forward 5 seconds' },
  { keys: ['↑', '↓'], action: 'Adjust volume up or down 5%' },
  { keys: ['Right-Click'], action: 'Open Liquid Glass quick menu on any song' },
  { keys: ['Scroll Up'], action: 'Scroll up on the MiniPlayer bar to open Full Player' },
  { keys: ['Esc'], action: 'Close Full Player, modals, queue, or context menus' },
]

export function Guide() {
  const navigate = useNavigate()
  const isLight = useThemeStore((s) => s.theme === 'light')

  return (
    <div className="h-full overflow-y-auto bg-bg-base pb-[110px]">
      <div className="mx-auto max-w-5xl px-6 md:px-10 pt-10 space-y-10">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
              <BookOpen className="w-3.5 h-3.5" />
              Audixel v1.0 Guide
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-text-primary">
              Navigate &amp; Master Audixel
            </h1>
            <p className="text-sm text-text-secondary max-w-2xl leading-relaxed">
              Everything you need to move across the app, manage your music, customize your Profile Card, and use the floating desktop mini-player.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(TOUR_REPLAY_EVENT))}
            className="self-start sm:self-end flex-shrink-0 px-4 py-2 rounded-full bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-xs font-bold text-[#ffffff] transition-colors btn-press"
          >
            Replay Welcome Tour
          </button>
        </header>

        {/* Quick Navigation Grid */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-tertiary">
            Where to Go
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {NAV_DESTINATIONS.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className={`group text-left rounded-[16px] p-4 border transition-all btn-press flex flex-col justify-between gap-3 ${
                    isLight
                      ? 'bg-[#ffffff] border-neutral-200/90 hover:border-neutral-300 shadow-sm'
                      : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.06] hover:border-white/15'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span
                        className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${
                          isLight ? 'bg-neutral-100 text-neutral-800' : 'bg-white/[0.07] text-[#ffffff]'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-accent" />
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-text-tertiary opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-text-primary">{item.title}</h3>
                      <p className="text-xs text-text-secondary mt-1 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Core Workflows */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-tertiary">
            Key Experiences
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              className={`rounded-[18px] p-5 border space-y-2.5 ${
                isLight
                  ? 'bg-[#ffffff] border-neutral-200/90 shadow-sm'
                  : 'bg-white/[0.03] border-white/[0.08]'
              }`}
            >
              <MousePointerClick className="w-5 h-5 text-accent" />
              <h3 className="text-sm font-bold text-text-primary">Right-Click Liquid Glass Menu</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Right-click any song card or row to open the Liquid Glass menu. Queue tracks with <strong>Play next</strong> or <strong>Add to queue</strong>, toggle <strong>Like</strong>, or hover <strong>Download</strong> and <strong>Add to playlist</strong> for instant flyout panels.
              </p>
            </div>

            <div
              className={`rounded-[18px] p-5 border space-y-2.5 ${
                isLight
                  ? 'bg-[#ffffff] border-neutral-200/90 shadow-sm'
                  : 'bg-white/[0.03] border-white/[0.08]'
              }`}
            >
              <Monitor className="w-5 h-5 text-accent" />
              <h3 className="text-sm font-bold text-text-primary">Floating Minimize Popup</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Minimize the desktop window and a compact Acrylic pill appears at top-center. Drag it anywhere, click the cover or title to expand into the full control card with scrubber, and click the card background to collapse back.
              </p>
            </div>

            <div
              className={`rounded-[18px] p-5 border space-y-2.5 ${
                isLight
                  ? 'bg-[#ffffff] border-neutral-200/90 shadow-sm'
                  : 'bg-white/[0.03] border-white/[0.08]'
              }`}
            >
              <User className="w-5 h-5 text-accent" />
              <h3 className="text-sm font-bold text-text-primary">Profile Card &amp; Share PNG</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Head to <strong>Settings</strong> to set your real name, <code className="text-text-primary">@username</code>, bio, and signature song. Click <strong>Share</strong> to generate a song-themed card with your listen time, liked songs, playlists, and plays.
              </p>
            </div>
          </div>
        </section>

        {/* Keyboard & Mouse Shortcuts */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-text-tertiary">
              Shortcuts &amp; Gestures
            </h2>
          </div>
          <div
            className={`rounded-[18px] border divide-y ${
              isLight
                ? 'bg-[#ffffff] border-neutral-200/90 divide-neutral-200/70'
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
