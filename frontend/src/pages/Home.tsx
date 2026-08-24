import { useState, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Disc3, Download, Heart, Music2, Play, Sparkles } from 'lucide-react'
import type { SearchFilters } from '@/api/search'
import { searchYouTube, getFeaturedMix } from '@/api/search'
import { SearchBar } from '@/components/SearchBar'
import { SearchResults } from '@/components/SearchResults'
import { RecentSearches } from '@/components/RecentSearches'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { getPlayHistory } from '@/api/history'

export function Home() {
  const [activeQuery, setActiveQuery] = useState('')
  const [filters, setFilters] = useState<SearchFilters>({ sort: 'relevance' })

  const { data, isLoading, error } = useQuery({
    queryKey: ['search', activeQuery, filters],
    queryFn: () => searchYouTube(activeQuery, 20, filters),
    enabled: activeQuery.trim().length >= 2,
    staleTime: 1000 * 60 * 60, // 1 hour
    gcTime: 1000 * 60 * 60 * 2, // 2 hours
    placeholderData: (prev) => prev,
  })

  const handleSearch = useCallback((q: string) => {
    setActiveQuery(q.trim())
  }, [])

  const showResults = activeQuery.trim().length >= 2

  return (
    <div className="flex h-full flex-col bg-bg-base">
      {/* Search bar */}
      <div className="flex-none border-b border-glass-border bg-black/40 backdrop-blur-md px-6 py-4">
        <SearchBar
          onSearch={handleSearch}
          isLoading={isLoading && showResults}
          filters={filters}
          onFiltersChange={setFilters}
        />
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        {!showResults ? (
          <HomeResting onSearch={handleSearch} />
        ) : (
          <SearchResults
            results={data?.results ?? []}
            query={activeQuery}
            isLoading={isLoading}
            error={error as Error | null}
          />
        )}
      </div>
    </div>
  )
}

/** Resting state — shown when the search bar is empty. */
function HomeResting({ onSearch }: { onSearch: (q: string) => void }) {
  const favorites = useLibraryStore((s) => s.favorites)
  const { playTrack } = usePlayerStore()
  
  const { data: recentPlays = [] } = useQuery({
    queryKey: ['recentPlays'],
    queryFn: () => getPlayHistory(6),
  })

  const { data: featuredMix } = useQuery({
    queryKey: ['featuredMix'],
    queryFn: getFeaturedMix,
    staleTime: 1000 * 60 * 30,
  })

  const quickSearches = [
    'Lo-fi hip hop',
    'Tame Impala',
    'Jazz classics',
    'Post Malone',
    'Acoustic covers',
    'Deep house',
  ]

  return (
    <div className="space-y-8 px-6 py-6 max-w-7xl mx-auto">
      {/* Featured Mix Section */}
      {featuredMix && featuredMix.tracks && featuredMix.tracks.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-accent animate-pulse" />
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-text-primary">
              {featuredMix.title}
            </h2>
          </div>
          <p className="text-xs text-text-tertiary mb-4">{featuredMix.subtitle}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {featuredMix.tracks.slice(0, 4).map((track: any) => (
              <button
                key={track.video_id || track.id}
                type="button"
                onClick={() =>
                  playTrack({
                    video_id: track.video_id || track.id,
                    title: track.title,
                    channel: track.channel || track.artist,
                    thumbnail_url: track.thumbnail_url || track.thumbnail,
                    duration: track.duration || 180,
                  })
                }
                className="group flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-glass-border p-3 text-left transition-all hover:bg-white/[0.08] hover:border-glass-border-strong btn-press"
              >
                <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-black/40">
                  <img
                    src={track.thumbnail_url || track.thumbnail}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Play className="h-5 w-5 fill-current text-accent" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-text-primary group-hover:text-accent transition-colors">{track.title}</p>
                  <p className="truncate text-xs text-text-tertiary">{track.channel || track.artist}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recent searches */}
      <RecentSearches onSelect={onSearch} />

      {/* Quick search pills */}
      <section>
        <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-text-tertiary">
          Quick search
        </h2>
        <div className="flex flex-wrap gap-2">
          {quickSearches.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSearch(q)}
              className="flex items-center gap-2 rounded-full bg-white/[0.06] border border-glass-border px-4 py-2 text-xs font-semibold text-text-secondary transition-all hover:bg-accent hover:text-accent-ink hover:border-accent shadow-subtle focus:outline-none btn-press"
            >
              <Music2 className="h-3.5 w-3.5" aria-hidden="true" />
              {q}
            </button>
          ))}
        </div>
      </section>

      {/* Favorites quick-play */}
      {favorites.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-text-tertiary">
            Liked Songs
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.slice(0, 6).map((track) => (
              <button
                key={track.video_id}
                type="button"
                onClick={() =>
                  playTrack({
                    video_id: track.video_id,
                    title: track.title,
                    channel: track.channel,
                    thumbnail_url: track.thumbnail_url,
                    duration: track.duration,
                  })
                }
                className="group flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-glass-border p-3 text-left transition-all hover:bg-white/[0.08] hover:border-glass-border-strong btn-press"
              >
                <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-black/40">
                  <img
                    src={track.thumbnail_url}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Disc3 className="h-5 w-5 text-accent animate-spin-slow" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-text-primary group-hover:text-accent transition-colors">{track.title}</p>
                  <p className="truncate text-xs text-text-tertiary">{formatDuration(track.duration)}</p>
                </div>
                <Heart className="h-4 w-4 flex-shrink-0 fill-current text-accent" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recently Played */}
      {recentPlays.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-text-tertiary">
            Recently Played
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentPlays.map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() =>
                  playTrack({
                    video_id: track.video_id,
                    title: track.title,
                    channel: track.channel,
                    thumbnail_url: track.thumbnail_url,
                    duration: track.duration,
                  })
                }
                className="group flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-glass-border p-3 text-left transition-all hover:bg-white/[0.08] hover:border-glass-border-strong btn-press"
              >
                <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-black/40">
                  <img
                    src={track.thumbnail_url}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Play className="h-5 w-5 fill-current text-accent" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-text-primary group-hover:text-accent transition-colors">{track.title}</p>
                  <p className="truncate text-xs text-text-tertiary">{formatDuration(track.duration)}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Welcome Card */}
      {favorites.length === 0 && recentPlays.length === 0 && (
        <section className="rounded-3xl border border-glass-border bg-white/[0.04] p-6 backdrop-blur-xl shadow-float">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-ink shadow-accent-glow">
              <Disc3 className="h-6 w-6 animate-spin-slow" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-text-primary">Welcome to MusicHub</h3>
              <p className="mt-1 text-sm text-text-secondary leading-relaxed">
                Search any song, album, or artist above to start listening. Stream instantly, save for offline listening, and organize playlists.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Tip icon={<Disc3 className="h-3.5 w-3.5 text-accent" />} text="Stream High-Quality Audio" />
                <Tip icon={<Download className="h-3.5 w-3.5 text-accent" />} text="Download as MP3 / M4A / FLAC" />
                <Tip icon={<Heart className="h-3.5 w-3.5 text-accent" />} text="Save Favorites & Playlists" />
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

function Tip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <span className="flex items-center gap-2 rounded-full bg-white/[0.06] border border-glass-border px-3.5 py-1.5 text-xs font-semibold text-text-secondary">
      {icon}
      {text}
    </span>
  )
}

