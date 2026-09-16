import { useState, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Play, Sparkles, Music2, ChevronRight, Disc3, Download, Heart } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getFeaturedMix } from '@/api/search'
import { usePlayerStore } from '@/stores/playerStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { favoritesApi } from '@/api/favorites'
import { formatDuration } from '@/utils/format'
import { getPlayHistory } from '@/api/history'
import { useAuthStore } from '@/stores/authStore'
import { getProxyImageUrl } from '@/utils/image'

const FILTER_PILLS = ['All', 'Trending', 'Chill', 'Workout', 'Focus']

const QUICK_SEARCHES = [
  'Lo-fi hip hop', 'Tame Impala', 'Jazz classics', 'Post Malone', 'Acoustic covers', 'Deep house',
]

export function Home() {
  const navigate = useNavigate()
  const [activeFilter, setActiveFilter] = useState('All')
  const { playTrack } = usePlayerStore()
  const currentTrack = usePlayerStore(s => s.activeTrack)
  const { data: favorites = [] } = useQuery({ queryKey: ['favorites'], queryFn: favoritesApi.getFavorites })
  const user = useAuthStore(s => s.user)

  const { data: recentPlays = [], isLoading: playsLoading } = useQuery({
    queryKey: ['recentPlays'],
    queryFn: () => getPlayHistory(12),
    staleTime: 30_000,
  })

  const { data: featuredMix, isLoading: mixLoading } = useQuery({
    queryKey: ['featuredMix'],
    queryFn: getFeaturedMix,
    staleTime: 1000 * 60 * 30,
  })

  // Time-of-day greeting — matches mobile
  const hour = new Date().getHours()
  const greetingText = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const displayName = user?.email?.split('@')[0] ?? 'Music Lover'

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

  const hasRecentPlays = !playsLoading && recentPlays.length > 0
  const hasFavorites = favorites.length > 0
  const isEmpty = !playsLoading && !hasRecentPlays && !hasFavorites

  const heroThumbnail =
    featuredMix?.tracks?.[0]?.thumbnail_url ??
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&q=80'
  const heroTitle = featuredMix?.title ?? 'Weekly Featured Mix'
  const heroSubtitle = featuredMix?.tracks?.length
    ? `${featuredMix.tracks.length} Curated Hits · ${featuredMix.tracks[0]?.title || ''}`
    : 'Top chart hits & curated weekly discoveries'

  return (
    <div className="h-full overflow-y-auto bg-bg-base">
      <div className="px-4 md:px-8 py-5 space-y-6 pb-8">

        {/* ── Top Header — matches mobile HomeScreen topHeader ───────────── */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-text-tertiary tracking-[0.2px]">{greetingText}</p>
            <h1 className="text-xl font-bold text-text-primary truncate max-w-[200px]">{displayName}</h1>
          </div>
          <div className="flex gap-2">
            {/* Search circle btn */}
            <button
              className="circle-btn btn-press"
              onClick={() => navigate('/search')}
              aria-label="Search"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-text-primary">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
            {/* Settings circle btn */}
            <button
              className="circle-btn btn-press"
              onClick={() => navigate('/settings')}
              aria-label="Settings"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-text-primary">
                <path d="M12 2l1.5 2.6 3-.5.5 3 2.6 1.5L18 12l1.6 1.4-.5 3-3 .5L14.5 20 12 22l-1.4-1.6-3 .5-.5-3L4.4 16.4 2 12l1.6-1.4.5-3 3-.5L8.5 4.6 12 2z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
        </div>

        {/* ── Category Pills — matches mobile exactly ────────────────────── */}
        <div className="h-scroll pb-0">
          {FILTER_PILLS.map((filter) => (
            <button
              key={filter}
              className={`pill btn-press ${activeFilter === filter ? 'pill-active' : ''}`}
              onClick={() => setActiveFilter(filter)}
            >
              {filter}
            </button>
          ))}
        </div>

        {/* ── Hero Featured Card — matches mobile heroCard 170px ─────────── */}
        <button
          className="w-full relative overflow-hidden rounded-hero text-left btn-press"
          style={{ height: '200px', borderRadius: '24px' }}
          onClick={handlePlayFeaturedMix}
          aria-label="Play featured mix"
        >
          <img
            src={heroThumbnail}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
          />
          {/* Overlay */}
          <div className="absolute inset-0 hero-overlay" />
          {/* Shadow box — matches Shadows.card */}
          <div className="absolute inset-0 shadow-card rounded-hero" style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.30)' }} />

          {/* Content */}
          <div className="absolute bottom-0 left-0 right-0 p-4 flex flex-col gap-1">
            {/* Badge — matches heroBadge */}
            <span
              className="self-start px-2 py-0.5 text-[11px] font-semibold rounded-sm"
              style={{
                background: 'rgba(0,0,0,0.4)',
                border: '1px solid rgba(250,36,60,0.3)',
                color: '#FA243C',
              }}
            >
              FEATURED MIX
            </span>
            <h2 className="text-2xl font-extrabold text-white leading-tight tracking-tight truncate">
              {heroTitle}
            </h2>
            <p className="text-xs text-white/70 truncate">{heroSubtitle}</p>
            {/* Play button */}
            <div
              className="self-start mt-1 flex items-center gap-1.5 px-4 py-1.5 rounded-pill text-xs font-bold"
              style={{ background: '#FA243C', color: '#FFFFFF' }}
            >
              <Play className="h-4 w-4 fill-current" />
              Play Now
            </div>
          </div>
        </button>

        {/* ── Recently Played — horizontal scroll cards ──────────────────── */}
        <section>
          <div className="flex items-center justify-between mb-3 px-0">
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
            <div className="h-scroll">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex-shrink-0" style={{ width: 140 }}>
                  <div className="skeleton" style={{ width: 140, height: 140, borderRadius: 18 }} />
                  <div className="skeleton mt-2 mx-1" style={{ height: 12 }} />
                  <div className="skeleton mt-1 mx-1" style={{ height: 10, width: '70%' }} />
                </div>
              ))}
            </div>
          ) : hasRecentPlays ? (
            <div className="h-scroll">
              {recentPlays.map((item: any) => (
                <button
                  key={item.id}
                  className="flex-shrink-0 text-left btn-press"
                  style={{ width: 140 }}
                  onClick={() => playTrack({
                    video_id: item.video_id,
                    title: item.title,
                    channel: item.channel,
                    thumbnail_url: item.thumbnail_url,
                    duration: item.duration,
                  })}
                >
                  {/* Card image — 140×140, matches mobile cardImageWrap 130×130 */}
                  <div
                    className="relative overflow-hidden"
                    style={{ width: 140, height: 140, borderRadius: 18, background: 'rgba(255,255,255,0.04)', boxShadow: '0 2px 6px rgba(0,0,0,0.20)' }}
                  >
                    <img
                      src={getProxyImageUrl(item.thumbnail_url)}
                      alt={item.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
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
            <p className="text-sm text-text-tertiary">Songs you play will appear here</p>
          )}
        </section>

        {/* ── Your Favorites — song rows ─────────────────────────────────── */}
        {hasFavorites && (
          <section>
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
        <section>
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
            className="flex flex-col items-center text-center py-12 px-6 rounded-hero"
            style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl mb-4"
              style={{ background: '#FA243C' }}
            >
              <Disc3 className="h-8 w-8 animate-spin-slow" style={{ color: '#0A0A0F' }} />
            </div>
            <h3 className="text-lg font-bold text-text-primary mb-2">Welcome to MusicHub</h3>
            <p className="text-sm text-text-secondary leading-relaxed mb-6 max-w-sm">
              Search &amp; play any track to generate your personalized home screen
            </p>
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              <Tip icon={<Disc3 className="h-3.5 w-3.5 text-accent" />} text="Stream High-Quality Audio" />
              <Tip icon={<Download className="h-3.5 w-3.5 text-accent" />} text="Download MP3 / M4A / FLAC" />
              <Tip icon={<Heart className="h-3.5 w-3.5 text-accent" />} text="Save Favorites &amp; Playlists" />
            </div>
            <button
              className="flex items-center gap-2 px-6 py-3 rounded-pill text-sm font-bold btn-press"
              style={{ background: '#FA243C', color: '#FFFFFF' }}
              onClick={() => navigate('/search')}
            >
              <Sparkles className="h-4 w-4" />
              Explore Music
            </button>
          </section>
        )}
      </div>
    </div>
  )
}

/** Matches mobile SongRow list item design */
function SongRow({ track, isCurrent, onPress }: { track: any; isCurrent: boolean; onPress: () => void }) {
  const isPlaying = usePlayerStore(s => s.isPlaying)

  return (
    <button
      className={`song-row w-full text-left btn-press ${isCurrent ? 'song-row-active' : ''}`}
      onClick={onPress}
    >
      {/* Thumbnail — 48×48, radius 10, matches mobile */}
      <div
        className="relative flex-shrink-0 overflow-hidden"
        style={{ width: 48, height: 48, borderRadius: 10, background: 'rgba(255,255,255,0.04)', boxShadow: '0 2px 6px rgba(0,0,0,0.20)' }}
      >
        <img
          src={getProxyImageUrl(track.thumbnail_url)}
          alt={track.title}
          className="w-full h-full object-cover"
          loading="lazy"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
        />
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
    <span className="flex items-center gap-2 rounded-pill px-3.5 py-1.5 text-xs font-semibold text-text-secondary" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}>
      {icon}
      {text}
    </span>
  )
}
