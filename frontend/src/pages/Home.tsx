import { useState, useCallback, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Play, Sparkles, Music2, ChevronRight, Disc3, Download, Heart, ListMusic } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getFeaturedMix, getMultiSeedRecommendations } from '@/api/search'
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
