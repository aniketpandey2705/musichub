import { useMemo, useState } from 'react'
import { Heart, Play, Shuffle, Search, X, ChevronLeft } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { favoritesApi } from '@/api/favorites'
import { usePlayerStore } from '@/stores/playerStore'
import { useThemeStore } from '@/stores/themeStore'
import { useSongColor } from '@/utils/useSongColor'
import { getProxyImageUrl } from '@/utils/image'
import { SongCard } from '@/components/SongCard'

export function Favorites() {
  const navigate = useNavigate()
  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.getFavorites,
  })
  const playContext = usePlayerStore((s) => s.playContext)
  const isLight = useThemeStore((s) => s.theme === 'light')
  const [filterQuery, setFilterQuery] = useState('')

  const leadSong = favorites[0]
  const heroPalette = useSongColor(leadSong?.thumbnail_url, leadSong?.video_id)

  const totalSeconds = useMemo(
    () => favorites.reduce((sum, t) => sum + (t.duration || 0), 0),
    [favorites]
  )
  const totalMinutes = Math.floor(totalSeconds / 60)
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  const totalDurationLabel = hours > 0 ? `${hours} hr ${mins} min` : `${totalMinutes} min`

  const filteredFavorites = useMemo(() => {
    const q = filterQuery.trim().toLowerCase()
    if (!q) return favorites
    return favorites.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.channel.toLowerCase().includes(q)
    )
  }, [favorites, filterQuery])

  const handlePlayAll = () => {
    if (filteredFavorites.length === 0) return
    playContext('liked', null, filteredFavorites)
  }

  const handleShufflePlay = () => {
    if (filteredFavorites.length === 0) return
    const shuffled = [...filteredFavorites].sort(() => Math.random() - 0.5)
    playContext('liked', null, shuffled)
  }

  const collageCovers = favorites.slice(0, 4)

  return (
    <div className="h-full overflow-y-auto bg-bg-base pb-[110px]">
      {/* ── Editorial Hero Header ───────────────────────────────────────── */}
      <div className="relative overflow-hidden px-6 md:px-10 pt-10 pb-8">
        {/* Subtle Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 w-[460px] h-[280px] rounded-full blur-[110px] transition-colors duration-700"
          style={{
            backgroundColor: leadSong ? heroPalette.primary : '#FF2D55',
            opacity: isLight ? 0.14 : 0.22,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 right-12 w-[360px] h-[240px] rounded-full blur-[120px] transition-colors duration-700"
          style={{
            backgroundColor: leadSong ? heroPalette.secondary : '#7c3aed',
            opacity: isLight ? 0.1 : 0.16,
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto">
          {/* Top Back Nav */}
          <div className="mb-6 flex items-center">
            <button
              type="button"
              onClick={() => navigate('/library')}
              className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
                isLight
                  ? 'text-neutral-500 hover:text-neutral-900'
                  : 'text-white/55 hover:text-[#ffffff]'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
              Library
            </button>
          </div>

          {/* Cover + Title & Actions */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-6 md:gap-8">
            {/* Artwork Collage */}
            <div
              className={`relative w-36 h-36 md:w-44 md:h-44 rounded-[20px] overflow-hidden flex-shrink-0 shadow-2xl border ${
                isLight ? 'border-neutral-200 bg-neutral-100' : 'border-white/10 bg-[#121216]'
              }`}
            >
              {collageCovers.length >= 4 ? (
                <div className="grid grid-cols-2 grid-rows-2 w-full h-full">
                  {collageCovers.map((track) => (
                    <img
                      key={track.video_id}
                      src={getProxyImageUrl(track.thumbnail_url)}
                      alt={track.title}
                      className="w-full h-full object-cover"
                    />
                  ))}
                </div>
              ) : collageCovers.length > 0 ? (
                <img
                  src={getProxyImageUrl(collageCovers[0].thumbnail_url)}
                  alt={collageCovers[0].title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FF2D55]/30 via-[#FF2D55]/10 to-transparent">
                  <Heart className="h-12 w-12 text-[#FF2D55] fill-current" />
                </div>
              )}
            </div>

            {/* Metadata & Controls */}
            <div className="flex-1 min-w-0 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FF2D55]">
                Collection
              </p>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-text-primary leading-none">
                Liked Songs
              </h1>
              <p className="text-xs md:text-sm font-medium text-text-secondary">
                {favorites.length} {favorites.length === 1 ? 'song' : 'songs'}
                {favorites.length > 0 && ` · ${totalDurationLabel}`}
              </p>

              {favorites.length > 0 && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handlePlayAll}
                      className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-[#ffffff] transition-all btn-press shadow-[0_8px_24px_rgba(255,45,85,0.35)]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Play All
                    </button>
                    <button
                      type="button"
                      onClick={handleShufflePlay}
                      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-all btn-press border ${
                        isLight
                          ? 'bg-transparent border-transparent text-neutral-700 hover:bg-neutral-100 hover:border-neutral-200 hover:shadow-sm'
                          : 'bg-transparent border-transparent text-white/75 hover:text-white hover:bg-white/[0.09] hover:border-white/15'
                      }`}
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      Shuffle
                    </button>
                  </div>

                  {/* Quick Filter Input */}
                  <div className="relative flex items-center w-full sm:w-64">
                    <Search className="absolute left-3 h-3.5 w-3.5 text-text-tertiary pointer-events-none" />
                    <input
                      type="text"
                      value={filterQuery}
                      onChange={(e) => setFilterQuery(e.target.value)}
                      placeholder="Filter liked songs..."
                      className={`w-full pl-8 pr-8 py-2 rounded-full text-xs outline-none border transition-colors ${
                        isLight
                          ? 'bg-[#ffffff]/90 border-neutral-200 focus:border-neutral-400 text-neutral-900 placeholder:text-neutral-400'
                          : 'bg-white/[0.05] border-white/[0.08] focus:border-white/25 text-[#ffffff] placeholder:text-white/35'
                      }`}
                    />
                    {filterQuery && (
                      <button
                        type="button"
                        onClick={() => setFilterQuery('')}
                        className="absolute right-2.5 text-text-tertiary hover:text-text-primary"
                        aria-label="Clear filter"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Track List ──────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 md:px-8">
        {isLoading ? (
          <div className="space-y-2 py-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-16 rounded-2xl bg-white/[0.04] skeleton" />
            ))}
          </div>
        ) : favorites.length === 0 ? (
          <div className="flex flex-col items-center py-24 px-6 text-center">
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-2xl mb-4 border ${
                isLight
                  ? 'bg-neutral-100 border-neutral-200'
                  : 'bg-white/[0.04] border-white/[0.08]'
              }`}
            >
              <Heart className="h-8 w-8 text-text-tertiary" />
            </div>
            <h3 className="text-base font-bold text-text-primary mb-2">No liked songs yet</h3>
            <p className="text-sm text-text-secondary max-w-sm">
              Click the heart icon on any track or right-click a song to save it to your Liked Songs.
            </p>
          </div>
        ) : filteredFavorites.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-medium text-text-secondary">
              No liked songs matching &ldquo;{filterQuery}&rdquo;
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {filteredFavorites.map((track, index) => (
              <SongCard key={track.video_id} result={track} index={index} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
