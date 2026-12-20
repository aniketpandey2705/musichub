import { useMemo, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search, Sparkles, ChevronRight, Disc3, Play } from 'lucide-react'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import { historyApi } from '../api/history'
import { favoritesApi } from '../api/favorites'
import { playlistsApi } from '../api/playlists'
import { searchApi } from '../api/search'
import { extractArtworkColor } from '../utils/artworkColor'
import { FeatureGlassCard } from '../components/FeatureGlassCard'
import { SongRow } from '../components/SongRow'
import type { SearchResult, AlbumSearchResult } from '../types'

const QUOTES = [
  'Between the beat and the breath, something lives.',
  'Sound is the architecture of memory.',
  'Every track is a small universe.',
  'Turn the noise down, turn the music up.',
  'Lose yourself in the frequencies.',
]

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function getFormattedDate(): string {
  return new Date()
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    .toUpperCase()
}

export function HomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { queue, currentIndex, playTrack, playList } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null

  const [bgAccent, setBgAccent] = useState('#FF2D55')
  const [searchText, setSearchText] = useState('')

  const handlePlayListAt = async (songs: any[], index: number) => {
    await usePlayerStore.getState().playList(songs)
    if (index > 0) {
      await usePlayerStore.getState().jumpToIndex(index)
    }
  }

  useEffect(() => {
    let active = true
    if (currentTrack?.thumbnail_url) {
      extractArtworkColor(currentTrack.thumbnail_url).then((col) => {
        if (active) setBgAccent(col.primary)
      })
    } else {
      setBgAccent('#FF2D55')
    }
    return () => {
      active = false
    }
  }, [currentTrack?.thumbnail_url, currentTrack?.video_id])

  const quote = useMemo(() => {
    const idx = new Date().getDate() % QUOTES.length
    return QUOTES[idx]
  }, [])

  const { data: plays = [] } = useQuery({
    queryKey: ['history', 'plays'],
    queryFn: () => historyApi.getPlays(20),
    enabled: !!user,
  })

  const { data: topListening = [] } = useQuery({
    queryKey: ['history', 'top-listening'],
    queryFn: () => historyApi.getTopListening(20),
    enabled: !!user,
  })

  const { data: topArtists = [] } = useQuery({
    queryKey: ['history', 'top-artists'],
    queryFn: () => historyApi.getTopArtists(12),
    enabled: !!user,
  })

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => favoritesApi.list(),
    enabled: !!user,
  })

  const { data: playlists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: () => playlistsApi.list(),
    enabled: !!user,
  })

  const { data: featuredMix } = useQuery({
    queryKey: ['featured-mix'],
    queryFn: () => searchApi.getFeaturedMix(),
  })

  // Top 20 tracks for recommendations
  const seedTrackIds = useMemo(() => {
    const ids = new Set<string>()
    topListening.forEach((t) => ids.add(t.video_id))
    plays.forEach((t) => ids.add(t.video_id))
    return Array.from(ids).slice(0, 20)
  }, [topListening, plays])

  const seedArtists = useMemo(() => {
    return topArtists.slice(0, 8).map((a) => a.artist)
  }, [topArtists])

  const { data: recommendedData } = useQuery({
    queryKey: ['recommend-multi', seedTrackIds.join(','), seedArtists.join(',')],
    queryFn: () => searchApi.recommendMulti(seedTrackIds, seedArtists, 12, 8),
    enabled: seedTrackIds.length > 0,
  })

  const { data: smartRadioData } = useQuery({
    queryKey: ['smart-radio', currentTrack?.video_id || plays[0]?.video_id],
    queryFn: async () => {
      const vid = currentTrack?.video_id || plays[0]?.video_id
      return vid ? searchApi.recommend(vid, 15) : { tracks: [] }
    },
    enabled: !!(currentTrack?.video_id || plays[0]?.video_id),
  })
  const smartRadio = smartRadioData?.tracks ?? []

  const displayName = user?.name || user?.username || 'Listener'
  const avatarInitial = displayName.charAt(0).toUpperCase()

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchText.trim()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
  }

  return (
    <div className="relative min-h-full pb-8">
      {/* Top diffused song-palette wash */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-80 opacity-30 transition-colors duration-700"
        style={{
          background: `radial-gradient(ellipse 90% 70% at 50% -10%, ${bgAccent}, transparent 75%)`,
        }}
      />

      <div className="relative z-10 px-4 pt-5 space-y-7 max-w-2xl mx-auto">
        {/* Header: Date, Greeting, Quote, Avatar */}
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.16em] text-accent">
              {getFormattedDate()}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white truncate">
              {getGreeting()}, <span className="text-white/75">{displayName}</span>
            </h1>
            <p className="mt-1 text-xs text-white/50 italic line-clamp-1">
              "{quote}"
            </p>
          </div>
          <button
            onClick={() => navigate('/settings')}
            className="shrink-0 w-10 h-10 rounded-full overflow-hidden border border-white/15 bg-white/10 flex items-center justify-center text-sm font-bold text-white active:scale-95 transition-transform"
            aria-label="Open Settings"
          >
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt={displayName} className="w-full h-full object-cover" />
            ) : (
              avatarInitial
            )}
          </button>
        </header>

        {/* Pill Search Bar */}
        <form onSubmit={handleSearchSubmit}>
          <div className="flex items-center gap-2.5 h-11 px-4 rounded-full bg-[#111111] border border-white/10 focus-within:border-accent/60 transition-colors">
            <Search className="w-4 h-4 text-white/45 shrink-0" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search songs, artists, or albums..."
              className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
            />
          </div>
        </form>

        {/* For You — Diffused Glass Cards */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
              <h2 className="text-lg font-extrabold tracking-tight text-white">For You</h2>
            </div>
            <button
              onClick={() => navigate('/playlists?tab=made-for-you')}
              className="flex items-center gap-0.5 text-xs font-semibold text-accent hover:opacity-80"
            >
              See all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
            {featuredMix && featuredMix.tracks.length > 0 && (
              <FeatureGlassCard
                className="w-44 shrink-0"
                eyebrow="FEATURED MIX"
                title={featuredMix.title || 'Weekly Featured Mix'}
                subtitle={`${featuredMix.tracks.length} Curated Hits`}
                imageUrl={featuredMix.tracks[0]?.thumbnail_url}
                onPress={() => playList(featuredMix.tracks)}
              />
            )}

            {topListening.length > 0 && (
              <FeatureGlassCard
                className="w-44 shrink-0"
                eyebrow="MOST PLAYED"
                title="Top Listening"
                subtitle={`${topListening.length} most played tracks`}
                imageUrl={topListening[0]?.thumbnail_url}
                onPress={() => playList(topListening)}
              />
            )}

            {smartRadio.length > 0 && (
              <FeatureGlassCard
                className="w-44 shrink-0"
                eyebrow="SMART RADIO"
                title="Smart Radio"
                subtitle={`Based on ${currentTrack?.title || plays[0]?.title || 'your vibe'}`}
                imageUrl={smartRadio[0]?.thumbnail_url}
                onPress={() => playList(smartRadio)}
              />
            )}

            {playlists.slice(0, 4).map((pl) => (
              <FeatureGlassCard
                key={pl.id}
                className="w-44 shrink-0"
                eyebrow="PLAYLIST"
                title={pl.title}
                subtitle={`${pl.songs?.length ?? pl.song_count ?? 0} tracks`}
                imageUrl={pl.songs?.[0]?.thumbnail_url}
                onPress={() => navigate(`/playlists?id=${encodeURIComponent(pl.id)}`)}
              />
            ))}
          </div>
        </section>

        {/* Recently Played */}
        {plays.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
                <h2 className="text-lg font-extrabold tracking-tight text-white">Recently Played</h2>
              </div>
              <button
                onClick={() => navigate('/playlists?tab=history')}
                className="flex items-center gap-0.5 text-xs font-semibold text-accent hover:opacity-80"
              >
                See all <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
              {plays.slice(0, 10).map((song, idx) => (
                <button
                  key={`${song.video_id}-${idx}`}
                  onClick={() => playTrack(song)}
                  className="w-32 shrink-0 text-left group active:scale-95 transition-transform"
                >
                  <div className="relative w-32 h-32 rounded-xl overflow-hidden bg-white/5 border border-white/10">
                    <img
                      src={song.thumbnail_url}
                      alt={song.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center shadow-lg">
                        <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white truncate">{song.title}</p>
                  <p className="text-[11px] text-white/50 truncate">{song.channel}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Top Artists */}
        {topArtists.length > 0 && (
          <section className="space-y-3">
            <div>
              <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
              <h2 className="text-lg font-extrabold tracking-tight text-white">Top Artists</h2>
            </div>

            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
              {topArtists.slice(0, 10).map((artist) => (
                <button
                  key={artist.artist}
                  onClick={() => navigate(`/search?artist=${encodeURIComponent(artist.artist)}`)}
                  className="w-24 shrink-0 flex flex-col items-center text-center active:scale-95 transition-transform"
                >
                  <div className="w-20 h-20 rounded-full overflow-hidden bg-white/10 border border-white/10">
                    {artist.thumbnail_url ? (
                      <img
                        src={artist.thumbnail_url}
                        alt={artist.artist}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-lg font-bold text-white/50">
                        {artist.artist.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white truncate w-full">{artist.artist}</p>
                  <p className="text-[10px] text-white/45">{artist.play_count} plays</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Recommended Albums (from Top 20 tracks) */}
        {recommendedData?.albums && recommendedData.albums.length > 0 && (
          <section className="space-y-3">
            <div>
              <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
              <h2 className="text-lg font-extrabold tracking-tight text-white flex items-center gap-1.5">
                <Disc3 className="w-4 h-4 text-accent" /> Recommended Albums
              </h2>
            </div>

            <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
              {recommendedData.albums.map((album: AlbumSearchResult) => (
                <FeatureGlassCard
                  key={album.browse_id}
                  className="w-40 shrink-0"
                  eyebrow={album.year || album.type || 'ALBUM'}
                  title={album.title}
                  subtitle={album.artist}
                  imageUrl={album.thumbnail_url}
                  onPress={() => navigate(`/search?album=${encodeURIComponent(album.browse_id)}`)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Recommended Songs (from Top 20 tracks) */}
        {recommendedData?.tracks && recommendedData.tracks.length > 0 && (
          <section className="space-y-2.5">
            <div>
              <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
              <h2 className="text-lg font-extrabold tracking-tight text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-accent" /> Recommended Songs
              </h2>
            </div>

            <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
              {recommendedData.tracks.slice(0, 8).map((song: SearchResult, idx: number) => (
                <SongRow
                  key={`${song.video_id}-${idx}`}
                  song={song}
                  isCurrent={currentTrack?.video_id === song.video_id}
                  onPress={() => playTrack(song)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Your Favorites */}
        {favorites.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
                <h2 className="text-lg font-extrabold tracking-tight text-white">Your Favorites</h2>
              </div>
              <button
                onClick={() => navigate('/playlists?tab=liked')}
                className="flex items-center gap-0.5 text-xs font-semibold text-accent hover:opacity-80"
              >
                See all <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
              {favorites.slice(0, 6).map((fav, idx) => (
                <SongRow
                  key={`${fav.video_id}-${idx}`}
                  song={fav}
                  isCurrent={currentTrack?.video_id === fav.video_id}
                  onPress={() => handlePlayListAt(favorites, idx)}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
