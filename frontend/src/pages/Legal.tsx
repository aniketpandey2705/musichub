import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { ArrowLeft, ShieldCheck, Scale, Code2, BarChart3, AlertCircle, HeartHandshake } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'

type LegalTab = 'terms' | 'privacy'

const OPEN_SOURCE_TOOLS = [
  { name: 'React & TypeScript', role: 'UI & type-safe frontend' },
  { name: 'Electron', role: 'Cross-platform desktop shell' },
  { name: 'FastAPI & Python', role: 'Async API backend' },
  { name: 'SQLAlchemy', role: 'Database ORM & migrations' },
  { name: 'Tailwind CSS', role: 'Utility-first styling' },
  { name: 'Framer Motion', role: 'Fluid UI & lyric animations' },
  { name: 'Zustand & TanStack Query', role: 'State & cache management' },
  { name: 'FFmpeg & yt-dlp', role: 'Open-source media tooling' },
]

export function Legal() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const isLight = useThemeStore((s) => s.theme) === 'light'

  const initialTab: LegalTab =
    searchParams.get('tab') === 'privacy' || location.pathname === '/privacy'
      ? 'privacy'
      : 'terms'

  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab)

  useEffect(() => {
    if (searchParams.get('tab') === 'privacy' || location.pathname === '/privacy') {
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
    <div className={`min-h-screen overflow-y-auto px-4 sm:px-8 pt-12 pb-20 ${isLight ? 'bg-neutral-50 text-neutral-900' : 'bg-[#0a0a0c] text-white'}`}>
      <div className="max-w-3xl mx-auto">
        {/* Top Navigation */}
        <div className="flex items-center justify-between mb-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all btn-press ${
              isLight
                ? 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                : 'bg-white/[0.04] border-white/10 text-white/80 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <span className={`text-[11px] font-black uppercase tracking-[0.2em] ${isLight ? 'text-neutral-400' : 'text-white/40'}`}>
            Audixel · Open Source
          </span>
        </div>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-2">
            Policy & Terms of Use
          </h1>
          <p className={`text-sm font-medium ${isLight ? 'text-neutral-500' : 'text-white/60'}`}>
            Open-source commitment, copyright stance, and privacy principles for Audixel.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className={`inline-flex p-1 rounded-xl border mb-8 ${
          isLight ? 'bg-neutral-200/70 border-neutral-200' : 'bg-white/[0.04] border-white/10'
        }`}>
          <button
            type="button"
            onClick={() => switchTab('terms')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'terms'
                ? isLight
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'bg-white/15 text-white shadow-sm'
                : isLight
                  ? 'text-neutral-600 hover:text-neutral-900'
                  : 'text-white/60 hover:text-white'
            }`}
          >
            <Scale className="w-3.5 h-3.5 text-accent" />
            <span>Terms & Conditions</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('privacy')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'privacy'
                ? isLight
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'bg-white/15 text-white shadow-sm'
                : isLight
                  ? 'text-neutral-600 hover:text-neutral-900'
                  : 'text-white/60 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-accent" />
            <span>Privacy & Policy</span>
          </button>
        </div>

        {/* Content */}
        {activeTab === 'terms' ? (
          <div className="space-y-4">
            <LegalCard
              icon={<Code2 className="w-4 h-4 text-accent" />}
              title="1. Open-Source Software (MIT License)"
              isLight={isLight}
            >
              Audixel is a free, community-driven, open-source project released under the{' '}
              <span className="font-semibold">MIT License</span>. Its source code is publicly available for
              inspection, learning, modification, and personal non-commercial use.
            </LegalCard>

            <LegalCard
              icon={<AlertCircle className="w-4 h-4 text-accent" />}
              title="2. Zero Tolerance for Copyright Infringement"
              isLight={isLight}
            >
              Audixel <span className="font-semibold">does not sponsor, host, distribute, or encourage illegal copyright infringement or piracy</span>.
              The project does not maintain any media library or copyrighted catalog. Users are solely responsible for
              ensuring that any media or streams they access through the player comply with applicable copyright laws
              and the terms of service of their respective sources.
            </LegalCard>

            <LegalCard
              icon={<BarChart3 className="w-4 h-4 text-accent" />}
              title="3. Experience-Based Music Player & Analytics"
              isLight={isLight}
            >
              Audixel acts purely as an <span className="font-semibold">experience-focused music player with personal listening analytics</span>.
              Its core purpose is to provide expressive playback interfaces (such as kinetic lyrics, ambient themes,
              and visual controls) alongside personal listening insights like play history, top artists, and favorites.
            </LegalCard>

            <LegalCard
              icon={<HeartHandshake className="w-4 h-4 text-accent" />}
              title="4. Built Exclusively with Open-Source Tools"
              isLight={isLight}
            >
              <p className="mb-3">
                Audixel is built using open-source software and community libraries only, with no proprietary DRM
                or closed-source tracking SDKs:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OPEN_SOURCE_TOOLS.map((tool) => (
                  <div
                    key={tool.name}
                    className={`px-3 py-2 rounded-lg border text-xs ${
                      isLight
                        ? 'bg-neutral-50 border-neutral-200/80 text-neutral-700'
                        : 'bg-white/[0.03] border-white/5 text-white/80'
                    }`}
                  >
                    <span className="font-bold">{tool.name}</span>
                    <span className={`block text-[11px] ${isLight ? 'text-neutral-500' : 'text-white/50'}`}>
                      {tool.role}
                    </span>
                  </div>
                ))}
              </div>
            </LegalCard>

            <LegalCard
              icon={<Scale className="w-4 h-4 text-accent" />}
              title="5. Disclaimer & Limitation of Liability"
              isLight={isLight}
            >
              The software is provided &ldquo;as is&rdquo;, without warranty of any kind, express or implied. In no
              event shall the authors or copyright holders be liable for any claim, damages, or other liability
              arising from the use or misuse of the software.
            </LegalCard>
          </div>
        ) : (
          <div className="space-y-4">
            <LegalCard
              icon={<ShieldCheck className="w-4 h-4 text-accent" />}
              title="1. Local-First Experience Preferences"
              isLight={isLight}
            >
              Your UI preferences — including theme selection, Experience Mode lyrics arrangement, custom text colors,
              subtitle sync offsets, and temporary audio caches — are stored locally on your device.
            </LegalCard>

            <LegalCard
              icon={<BarChart3 className="w-4 h-4 text-accent" />}
              title="2. Personal Listening Analytics Only"
              isLight={isLight}
            >
              Listening history, favorite tracks, and playlists are recorded solely to power your personal in-app
              analytics (such as Top Artists, Made For You, and History). Audixel contains no third-party ad networks,
              telemetry brokers, or commercial tracking.
            </LegalCard>

            <LegalCard
              icon={<Code2 className="w-4 h-4 text-accent" />}
              title="3. Authentication & Data Control"
              isLight={isLight}
            >
              Account authentication is handled via your configured Supabase &amp; FastAPI backend so your playlists
              and listening insights stay synced across sessions. You can reset your listening data or permanently
              delete your account and local cache at any time from Settings.
            </LegalCard>
          </div>
        )}

        <p className={`mt-10 text-center text-xs ${isLight ? 'text-neutral-400' : 'text-white/30'}`}>
          Audixel Open-Source Project · MIT License · Purely an experience-based music player &amp; analytics tool.
        </p>
      </div>
    </div>
  )
}

function LegalCard({
  icon,
  title,
  isLight,
  children,
}: {
  icon: React.ReactNode
  title: string
  isLight: boolean
  children: React.ReactNode
}) {
  return (
    <section
      className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
        isLight
          ? 'bg-white border-neutral-200/80 shadow-sm'
          : 'bg-white/[0.03] border-white/10 backdrop-blur-md'
      }`}
    >
      <div className="flex items-center gap-2.5 mb-2.5">
        {icon}
        <h2 className="text-sm sm:text-base font-bold tracking-tight">{title}</h2>
      </div>
      <div className={`text-xs sm:text-sm leading-relaxed ${isLight ? 'text-neutral-600' : 'text-white/70'}`}>
        {children}
      </div>
    </section>
  )
}
