import { useState, useCallback, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Play, Sparkles, Music2, ChevronRight, Disc3, Download, Heart, ListMusic } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getFeaturedMix } from '@/api/search'
import { usePlayerStore } from '@/stores/playerStore'
import { useSongContextMenuStore } from '@/stores/songContextMenuStore'
import { useLibraryStore } from '@/stores/libraryStore'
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
import { LiquidGlassButton, LiquidGlassSurface } from '@/components/LiquidGlassButton'

const FILTER_PILLS = ['All', 'Trending', 'Chill', 'Workout', 'Focus']

const QUICK_SEARCHES = [
  'Lo-fi hip hop', 'Tame Impala', 'Jazz classics', 'Post Malone', 'Acoustic covers', 'Deep house',
]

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
  const [activeFilter, setActiveFilter] = useState('All')
  const { playTrack } = usePlayerStore()
  const currentTrack = usePlayerStore(s => s.activeTrack)
  const songPalette = useSongColor(currentTrack?.thumbnail_url, currentTrack?.video_id)
  const { data: favorites = [] } = useQuery({ queryKey: ['favorites'], queryFn: favoritesApi.getFavorites })
  const user = useAuthStore(s => s.user)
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

  const { data: featuredMix, isLoading: mixLoading } = useQuery({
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

  const hour = new Date().getHours()
  const greetingText = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const displayName = user?.name || user?.username || user?.email?.split('@')[0] || 'Music Lover'

  // Dynamic header data
  const dateOptions: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }
  const todayStr = new Date().toLocaleDateString('en-US', dateOptions)
  
  const [quoteIndex, setQuoteIndex] = useState(() => getRotatedQuoteIndex())
  const todaysQuote = HEADER_QUOTES[quoteIndex]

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
      // Seed the radio with their #1 most played track
      const seedTrack = topListening[0]
      const results = await getRecommendations(seedTrack.video_id, 30)
      
      if (results && results.tracks && results.tracks.length > 0) {
        usePlayerStore.getState().playContext('playlist', null, results.tracks.map((t: any) => ({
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
            className="-mt-12 h-[calc(100%+3rem)] w-full blur-[88px] opacity-25"
            style={{
              backgroundImage: `linear-gradient(105deg, ${songPalette.primary} 0%, ${songPalette.secondary} 28%, transparent 50%, ${songPalette.primary} 72%, ${songPalette.secondary} 100%)`,
              backgroundSize: '220% 100%',
            }}
          />
        </div>

      <div className="relative z-10 px-4 md:px-8 pt-2">

        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="flex flex-col items-start min-w-0">
            <p
              className="text-[11px] font-bold tracking-widest uppercase mb-2 transition-colors duration-700"
              style={{ color: songPalette.primary }}
            >
              {todayStr}
            </p>

            {/* Liquid Glass ONLY around "Good morning, username" */}
            <LiquidGlassSurface
              radius={999}
              blur={16}
              className="inline-flex max-w-full px-5 py-2"
            >
              <h1 className="text-[24px] md:text-[30px] font-extrabold text-text-primary leading-tight tracking-tight truncate">
                {greetingText}, <span className="text-text-secondary">{displayName}</span>
              </h1>
            </LiquidGlassSurface>

            <p
              onClick={handleNextQuote}
              className="text-[13px] font-medium text-text-secondary mt-2.5 cursor-pointer select-none hover:text-text-primary transition-colors"
              title="Click to change quote"
            >
              "{todaysQuote}"
            </p>
          </div>

          <div className="pt-4 md:pt-5 flex-shrink-0">
            <ProfileButton />
          </div>
        </div>
      </div>

      {/* ── Fake Search Bar ────────────────────────────────────────────── */}
      <div className="relative z-10 px-4 md:px-8">
        <button
          onClick={() => navigate('/search')}
          className="w-full flex items-center gap-3 px-5 py-3.5 rounded-[10px] bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] transition-all duration-300 btn-press text-left shadow-sm group"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white/40 group-hover:text-white/70 transition-colors">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span className="flex-1 text-[14px] font-medium text-white/40 group-hover:text-white/60 transition-colors">
            Search for songs, artists, albums...
          </span>
        </button>
      </div>
      </div>

      {/* Category Pills removed as per user request */}

      {/* ── Hero Section: Apple Music–style floating cards ──────────────────── */}
      <section>
        <div ref={heroScrollRef} className="flex gap-5 h-scroll pb-6 items-start px-4 md:px-8" style={{ maxWidth: '100%' }}>
            
            {/* 1. Hero Featured Card */}
            <div className="flex flex-col gap-2.5 flex-shrink-0">
              <span className="text-[12px] font-medium pl-0.5" style={{ color: 'var(--card-label)' }}>Featured Mix</span>
              <button
                className="relative overflow-hidden text-left btn-press group/hero border border-[var(--card-panel-border)]"
                style={{ width: '200px', height: '270px', borderRadius: '14px', boxShadow: 'var(--card-shadow)' }}
                onClick={handlePlayFeaturedMix}
                aria-label="Play featured mix"
              >
                <div className="absolute inset-0 w-full h-full" style={{ borderRadius: '14px', overflow: 'hidden' }}>
                  <img
                    src={heroThumbnail}
                    alt=""
                    className="w-full h-full object-cover transition-transform duration-700 group-hover/hero:scale-105"
                  />
                </div>
                
                <div className="absolute top-3 right-3 z-10 pointer-events-none">
                  <span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] tracking-tight">♪ Audixel</span>
                </div>
                
                <div
                  className="absolute bottom-0 left-0 right-0 h-[76px] px-3.5 py-2.5 flex flex-col justify-center backdrop-blur-2xl"
                  style={{ background: 'var(--card-panel-bg)', borderRadius: '0 0 14px 14px', borderTop: '1px solid var(--card-panel-border)' }}
                >
                  <h2 className="text-[14px] font-bold leading-tight truncate" style={{ color: 'var(--card-panel-title)' }}>
                    {heroTitle}
                  </h2>
                  <p className="text-[11px] font-normal line-clamp-2 leading-snug mt-1" style={{ color: 'var(--card-panel-subtitle)' }}>
                    {heroSubtitle}
                  </p>
                </div>
                
                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/hero:opacity-100 transition-opacity duration-300 flex items-center justify-center" style={{ borderRadius: '14px' }}>
                  <div className="w-12 h-12 rounded-full bg-accent text-white flex items-center justify-center shadow-lg transform translate-y-2 group-hover/hero:translate-y-0 transition-all duration-300">
                    <Play className="h-5 w-5 fill-current ml-0.5" />
                  </div>
                </div>
              </button>
            </div>

            {/* 2. Top Listening Card */}
            {hasTopListening && (
              <div className="flex flex-col gap-2.5 flex-shrink-0">
                <span className="text-[12px] font-medium pl-0.5" style={{ color: 'var(--card-label)' }}>Made for You</span>
                <button
                  className="relative overflow-hidden text-left btn-press group/hero border border-[var(--card-panel-border)]"
                  style={{ width: '200px', height: '270px', borderRadius: '14px', boxShadow: 'var(--card-shadow)' }}
                  onClick={() => {
                    usePlayerStore.getState().playContext('playlist', null, topListening.map((t: any) => ({
                      video_id: t.video_id,
                      title: t.title,
                      channel: t.channel,
                      thumbnail_url: t.thumbnail_url,
                      duration: t.duration,
                    })))
                  }}
                  aria-label="Play top listening"
                >
                  <div className="absolute inset-0 w-full h-full" style={{ borderRadius: '14px', overflow: 'hidden' }}>
                    <img
                      src={getProxyImageUrl(topListening[0]?.thumbnail_url)}
                      alt="Top Listening"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover/hero:scale-105"
                    />
                  </div>
                  <div className="absolute top-3 right-3 z-10 pointer-events-none">
                    <span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] tracking-tight">♪ Audixel</span>
                  </div>
                  <div
                    className="absolute bottom-0 left-0 right-0 h-[76px] px-3.5 py-2.5 flex flex-col justify-center backdrop-blur-2xl"
                    style={{ background: 'var(--card-panel-bg)', borderRadius: '0 0 14px 14px', borderTop: '1px solid var(--card-panel-border)' }}
                  >
                    <h2 className="text-[14px] font-bold leading-tight truncate" style={{ color: 'var(--card-panel-title)' }}>Top Listening</h2>
                    <p className="text-[11px] font-normal line-clamp-2 leading-snug mt-1" style={{ color: 'var(--card-panel-subtitle)' }}>Your most played tracks</p>
                  </div>
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/hero:opacity-100 transition-opacity duration-300 flex items-center justify-center" style={{ borderRadius: '14px' }}>
                    <div className="w-12 h-12 rounded-full bg-accent text-white flex items-center justify-center shadow-lg transform translate-y-2 group-hover/hero:translate-y-0 transition-all duration-300">
                      <Play className="h-5 w-5 fill-current ml-0.5" />
                    </div>
                  </div>
                </button>
              </div>
            )}

            {/* 3. Smart Radio / Recommended */}
            {!topLoading && topListening.length > 0 && (
              <div className="flex flex-col gap-2.5 flex-shrink-0">
                <span className="text-[12px] font-medium pl-0.5 flex items-center gap-1" style={{ color: 'var(--card-label)' }}>
                  <Sparkles className="h-3 w-3 text-accent" /> Recommended
                </span>
                <button
                  className="relative overflow-hidden text-left btn-press group/hero border border-[var(--card-panel-border)]"
                  style={{ width: '200px', height: '270px', borderRadius: '14px', boxShadow: 'var(--card-shadow)' }}
                  onClick={handlePlaySupermix}
                  disabled={isGeneratingMix}
                  aria-label="Play recommendations"
                >
                  <div className="absolute inset-0 w-full h-full" style={{ borderRadius: '14px', overflow: 'hidden' }}>
                    <img
                      src={getProxyImageUrl(topListening[1]?.thumbnail_url || topListening[0].thumbnail_url)}
                      alt=""
                      className="w-full h-full object-cover transition-transform duration-700 group-hover/hero:scale-105"
                    />
                  </div>
                  <div className="absolute top-3 right-3 z-10 pointer-events-none">
                    <span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] tracking-tight">♪ Audixel</span>
                  </div>
                  <div
                    className="absolute bottom-0 left-0 right-0 h-[76px] px-3.5 py-2.5 flex flex-col justify-center backdrop-blur-2xl"
                    style={{ background: 'var(--card-panel-bg)', borderRadius: '0 0 14px 14px', borderTop: '1px solid var(--card-panel-border)' }}
                  >
                    <h2 className="text-[14px] font-bold leading-tight truncate" style={{ color: 'var(--card-panel-title)' }}>Smart Radio</h2>
                    <p className="text-[11px] font-normal line-clamp-2 leading-snug mt-1" style={{ color: 'var(--card-panel-subtitle)' }}>
                      {isGeneratingMix ? 'Generating your mix...' : `Based on ${topListening[0].title}`}
                    </p>
                  </div>
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/hero:opacity-100 transition-opacity duration-300 flex items-center justify-center" style={{ borderRadius: '14px' }}>
                    <div className="w-12 h-12 rounded-full bg-accent text-white flex items-center justify-center shadow-lg transform translate-y-2 group-hover/hero:translate-y-0 transition-all duration-300">
                      {isGeneratingMix ? (
                        <Disc3 className="h-5 w-5 animate-spin-slow" />
                      ) : (
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      )}
                    </div>
                  </div>
                </button>
              </div>
            )}

            {/* 4. User Playlists */}
            {userPlaylists.map((playlist: any) => (
              <div key={playlist.id} className="flex flex-col gap-2.5 flex-shrink-0">
                <span className="text-[12px] font-medium pl-0.5" style={{ color: 'var(--card-label)' }}>Playlist</span>
                <button
                  className="relative overflow-hidden text-left btn-press group/hero border border-[var(--card-panel-border)]"
                  style={{ width: '200px', height: '270px', borderRadius: '14px', boxShadow: 'var(--card-shadow)' }}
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
                  aria-label={`Play ${playlist.title}`}
                >
                  <div className="absolute inset-0 w-full h-full" style={{ borderRadius: '14px', overflow: 'hidden' }}>
                    {playlist.songs?.[0] ? (
                      <img
                        src={getProxyImageUrl(playlist.songs[0].thumbnail_url)}
                        alt={playlist.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover/hero:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center pb-14" style={{ background: 'var(--card-empty-bg)' }}>
                        <ListMusic className="h-10 w-10" style={{ color: 'var(--card-empty-icon)' }} />
                      </div>
                    )}
                  </div>
                  <div className="absolute top-3 right-3 z-10 pointer-events-none">
                    <span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] tracking-tight">♪ Audixel</span>
                  </div>
                  <div
                    className="absolute bottom-0 left-0 right-0 h-[76px] px-3.5 py-2.5 flex flex-col justify-center backdrop-blur-2xl"
                    style={{ background: 'var(--card-panel-bg)', borderRadius: '0 0 14px 14px', borderTop: '1px solid var(--card-panel-border)' }}
                  >
                    <h2 className="text-[14px] font-bold leading-tight truncate" style={{ color: 'var(--card-panel-title)' }}>{playlist.title}</h2>
                    <p className="text-[11px] font-normal line-clamp-2 leading-snug mt-1" style={{ color: 'var(--card-panel-subtitle)' }}>
                      {playlist.songs?.length || 0} track{playlist.songs?.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  {playlist.songs?.length > 0 && (
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/hero:opacity-100 transition-opacity duration-300 flex items-center justify-center" style={{ borderRadius: '14px' }}>
                      <div className="w-12 h-12 rounded-full bg-accent text-white flex items-center justify-center shadow-lg transform translate-y-2 group-hover/hero:translate-y-0 transition-all duration-300">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  )}
                </button>
              </div>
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

      {/* ── Quick Searches ─────────────────────────────────────────────── */}
      <section className="px-4 md:px-8">
        <h2 className="section-title mb-3">Quick Search</h2>
          <div className="flex flex-wrap gap-2">
            {QUICK_SEARCHES.map((q) => (
              <button
                key={q}
                className="pill btn-press flex items-center gap-2"
                onClick={() => {
                  navigate(`/search?q=${encodeURIComponent(q)}`)
                }}
              >
                <Music2 className="h-3 w-3" />
                {q}
              </button>
            ))}
          </div>
        </section>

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

function Tip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <span className="flex items-center gap-2 rounded-pill px-3.5 py-1.5 text-xs font-semibold text-text-secondary bg-white/[0.06] border border-glass-border">
      {icon}
      {text}
    </span>
  )
}
