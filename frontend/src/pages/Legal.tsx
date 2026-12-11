import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'

type LegalTab = 'terms' | 'privacy' | 'safety'

export function Legal() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const isLight = useThemeStore((s) => s.theme) === 'light'

  const initialTab: LegalTab =
    searchParams.get('tab') === 'safety' || location.pathname === '/data-safety'
      ? 'safety'
      : searchParams.get('tab') === 'privacy' || location.pathname === '/privacy'
        ? 'privacy'
        : 'terms'

  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab)

  useEffect(() => {
    if (searchParams.get('tab') === 'safety' || location.pathname === '/data-safety') {
      setActiveTab('safety')
    } else if (searchParams.get('tab') === 'privacy' || location.pathname === '/privacy') {
      setActiveTab('privacy')
    } else if (searchParams.get('tab') === 'terms' || location.pathname === '/terms') {
      setActiveTab('terms')
    }
  }, [searchParams, location.pathname])

  const switchTab = (tab: LegalTab) => {
    setActiveTab(tab)
    setSearchParams({ tab }, { replace: true })
  }

  return (
    <div
      className={`h-screen w-full overflow-y-auto px-5 sm:px-8 pt-12 pb-24 ${
        isLight ? 'bg-neutral-50 text-neutral-900' : 'bg-[#0a0a0c] text-white'
      }`}
    >
      <div className="max-w-2xl mx-auto">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
              isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <span className={`text-[11px] font-semibold tracking-wider uppercase ${isLight ? 'text-neutral-400' : 'text-white/35'}`}>
            Audixel v0.1.1 · MIT License
          </span>
        </div>

        {/* Title */}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-6">
          {activeTab === 'terms'
            ? 'Terms & Conditions'
            : activeTab === 'privacy'
              ? 'Privacy Policy'
              : 'Data Safety'}
        </h1>

        {/* Minimal Tabs */}
        <div className={`flex gap-6 border-b mb-8 ${isLight ? 'border-neutral-200' : 'border-white/10'}`}>
          <button
            type="button"
            onClick={() => switchTab('terms')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'terms'
                ? 'border-accent text-accent'
                : isLight
                  ? 'border-transparent text-neutral-500 hover:text-neutral-900'
                  : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => switchTab('privacy')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'privacy'
                ? 'border-accent text-accent'
                : isLight
                  ? 'border-transparent text-neutral-500 hover:text-neutral-900'
                  : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => switchTab('safety')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'safety'
                ? 'border-accent text-accent'
                : isLight
                  ? 'border-transparent text-neutral-500 hover:text-neutral-900'
                  : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            Data Safety
          </button>
        </div>

        {/* Minimal Content */}
        {activeTab === 'terms' ? (
          <div className={`space-y-6 text-sm leading-relaxed ${isLight ? 'text-neutral-700' : 'text-white/75'}`}>
            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                1. Open-Source Software
              </h2>
              <p>
                Audixel is a free, open-source project released under the MIT License for personal and educational use.
              </p>
            </section>

            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                2. No Copyright Infringement
              </h2>
              <p>
                Audixel does not sponsor, host, distribute, or encourage illegal copyright infringement or piracy.
                Users are solely responsible for ensuring they have the legal right to access any media played
                through the application.
              </p>
            </section>

            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                3. Experience Player &amp; Analytics Only
              </h2>
              <p>
                Audixel acts purely as an experience-based music player (synchronized lyrics, visual themes, and
                playback controls) paired with personal listening analytics (play history, favorites, and top artists).
              </p>
            </section>

            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                4. Open-Source Tools Only
              </h2>
              <p>
                Built exclusively using open-source tools and libraries — React, TypeScript, Electron, FastAPI,
                SQLAlchemy, Tailwind CSS, Framer Motion, Zustand, TanStack Query, FFmpeg, and yt-dlp.
              </p>
            </section>

            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                5. Warranty Disclaimer
              </h2>
              <p>
                This software is provided &ldquo;as is&rdquo; under the MIT License, without warranty of any kind.
              </p>
            </section>
          </div>
        ) : activeTab === 'privacy' ? (
          <div className={`space-y-6 text-sm leading-relaxed ${isLight ? 'text-neutral-700' : 'text-white/75'}`}>
            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                1. Local Preferences
              </h2>
              <p>
                Theme, lyrics layout, text color, sync offset, and temporary stream caches are stored locally on your
                device.
              </p>
            </section>

            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                2. Personal Analytics
              </h2>
              <p>
                Listening history, favorites, and playlists are used strictly to power your personal in-app analytics.
                No third-party ads or tracking SDKs are included.
              </p>
            </section>

            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                3. Account &amp; Data Control
              </h2>
              <p>
                Account details (email, name, username) are used only for authentication and profile display. You can
                reset your listening data or delete your account at any time in Settings.
              </p>
            </section>
          </div>
        ) : (
          <div className={`space-y-6 text-sm leading-relaxed ${isLight ? 'text-neutral-700' : 'text-white/70'}`}>
            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                1. Local-Only Media &amp; YouTube Cookies
              </h2>
              <p>
                If you connect a YouTube account in Settings for age-restricted tracks, your session cookies are saved
                strictly on your device (<code>yt-cookies.txt</code>) and passed only to your local <code>yt-dlp</code>{' '}
                process. Audixel&apos;s backend never receives or stores your YouTube cookies.
              </p>
            </section>

            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                2. Local Caches &amp; Offline Downloads
              </h2>
              <p>
                Temporary stream caches (automatically pruned after 24 hours), offline MP3/M4A files in{' '}
                <code>Music/ProjectSong</code>, theme preferences, and Low RAM Mode settings remain solely on your
                machine.
              </p>
            </section>

            <section>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                3. Zero Third-Party Trackers
              </h2>
              <p>
                Audixel v0.1.1 includes zero advertising SDKs, zero behavioral ad trackers, and zero third-party data
                brokers. You can clear local caches, disconnect YouTube cookies, or delete your account anytime in{' '}
                Settings.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
