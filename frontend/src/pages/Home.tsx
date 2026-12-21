import { useState, useCallback, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Play, Sparkles, ChevronRight, Disc3, Download, Heart, ListMusic, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getFeaturedMix, getMultiSeedRecommendations } from '@/api/search'
import { usePlayerStore } from '@/stores/playerStore'
import { useSongContextMenuStore } from '@/stores/songContextMenuStore'
import { favoritesApi } from '@/api/favorites'
import { formatDuration } from '@/utils/format'
import { getPlayHistory, getTopListening, getTopArtists } from '@/api/history'
import { useAuthStore } from '@/stores/authStore'
import { getProxyImageUrl } from '@/utils/image'
import { useSongColor } from '@/utils/useSongColor'
import { getPlaylists } from '@/api/playlists'
import { getRecommendations } from '@/api/search'
import { ArtistCard } from '@/components/ArtistCard'
import { ProfileButton } from '@/components/ProfileButton'
import { LiquidGlassButton } from '@/components/LiquidGlassButton'
import { playUiSound } from '@/utils/soundEffects'

const HEADER_QUOTES = [
  "Music is memory wearing a disguise.",
  "Somewhere between two notes, I disappear.",
  "Silence is just music holding its breath.",
  "A song can remember what you forgot.",
  "Music gives ghosts somewhere to dance.",
  "Maybe we don't hear music. Maybe it hears us.",
  "Every melody is a place I've never been.",
  "Noise becomes meaning when the heart gets involved.",
  "Some songs don't play. They haunt.",
  "Music is time learning how to echo.",
  "A rhythm is a heartbeat that escaped the body.",
  "Perhaps sound is just silence breaking character.",
  "We call it music when chaos finds a pattern.",
  "Some frequencies feel suspiciously like memories.",
  "A song ends. The room doesn't.",
  "Music is proof that invisible things can move you.",
  "Maybe every song is someone else's unfinished thought.",
  "Between the beat and the breath, something lives.",
  "Music turns seconds into somewhere.",
  "The strangest thing about music is that it isn't there.",
]

const THERAPY_HEADLINES = {
  morning: [
    "Coffee didn't work. Let's try loud music.",
    "Good morning. Today's agenda: pretend to function.",
  ],
  afternoon: [
    "Pretending to be productive? Here's a soundtrack.",
    "Tell me what you're avoiding today.",
  ],
  evening: [
    "Day's over. Let's process it at unhealthy volume.",
    "Clock out mentally. I'll handle the music.",
  ],
  night: [
    "Still awake? Let's ruin your sleep schedule properly.",
    "Late night again? Good. Headphones on.",
  ],
}

type PersonaAction = 'resume' | 'random' | 'featured' | 'top' | 'radio' | 'favorites' | 'search'

interface WelcomePersona {
  id: string
  tag: string
  lines: string[]
  primary: { label: string; action: PersonaAction }
  secondary: { label: string; action: PersonaAction }
}

const WELCOME_PERSONAS: WelcomePersona[] = [
  {
    id: 'concierge',
    tag: 'Concierge',
    lines: [
      "Welcome back. Yes, I'm still judging your 47th replay of the same song.",
      "Currently holding your questionable taste in safe hands.",
      "I laid out your bangers. Try not to skip all of them.",
    ],
    primary: { label: 'Just play it', action: 'resume' },
    secondary: { label: 'Shock me', action: 'random' },
  },
  {
    id: 'advisory',
    tag: 'Advisory',
    lines: [
      "Side effects may include fake drumming on your desk.",
      "Not legally responsible for showering concerts.",
      "Warning: Headphones recommended. Neighbors disagree.",
    ],
    primary: { label: 'Press Play, Human', action: 'featured' },
    secondary: { label: "I'll risk it", action: 'top' },
  },
  {
    id: 'therapist',
    tag: 'Therapist',
    lines: [
      "Your search history says 'fine'. Your playlists say otherwise.",
      "No, we aren't unpacking why you play sad songs at noon.",
      "Prescribed: 3 minutes of bass and zero texting back.",
    ],
    primary: { label: 'Start session', action: 'radio' },
    secondary: { label: 'Diagnose me', action: 'random' },
  },
  {
    id: 'dj',
    tag: 'DJ Ego',
    lines: [
      "Step aside. I'm taking the aux before you pick something weird.",
      "Relax. Nobody's ever complained about my transitions.",
      "I don't do requests. Except your favorites, fine.",
    ],
    primary: { label: 'Drop the aux', action: 'top' },
    secondary: { label: 'My requests', action: 'favorites' },
  },
  {
    id: 'hr',
    tag: 'HR Dept',
    lines: [
      "Per my last email, your vibe is currently under review.",
      "We've scheduled a mandatory 4-minute audio break. Don't decline.",
      "Friendly reminder: humming loudly in meetings is discouraged.",
    ],
    primary: { label: 'Approve audio', action: 'resume' },
    secondary: { label: 'Find excuses', action: 'search' },
  },
]

const WELCOME_PERSONA_KEY = 'audixel_welcome_persona_idx'
const WELCOME_LINE_KEY = 'audixel_welcome_line_idx'
let sessionPersonaIdx: number | null = null
let sessionWelcomeLineIdx: number | null = null

function getSessionPersonaIndex(): number {
  if (sessionPersonaIdx !== null) return sessionPersonaIdx
  try {
    const prev = parseInt(localStorage.getItem(WELCOME_PERSONA_KEY) || '-1', 10)
    const next = isNaN(prev) || prev < 0 ? 0 : (prev + 1) % WELCOME_PERSONAS.length
    localStorage.setItem(WELCOME_PERSONA_KEY, String(next))
    sessionPersonaIdx = next
    return next
  } catch {
    sessionPersonaIdx = 0
    return 0
  }
}

function getSessionWelcomeLineIndex(): number {
  if (sessionWelcomeLineIdx !== null) return sessionWelcomeLineIdx
  try {
    const prev = parseInt(localStorage.getItem(WELCOME_LINE_KEY) || '-1', 10)
    const next = isNaN(prev) || prev < 0 ? 0 : prev + 1
    localStorage.setItem(WELCOME_LINE_KEY, String(next))
    sessionWelcomeLineIdx = next
    return next
  } catch {
    sessionWelcomeLineIdx = 0
    return 0
  }
}

const COOL_BUTTON_LABELS = [
  'Want to see something cool?',
  'Deep thought?',
  'Overthink a little?',
  'Need a quiet line?',
  'Tap for a weird truth',
]

const COOL_POPUP_HEADLINES = [
  'Unnecessary headphone thought',
  'Sound-induced overthinking',
  '3am lyric energy',
  'My ears just had a theory',
  'Dramatic audio note:',
  'Weirdly deep for a music app',
  'Subwoofer shower thought',
  'Brain buffering, enjoy this:',
]

const QUOTE_STORAGE_KEY = 'musichub_header_quote_idx'
let sessionQuoteIndex: number | null = null

function getRotatedQuoteIndex(): number {
  if (sessionQuoteIndex !== null) {
    return sessionQuoteIndex
  }

  try {
    const saved = localStorage.getItem(QUOTE_STORAGE_KEY)
    const prev = saved !== null ? parseInt(saved, 10) : -1
    const next = isNaN(prev) || prev < 0 ? 0 : (prev + 1) % HEADER_QUOTES.length
    localStorage.setItem(QUOTE_STORAGE_KEY, String(next))
    sessionQuoteIndex = next
    return next
  } catch {
    const next = Math.floor(Math.random() * HEADER_QUOTES.length)
    sessionQuoteIndex = next
    return next
  }
}

export function Home() {
  const navigate = useNavigate()
  const { playTrack } = usePlayerStore()
  const currentTrack = usePlayerStore(s => s.activeTrack)
  const songPalette = useSongColor(currentTrack?.thumbnail_url, currentTrack?.video_id)
  const { data: favorites = [] } = useQuery({ queryKey: ['favorites'], queryFn: favoritesApi.getFavorites })
  const user = useAuthStore(s => s.user)
  const logout = useAuthStore(s => s.logout)
  const [isGeneratingMix, setIsGeneratingMix] = useState(false)

  const { data: recentPlays = [], isLoading: playsLoading } = useQuery({
    queryKey: ['recentPlays'],
    queryFn: () => getPlayHistory(12),
    staleTime: 30_000,
  })

  const { data: topListening = [], isLoading: topLoading } = useQuery({
    queryKey: ['topListening'],
    queryFn: () => getTopListening(20),
    staleTime: 30_000,
  })

  const topSeedIds = topListening.slice(0, 20).map((t: any) => t.video_id).filter(Boolean)
  const topSeedArtists = topListening.slice(0, 20).map((t: any) => t.channel || '')
  const { data: multiRecs, isLoading: recsLoading } = useQuery({
    queryKey: ['homeRecommendations', topSeedIds.join(',')],
    queryFn: () => getMultiSeedRecommendations(topSeedIds, topSeedArtists, 12, 10),
    enabled: topSeedIds.length > 0,
    staleTime: 1000 * 60 * 15,
  })

  const { data: featuredMix } = useQuery({
    queryKey: ['featuredMix'],
    queryFn: getFeaturedMix,
    staleTime: 1000 * 60 * 30,
  })

  const { data: userPlaylists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: getPlaylists,
  })

  const { data: topArtists = [], isLoading: artistsLoading } = useQuery({
    queryKey: ['topArtists', 10],
    queryFn: () => getTopArtists(10),
    staleTime: 30_000,
  })

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const hour = now.getHours()
  const timeBucket: keyof typeof THERAPY_HEADLINES =
    hour >= 5 && hour < 12
      ? 'morning'
      : hour >= 12 && hour < 17
        ? 'afternoon'
        : hour >= 17 && hour < 23
          ? 'evening'
          : 'night'
  const displayName = user?.name || user?.username || user?.email?.split('@')[0] || 'Music Lover'

  // Cycles through 5 humorous personas on every app open
  const [personaIdx] = useState<number>(() => getSessionPersonaIndex())
  const [welcomeLineIdx] = useState<number>(() => getSessionWelcomeLineIndex())
  const activePersona = WELCOME_PERSONAS[personaIdx]
  const therapyHeadline = THERAPY_HEADLINES[timeBucket][welcomeLineIdx % THERAPY_HEADLINES[timeBucket].length]
  const headlineMatch = therapyHeadline.match(/^(.+?[.?])\s+(.+)$/)
  const headlineLine1 = headlineMatch ? headlineMatch[1] : therapyHeadline
  const headlineLine2 = headlineMatch ? headlineMatch[2] : ''
  const personaLine = activePersona.lines[welcomeLineIdx % activePersona.lines.length]
  const primaryCtaLabel = activePersona.primary.label
  const surpriseCtaLabel = activePersona.secondary.label

  // Dynamic header data
  const dateOptions: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }
  const todayStr = now.toLocaleDateString('en-US', dateOptions)
  const timeStr = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  
  const [quoteIndex, setQuoteIndex] = useState(() => getRotatedQuoteIndex())
  const [isQuoteOpen, setIsQuoteOpen] = useState(false)
  const [coolBtnIdx, setCoolBtnIdx] = useState(0)
  const [coolHeadlineIdx, setCoolHeadlineIdx] = useState(0)
  const quotePopoverRef = useRef<HTMLDivElement | null>(null)
  const todaysQuote = HEADER_QUOTES[quoteIndex]
  const coolPopupHeadline = COOL_POPUP_HEADLINES[coolHeadlineIdx % COOL_POPUP_HEADLINES.length]

  useEffect(() => {
    const id = window.setInterval(() => {
      setCoolBtnIdx((prev) => (prev + 1) % COOL_BUTTON_LABELS.length)
    }, 6000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!isQuoteOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playUiSound('close')
        setIsQuoteOpen(false)
      }
    }
    const onClickOutside = (e: MouseEvent) => {
      if (quotePopoverRef.current && !quotePopoverRef.current.contains(e.target as Node)) {
        playUiSound('close')
        setIsQuoteOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onClickOutside)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onClickOutside)
    }
  }, [isQuoteOpen])

  const handleNextQuote = () => {
    setQuoteIndex((prev) => {
      const next = (prev + 1) % HEADER_QUOTES.length
      try {
        localStorage.setItem(QUOTE_STORAGE_KEY, String(next))
      } catch {}
      sessionQuoteIndex = next
      return next
    })
  }

  // Auto-scroll loop for hero section
  const heroScrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const container = heroScrollRef.current
    if (!container) return

    let interval: NodeJS.Timeout
    const startScroll = () => {
      interval = setInterval(() => {
        if (!container) return
        const maxScroll = container.scrollWidth - container.clientWidth
        if (container.scrollLeft >= maxScroll - 10) {
          container.scrollTo({ left: 0, behavior: 'smooth' })
        } else {
          container.scrollBy({ left: 240, behavior: 'smooth' })
        }
      }, 5000)
    }

    startScroll()
    
    const onMouseEnter = () => clearInterval(interval)
    const onMouseLeave = () => startScroll()
    
    container.addEventListener('mouseenter', onMouseEnter)
    container.addEventListener('mouseleave', onMouseLeave)
    
    return () => {
      clearInterval(interval)
      container.removeEventListener('mouseenter', onMouseEnter)
      container.removeEventListener('mouseleave', onMouseLeave)
    }
  }, [])

  const handlePlayFeaturedMix = useCallback(async () => {
    if (!featuredMix?.tracks?.length) {
      navigate('/search')
      return
    }
    const tracks = featuredMix.tracks
    usePlayerStore.getState().playContext('playlist', null, tracks.map(t => ({
      video_id: t.id ?? t.video_id,
      title: t.title,
      channel: t.channel ?? t.artist_name,
      thumbnail_url: t.thumbnail_url,
      duration: t.duration,
    })))
  }, [featuredMix, navigate])

  const handlePlaySupermix = useCallback(async () => {
    if (!topListening || topListening.length === 0) return
    
    try {
      setIsGeneratingMix(true)
      const seedIds = topListening.slice(0, 20).map((t: any) => t.video_id).filter(Boolean)
      const seedArtists = topListening.slice(0, 20).map((t: any) => t.channel || '')
      const results = await getMultiSeedRecommendations(seedIds, seedArtists, 25, 0)
      const tracks = results?.tracks?.length
        ? results.tracks
        : (await getRecommendations(topListening[0].video_id, 25)).tracks

      if (tracks && tracks.length > 0) {
        usePlayerStore.getState().playContext('playlist', null, tracks.map((t: any) => ({
          video_id: t.id ?? t.video_id,
          title: t.title,
          channel: t.channel ?? t.artist_name,
          thumbnail_url: t.thumbnail_url,
          duration: t.duration,
        })))
      }
    } catch (error) {
      console.error("Failed to generate recommendations", error)
    } finally {
      setIsGeneratingMix(false)
    }
  }, [topListening])

  const handleQuickPlay = useCallback(() => {
    const latest = recentPlays[0]
    if (latest) {
      playTrack({
        video_id: latest.video_id,
        title: latest.title,
        channel: latest.channel,
        thumbnail_url: latest.thumbnail_url,
        duration: latest.duration,
      })
      return
    }
    handlePlayFeaturedMix()
  }, [recentPlays, playTrack, handlePlayFeaturedMix])

  const handleSurprisePlay = useCallback(() => {
    const pool = [
      ...(topListening || []),
      ...(recentPlays || []),
      ...(featuredMix?.tracks || []),
    ].filter((t: any) => t?.video_id || t?.id)
    if (pool.length === 0) {
      navigate('/search')
      return
    }
    const pick = pool[Math.floor(Math.random() * pool.length)]
    playTrack({
      video_id: pick.video_id ?? pick.id,
      title: pick.title,
      channel: pick.channel ?? pick.artist_name,
      thumbnail_url: pick.thumbnail_url,
      duration: pick.duration,
    })
  }, [topListening, recentPlays, featuredMix, playTrack, navigate])

  const handlePlayTopListening = useCallback(() => {
    if (!topListening || topListening.length === 0) {
      handlePlayFeaturedMix()
      return
    }
    usePlayerStore.getState().playContext('playlist', null, topListening.map((t: any) => ({
      video_id: t.video_id,
      title: t.title,
      channel: t.channel,
      thumbnail_url: t.thumbnail_url,
      duration: t.duration,
    })))
  }, [topListening, handlePlayFeaturedMix])

  const runPersonaAction = useCallback((action: PersonaAction) => {
    switch (action) {
      case 'resume':
        handleQuickPlay()
        break
      case 'random':
        handleSurprisePlay()
        break
      case 'featured':
        handlePlayFeaturedMix()
        break
      case 'top':
        handlePlayTopListening()
        break
      case 'radio':
        if (topListening && topListening.length > 0) {
          handlePlaySupermix()
        } else {
          handlePlayFeaturedMix()
        }
        break
      case 'favorites':
        navigate('/favorites')
        break
      case 'search':
        navigate('/search')
        break
    }
  }, [handleQuickPlay, handleSurprisePlay, handlePlayFeaturedMix, handlePlayTopListening, handlePlaySupermix, topListening, navigate])

  const hasRecentPlays = !playsLoading && recentPlays.length > 0
  const hasTopListening = !topLoading && topListening.length > 0
  const hasFavorites = favorites.length > 0
  const isEmpty = !playsLoading && !hasRecentPlays && !hasFavorites && !hasTopListening

  const heroThumbnail =
    featuredMix?.tracks?.[0]?.thumbnail_url ??
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&q=80'
  const heroTitle = featuredMix?.title ?? 'Weekly Featured Mix'
  const heroSubtitle = featuredMix?.tracks?.length
    ? `${featuredMix.tracks.length} Curated Hits · ${featuredMix.tracks[0]?.title || ''}`
    : 'Top chart hits & curated weekly discoveries'

  return (
    <div className="relative h-full overflow-y-auto bg-bg-base pt-8 pb-[100px] space-y-8">
      {/* ── Top Banner + Search Bar with Linear Diffused Song Palette Wash ── */}
      <div className="relative space-y-8">
        {/* Linear Diffused Song Palette Wash flowing smoothly from top edge down to the search bar */}
        <div
          className="pointer-events-none absolute -top-16 inset-x-0 bottom-0 overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.42) 42%, rgba(0,0,0,0.14) 76%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.42) 42%, rgba(0,0,0,0.14) 76%, transparent 100%)',
          }}
        >
          <motion.div
            animate={{
              backgroundPosition: ['0% 0%', '100% 0%', '0% 0%'],
              y: [0, 12, 0],
            }}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            className="-mt-12 h-[calc(100%+3rem)] w-full blur-[92px] opacity-35"
            style={{
              backgroundImage: `linear-gradient(105deg, ${songPalette.primary} 0%, ${songPalette.secondary} 28%, transparent 50%, ${songPalette.primary} 72%, ${songPalette.secondary} 100%)`,
              backgroundSize: '220% 100%',
            }}
          />
        </div>

      <div className="relative z-30 px-4 md:px-8 pt-2">
        {/* Top Metadata Bar: Clean Date & Live Time (no glass pill) + Greeting + Profile */}
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="text-[13px] font-medium text-white/75">
              {todayStr}
            </span>
            <span className="text-[13px] font-medium text-white/60 tabular-nums">
              {timeStr}
            </span>
            <span className="h-1 w-1 rounded-full bg-white/30 flex-shrink-0" />
            <span className="text-[15px] md:text-[17px] font-semibold text-white/90 truncate">
              Hey, {displayName}
            </span>
          </div>

          <div className="relative flex items-center gap-2.5 flex-shrink-0" ref={quotePopoverRef}>
            {/* Anchor container keeps layout steady while the button expands into the pop-up */}
            <div className="relative hidden sm:flex items-center">
              {!isQuoteOpen ? (
                <motion.button
                  layoutId="cool-thought-morph"
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 26, mass: 0.75 }}
                  onClick={() => {
                    playUiSound('open')
                    handleNextQuote()
                    setIsQuoteOpen(true)
                    setCoolBtnIdx((prev) => (prev + 1) % COOL_BUTTON_LABELS.length)
                    setCoolHeadlineIdx((prev) => (prev + 1) % COOL_POPUP_HEADLINES.length)
                  }}
                  style={{ borderRadius: 999 }}
                  className="inline-flex items-center px-3.5 py-1.5 text-[12px] font-semibold text-white/75 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] transition-colors whitespace-nowrap"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={coolBtnIdx}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.22 }}
                    >
                      {COOL_BUTTON_LABELS[coolBtnIdx]}
                    </motion.span>
                  </AnimatePresence>
                </motion.button>
              ) : (
                /* Invisible spacer so ProfileButton doesn't jump while button is expanded */
                <span className="inline-flex items-center px-3.5 py-1.5 text-[12px] font-semibold invisible pointer-events-none whitespace-nowrap">
                  {COOL_BUTTON_LABELS[coolBtnIdx]}
                </span>
              )}

              {isQuoteOpen && (
                <motion.div
                  layoutId="cool-thought-morph"
                  initial={{ borderRadius: 0 }}
                  animate={{ borderRadius: [0, 0, 22] }}
                  transition={{
                    layout: { type: 'spring', stiffness: 420, damping: 24, mass: 0.75 },
                    borderRadius: { duration: 0.44, times: [0, 0.28, 1], ease: [0.22, 1, 0.36, 1] },
                  }}
                  className="absolute right-0 top-0 z-50 w-[280px] sm:w-[312px] overflow-hidden"
                  style={{
                    backdropFilter: 'blur(20px) saturate(200%) brightness(1.15)',
                    WebkitBackdropFilter: 'blur(20px) saturate(200%) brightness(1.15)',
                    background:
                      'linear-gradient(135deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 50%, rgba(255,255,255,0.10) 100%)',
                    boxShadow:
                      '0 14px 40px rgba(0,0,0,0.50), inset 0 1.5px 1px rgba(255,255,255,0.45), inset 0 -1.5px 2px rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.24)',
                  }}
                  role="dialog"
                  aria-label="Thought pop-up"
                >
                  {/* Prismatic liquid sheen rim */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle 120px at 14% 0%, rgba(255,255,255,0.26) 0%, transparent 72%)',
                    }}
                  />

                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ delay: 0.06, type: 'spring', stiffness: 440, damping: 26 }}
                    className="relative z-10 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="min-w-0 flex-1 cursor-pointer select-none"
                        onClick={() => {
                          playUiSound('chime')
                          handleNextQuote()
                          setCoolHeadlineIdx((prev) => (prev + 1) % COOL_POPUP_HEADLINES.length)
                        }}
                        title="Click for another thought"
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.div
                            key={quoteIndex}
                            initial={{ opacity: 0, y: 6, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -5, scale: 0.97 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                          >
                            <p
                              className="text-[11px] font-semibold tracking-wide mb-1.5"
                              style={{ color: songPalette.primary }}
                            >
                              {coolPopupHeadline}
                            </p>
                            <p className="text-[16px] sm:text-[17px] font-semibold leading-[1.35] tracking-[-0.015em] text-white">
                              {todaysQuote}
                            </p>
                          </motion.div>
                        </AnimatePresence>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('close')
                          setIsQuoteOpen(false)
                        }}
                        aria-label="Close pop-up"
                        className="h-6 w-6 -mr-1 -mt-0.5 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.14] transition-colors flex-shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </div>

            <ProfileButton />
          </div>
        </div>

        {/* Big Bold Editorial 2-Line Therapy Headline */}
        <h1 className="text-[32px] sm:text-[40px] md:text-[46px] font-extrabold text-white leading-[1.08] tracking-tight max-w-4xl">
          <span className="block">{headlineLine1}</span>
          {headlineLine2 && <span className="block">{headlineLine2}</span>}
        </h1>

        {/* Bottom Baseline Row: Persona Line on left, Liquid Glass Action Pills on right */}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-[13px] md:text-[14px] font-medium text-white/65 truncate min-w-0">
            {personaLine}
          </p>

          <div className="flex items-center gap-2.5 flex-shrink-0">
            <LiquidGlassButton
              refraction={22}
              disabled={activePersona.primary.action === 'radio' && isGeneratingMix}
              onClick={() => runPersonaAction(activePersona.primary.action)}
              className="px-5 py-2 text-[13px] font-semibold text-white whitespace-nowrap disabled:opacity-60"
            >
              {activePersona.primary.action === 'radio' && isGeneratingMix ? 'Prescribing...' : primaryCtaLabel}
            </LiquidGlassButton>
            <LiquidGlassButton
              refraction={22}
              onClick={() => runPersonaAction(activePersona.secondary.action)}
              className="px-5 py-2 text-[13px] font-semibold text-white whitespace-nowrap"
            >
              {surpriseCtaLabel}
            </LiquidGlassButton>
          </div>
        </div>
      </div>

      {/* ── Search Bar ─────────────────────────────────────────────────── */}
      <div className="relative z-10 px-4 md:px-8">
        <button
          onClick={() => navigate('/search')}
          className="w-full h-14 flex items-center gap-3.5 px-6 rounded-full bg-white/[0.04] border border-white/[0.1] hover:bg-white/[0.07] hover:border-white/[0.18] transition-all duration-200 btn-press text-left shadow-sm group"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white/45 group-hover:text-accent transition-colors flex-shrink-0">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span className="flex-1 text-[15px] font-medium text-white/40 group-hover:text-white/65 transition-colors">
            Search songs, artists, or albums...
          </span>
          <kbd className="hidden sm:inline-flex text-[10px] font-mono font-semibold text-white/35 px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08]">
            Ctrl K
          </kbd>
        </button>
      </div>
      </div>

      {/* Category Pills removed as per user request */}

      {/* ── For You — Audixel Studio Showcase Cards ───────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-3.5 px-4 md:px-8">
          <h2 className="section-title">For You</h2>
          <button
            type="button"
            onClick={() => navigate(now.getMonth() === 11 ? `/wrapped?period=year&value=${now.getFullYear()}` : '/wrapped')}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold text-white/80 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] transition-all btn-press"
          >
            {now.getMonth() === 11 ? `${now.getFullYear()} Wrapped` : 'Monthly Recap'}
            <ChevronRight className="h-3.5 w-3.5 text-white/55" />
          </button>
        </div>

        <div ref={heroScrollRef} className="flex gap-4 h-scroll pb-4 items-stretch px-4 md:px-8" style={{ maxWidth: '100%' }}>
          {/* 1. Featured Mix */}
          <HomeFeatureCard
            eyebrow="Featured Mix"
            title={heroTitle}
            subtitle={heroSubtitle}
            imageUrl={heroThumbnail}
            onClick={handlePlayFeaturedMix}
            ariaLabel="Play featured mix"
          />

          {/* 2. Top Listening */}
          {hasTopListening && (
            <HomeFeatureCard
              eyebrow="Most Played"
              title="Top Listening"
              subtitle="Your most played tracks"
              imageUrl={getProxyImageUrl(topListening[0]?.thumbnail_url)}
              onClick={() => {
                usePlayerStore.getState().playContext('playlist', null, topListening.map((t: any) => ({
                  video_id: t.video_id,
                  title: t.title,
                  channel: t.channel,
                  thumbnail_url: t.thumbnail_url,
                  duration: t.duration,
                })))
              }}
              ariaLabel="Play top listening"
            />
          )}

          {/* 3. Smart Radio */}
          {!topLoading && topListening.length > 0 && (
            <HomeFeatureCard
              eyebrow="Smart Radio"
              title="Smart Radio"
              subtitle={isGeneratingMix ? 'Generating your mix...' : `Based on ${topListening[0].title}`}
              imageUrl={getProxyImageUrl(topListening[1]?.thumbnail_url || topListening[0].thumbnail_url)}
              onClick={handlePlaySupermix}
              disabled={isGeneratingMix}
              isLoading={isGeneratingMix}
              ariaLabel="Play recommendations"
            />
          )}

          {/* 4. User Playlists */}
          {userPlaylists.map((playlist: any) => (
            <HomeFeatureCard
              key={playlist.id}
              eyebrow="Playlist"
              title={playlist.title}
              subtitle={`${playlist.songs?.length || 0} track${playlist.songs?.length !== 1 ? 's' : ''}`}
              imageUrl={playlist.songs?.[0] ? getProxyImageUrl(playlist.songs[0].thumbnail_url) : undefined}
              showPlayOverlay={Boolean(playlist.songs?.length)}
              onClick={() => {
                if (!playlist.songs?.length) {
                  navigate('/playlists')
                  return
                }
                usePlayerStore.getState().playContext('playlist', null, playlist.songs.map((t: any) => ({
                  video_id: t.video_id,
                  title: t.title,
                  channel: t.channel,
                  thumbnail_url: t.thumbnail_url,
                  duration: t.duration,
                })))
              }}
              ariaLabel={`Play ${playlist.title}`}
            />
          ))}
        </div>
      </section>

      {/* ── Recently Played — horizontal scroll cards ──────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-3 px-4 md:px-8">
          <h2 className="section-title">Recently Played</h2>
            {hasRecentPlays && (
              <button
                className="text-xs font-semibold text-accent btn-press flex items-center gap-0.5"
                onClick={() => navigate('/history')}
              >
                See all <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
        </div>

        {playsLoading ? (
          /* Skeleton cards */
          <div className="h-scroll px-4 md:px-8">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex-shrink-0" style={{ width: 140 }}>
                  <div className="skeleton" style={{ width: 140, height: 140, borderRadius: 18 }} />
                  <div className="skeleton mt-2 mx-1" style={{ height: 12 }} />
                  <div className="skeleton mt-1 mx-1" style={{ height: 10, width: '70%' }} />
                </div>
              ))}
            </div>
          ) : hasRecentPlays ? (
            <div className="h-scroll px-4 md:px-8 pb-2">
              {recentPlays.map((item: any) => (
                <button
                  key={item.id}
                  className="flex-shrink-0 text-left btn-press group/card"
                  style={{ width: 140 }}
                  onClick={() => playTrack({
                    video_id: item.video_id,
                    title: item.title,
                    channel: item.channel,
                    thumbnail_url: item.thumbnail_url,
                    duration: item.duration,
                  })}
                  onContextMenu={(e) =>
                    useSongContextMenuStore.getState().openMenu(e, {
                      video_id: item.video_id,
                      title: item.title,
                      channel: item.channel,
                      thumbnail_url: item.thumbnail_url,
                      duration: item.duration,
                    })
                  }
                >
                  {/* Card image */}
                  <div
                    className="relative overflow-hidden bg-white/[0.04] shadow-card"
                    style={{ width: 140, height: 140, borderRadius: 18 }}
                  >
                    <img
                      src={getProxyImageUrl(item.thumbnail_url)}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                      loading="lazy"
                    />
                    {/* Hover Play Overlay */}
                    {!currentTrack || currentTrack.video_id !== item.video_id ? (
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                        <div className="w-12 h-12 rounded-full bg-accent text-white flex items-center justify-center shadow-lg transform translate-y-2 group-hover/card:translate-y-0 transition-all duration-300">
                          <Play className="h-5 w-5 ml-1 fill-current" />
                        </div>
                      </div>
                    ) : null}
                    {/* Currently playing overlay */}
                    {currentTrack?.video_id === item.video_id && (
                      <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)' }}>
                        <div className="flex items-end gap-0.5">
                          <div className="eq-bar animate-equalizer"   style={{ height: 4  }} />
                          <div className="eq-bar animate-equalizer-2" style={{ height: 10 }} />
                          <div className="eq-bar animate-equalizer-3" style={{ height: 7  }} />
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-text-primary truncate">{item.title}</p>
                  <p className="text-xs text-text-tertiary truncate">{item.channel}</p>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-text-tertiary px-4 md:px-8">Songs you play will appear here</p>
          )}
        </section>

        {/* ── Your Top Artists — horizontal scroll ───────────────────────── */}
        {!artistsLoading && topArtists.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3 px-4 md:px-8">
              <h2 className="section-title">Your Top Artists</h2>
              <button
                className="text-xs font-semibold text-accent btn-press flex items-center gap-0.5"
                onClick={() => navigate('/top-artists')}
              >
                See all <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-scroll items-start pb-2 px-4 md:px-8">
            {topArtists.map((artist: any, index: number) => (
              <div key={artist.artist} className="w-[120px] flex-shrink-0">
                  <ArtistCard artist={artist} index={index} showRank={false} />
                </div>
              ))}
            </div>
          </section>
        )}



      {/* ── Your Favorites — song rows ─────────────────────────────────── */}
      {hasFavorites && (
        <section className="px-4 md:px-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="section-title">Your Favorites</h2>
              <button
                className="text-xs font-semibold text-accent btn-press flex items-center gap-0.5"
                onClick={() => navigate('/favorites')}
              >
                See all <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex flex-col">
              {favorites.slice(0, 5).map((track) => (
                <SongRow
                  key={track.video_id}
                  track={track}
                  isCurrent={currentTrack?.video_id === track.video_id}
                  onPress={() => playTrack({
                    video_id: track.video_id,
                    title: track.title,
                    channel: track.channel,
                    thumbnail_url: track.thumbnail_url,
                    duration: track.duration,
                  })}
                />
              ))}
          </div>
        </section>
      )}

      {/* ── Recommended (Based on Top 20 Songs) ───────────────────────── */}
      {hasTopListening && (recsLoading || (multiRecs && (multiRecs.albums.length > 0 || multiRecs.tracks.length > 0))) && (
        <section className="space-y-6">
          <div className="flex items-end justify-between gap-4 px-4 md:px-8">
            <div>
              <h2 className="section-title">Recommended</h2>
              <p className="text-xs font-medium text-white/45 mt-0.5">
                Songs &amp; albums picked from your top {Math.min(topListening.length, 20)} tracks
              </p>
            </div>
            {multiRecs?.tracks && multiRecs.tracks.length > 0 && (
              <button
                onClick={() =>
                  usePlayerStore.getState().playContext(
                    'playlist',
                    null,
                    multiRecs.tracks.map((t: any) => ({
                      video_id: t.id ?? t.video_id,
                      title: t.title,
                      channel: t.channel ?? t.artist_name,
                      thumbnail_url: t.thumbnail_url,
                      duration: t.duration,
                    }))
                  )
                }
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-white transition-all btn-press"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Play Mix
              </button>
            )}
          </div>

          {recsLoading ? (
            <div className="px-4 md:px-8 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="w-full aspect-square rounded-2xl bg-white/[0.04] animate-pulse" />
                  <div className="h-3 w-3/4 rounded bg-white/[0.04] animate-pulse" />
                  <div className="h-2.5 w-1/2 rounded bg-white/[0.04] animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
            <>
              {multiRecs?.albums && multiRecs.albums.length > 0 && (
                <div>
                  <h3 className="px-4 md:px-8 text-[11px] font-bold uppercase tracking-wider text-white/45 mb-3">
                    Recommended Albums
                  </h3>
                  <div className="flex gap-4 h-scroll px-4 md:px-8 pb-2">
                    {multiRecs.albums.map((alb) => (
                      <button
                        key={alb.browse_id}
                        onClick={() => navigate(`/search?album=${encodeURIComponent(alb.browse_id)}`)}
                        className="group flex-shrink-0 w-[156px] md:w-[172px] flex flex-col text-left rounded-2xl p-2.5 bg-transparent border border-transparent hover:bg-white/[0.05] hover:border-white/[0.1] transition-all duration-200 btn-press"
                      >
                        <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-white/[0.05] border border-white/[0.08] mb-2.5 shadow-lg">
                          <img
                            src={getProxyImageUrl(alb.thumbnail_url)}
                            alt={alb.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            loading="lazy"
                          />
                        </div>
                        <p className="text-[13px] font-bold text-white truncate w-full">{alb.title}</p>
                        <p className="text-[11px] font-medium text-white/45 truncate w-full mt-0.5">
                          {alb.artist}{alb.year ? ` · ${alb.year}` : ''}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {multiRecs?.tracks && multiRecs.tracks.length > 0 && (
                <div className="px-4 md:px-8">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-white/45 mb-2.5">
                    Recommended Songs
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-0.5">
                    {multiRecs.tracks.slice(0, 8).map((track: any) => (
                      <SongRow
                        key={track.id}
                        track={{ ...track, video_id: track.id }}
                        isCurrent={currentTrack?.video_id === track.id}
                        onPress={() =>
                          playTrack({
                            video_id: track.id,
                            title: track.title,
                            channel: track.channel ?? track.artist_name,
                            thumbnail_url: track.thumbnail_url,
                            duration: track.duration,
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ── Empty / Welcome State ──────────────────────────────────────── */}
      {isEmpty && (
        <section
          className="flex flex-col items-center text-center py-12 px-6 mx-4 md:mx-8 rounded-hero bg-white/[0.03] border border-glass-border"
        >
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl mb-4"
              style={{ background: '#FF2D55' }}
            >
              <Disc3 className="h-8 w-8 animate-spin-slow" style={{ color: '#0A0A0F' }} />
            </div>
            <h3 className="text-lg font-bold text-text-primary mb-2">Welcome to Audixel</h3>
            <p className="text-sm text-text-secondary leading-relaxed mb-6 max-w-sm">
              Search &amp; play any track to generate your personalized home screen
            </p>
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              <Tip icon={<Disc3 className="h-3.5 w-3.5 text-accent" />} text="Stream High-Quality Audio" />
              <Tip icon={<Download className="h-3.5 w-3.5 text-accent" />} text="Download MP3 / M4A / FLAC" />
              <Tip icon={<Heart className="h-3.5 w-3.5 text-accent" />} text="Save Favorites &amp; Playlists" />
            </div>
            <LiquidGlassButton
              refraction={20}
              className="px-6 py-3 text-sm font-bold text-text-primary"
              onClick={() => navigate('/search')}
            >
              <Sparkles className="h-4 w-4 text-accent" />
              Explore Music
            </LiquidGlassButton>
        </section>
      )}

      {/* ── Helpful Note ───────────────────────────────────────────────── */}
      <div className="px-4 md:px-8 pt-2 pb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-white/40">
        <span>
          Song acting shy? Smash Retry on the player! Page looking empty when you open the app? Just log out &amp; log back in :)
        </span>
        <button
          type="button"
          onClick={() => {
            logout()
            navigate('/auth')
          }}
          className="px-3 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-white/65 hover:text-white font-semibold transition-all btn-press"
        >
          Log out &amp; in
        </button>
      </div>
    </div>
  )
}

/** Matches mobile SongRow list item design */
function SongRow({ track, isCurrent, onPress }: { track: any; isCurrent: boolean; onPress: () => void }) {
  const isPlaying = usePlayerStore(s => s.isPlaying)
  const openContextMenu = useSongContextMenuStore(s => s.openMenu)

  return (
    <button
      className={`song-row flex items-center gap-4 w-full text-left p-2 rounded-xl transition-all duration-300 group/row btn-press ${isCurrent ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'}`}
      onClick={onPress}
      onContextMenu={(e) => openContextMenu(e, track)}
    >
      {/* Thumbnail */}
      <div
        className="relative flex-shrink-0 overflow-hidden bg-white/[0.04] shadow-subtle"
        style={{ width: 48, height: 48, borderRadius: 8 }}
      >
        <img
          src={getProxyImageUrl(track.thumbnail_url)}
          alt={track.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover/row:scale-110"
          loading="lazy"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
        />
        
        {/* Hover play icon (if not current) */}
        {!isCurrent && (
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/row:opacity-100 transition-opacity flex items-center justify-center">
            <Play className="h-5 w-5 ml-0.5 text-white fill-current" />
          </div>
        )}
        {isCurrent && isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.55)' }}>
            <div className="flex items-end gap-0.5">
              <div className="eq-bar animate-equalizer"   style={{ height: 4  }} />
              <div className="eq-bar animate-equalizer-2" style={{ height: 10 }} />
              <div className="eq-bar animate-equalizer-3" style={{ height: 7  }} />
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-bold truncate ${isCurrent ? 'text-accent' : 'text-text-primary'}`}>
          {track.title}
        </p>
        <p className="text-xs text-text-tertiary truncate mt-0.5">{track.channel}</p>
      </div>

      {/* Duration */}
      <span className="flex-shrink-0 text-xs font-medium tabular-nums text-text-tertiary">
        {formatDuration(track.duration)}
      </span>
    </button>
  )
}

function HomeFeatureCard({
  eyebrow,
  title,
  subtitle,
  imageUrl,
  onClick,
  ariaLabel,
  disabled = false,
  isLoading = false,
  showPlayOverlay = true,
}: {
  eyebrow: string
  title: string
  subtitle: string
  imageUrl?: string
  onClick: () => void
  ariaLabel: string
  disabled?: boolean
  isLoading?: boolean
  showPlayOverlay?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className="group/hero relative flex-shrink-0 w-[204px] h-[254px] flex flex-col justify-end text-left rounded-[18px] overflow-hidden bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.18] shadow-lg transition-all duration-300 btn-press"
    >
      {/* Full-bleed artwork */}
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={title}
          className="absolute inset-0 w-full h-full object-cover group-hover/hero:scale-105 transition-transform duration-500"
        />
      ) : (
        <div className="absolute inset-0 w-full h-full flex items-center justify-center pb-14 bg-white/[0.03]">
          <ListMusic className="h-10 w-10 text-white/25" />
        </div>
      )}

      {/* Diffused bottom-to-up blur glass transition (rises upward on hover) */}
      <div
        className="absolute inset-x-0 bottom-0 h-[56%] group-hover/hero:h-[78%] transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
        style={{
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          maskImage:
            'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 46%, rgba(0,0,0,0.42) 74%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage:
            'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 46%, rgba(0,0,0,0.42) 74%, rgba(0,0,0,0) 100%)',
        }}
      />

      {/* Diffused contrast scrim fading from bottom to up */}
      <div
        className="absolute inset-x-0 bottom-0 h-[60%] group-hover/hero:h-[82%] transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(8,8,12,0.90) 0%, rgba(8,8,12,0.60) 48%, rgba(8,8,12,0.18) 78%, transparent 100%)',
        }}
      />

      {/* Hover play CTA */}
      {showPlayOverlay && (
        <div className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-accent text-white flex items-center justify-center shadow-lg opacity-0 -translate-y-1 group-hover/hero:opacity-100 group-hover/hero:translate-y-0 transition-all duration-300">
          {isLoading ? (
            <Disc3 className="h-4 w-4 animate-spin-slow" />
          ) : (
            <Play className="h-4 w-4 ml-0.5 fill-current" />
          )}
        </div>
      )}

      {/* Details over diffused glass */}
      <div className="relative z-10 px-3.5 pb-3.5 pt-6 w-full min-w-0">
        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-white/55 truncate">
          {eyebrow}
        </span>
        <h3 className="text-[14px] font-bold text-white truncate mt-0.5 drop-shadow-sm">
          {title}
        </h3>
        <p className="text-[11px] font-medium text-white/70 truncate mt-0.5">
          {subtitle}
        </p>
      </div>
    </button>
  )
}

function Tip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <span className="flex items-center gap-2 rounded-pill px-3.5 py-1.5 text-xs font-semibold text-text-secondary bg-white/[0.06] border border-glass-border">
      {icon}
      {text}
    </span>
  )
}
