import { useState, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Disc3, Download, Heart, Music2 } from 'lucide-react'
import type { SearchFilters } from '@/api/search'
import { searchYouTube } from '@/api/search'
import { SearchBar } from '@/components/SearchBar'
import { SearchResults } from '@/components/SearchResults'
import { RecentSearches } from '@/components/RecentSearches'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { useDownloadStore } from '@/stores/downloadStore'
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
    <div className="flex h-full flex-col">
      {/* Search bar */}
      <div className="flex-none border-b-4 border-nb-black px-5 py-4">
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

/** Resting state — shown when the search bar is empty. Never a black void. */
function HomeResting({ onSearch }: { onSearch: (q: string) => void }) {
  const favorites = useLibraryStore((s) => s.favorites)
  const { playTrack } = usePlayerStore()
  
  const { data: recentPlays = [] } = useQuery({
    queryKey: ['recentPlays'],
    queryFn: () => getPlayHistory(6),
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
    <div className="space-y-6 px-5 py-5">
      {/* Recent searches */}
      <RecentSearches onSelect={onSearch} />

      {/* Quick searches — only shown when there's no recent history to avoid duplication */}
      <section>
        <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-nb-black">
          Quick search
        </h2>
        <div className="flex flex-wrap gap-2">
          {quickSearches.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSearch(q)}
              className="flex items-center gap-1.5 rounded-nb border-3 border-nb-black bg-nb-white px-3 py-1.5 text-xs font-bold text-nb-black transition-all btn-press hover:bg-nb-black hover:text-nb-white shadow-nb hover:shadow-nb-lg focus:outline-none"
            >
              <Music2 className="h-3 w-3" aria-hidden="true" />
              {q}
            </button>
          ))}
        </div>
      </section>

      {/* Favorites quick-play — only shown if the user has favorited songs */}
      {favorites.length > 0 && (
        <section>
          <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-nb-black">
            Favorites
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
                className="group flex items-center gap-3 rounded-nb border-3 border-nb-black bg-nb-white px-3 py-2.5 text-left transition-all btn-press shadow-nb hover:shadow-nb-lg focus:outline-none"
              >
                <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-nb border-2 border-nb-black bg-nb-white shadow-nb">
                  <img
                    src={track.thumbnail_url}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                    onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-nb-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Disc3 className="h-5 w-5 text-nb-white" aria-hidden="true" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-nb-black">{track.title}</p>
                  <p className="truncate text-xs font-bold text-nb-black">{formatDuration(track.duration)}</p>
                </div>
                <Heart className="h-4 w-4 flex-shrink-0 fill-current text-accent opacity-100" aria-hidden="true" />
              </button>
            ))}
          </div>
          {favorites.length > 6 && (
            <p className="mt-3 text-xs font-bold text-nb-black">
              +{favorites.length - 6} more in{' '}
              <a href="/favorites" className="text-nb-black underline decoration-2 underline-offset-2 hover:bg-nb-black hover:text-nb-white">
                Favorites
              </a>
            </p>
          )}
        </section>
      )}

      {/* Recently Played */}
      {recentPlays.length > 0 && (
        <section>
          <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-nb-black">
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
                className="group flex items-center gap-3 rounded-nb border-3 border-nb-black bg-nb-white px-3 py-2.5 text-left transition-all btn-press shadow-nb hover:shadow-nb-lg focus:outline-none"
              >
                <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-nb border-2 border-nb-black bg-nb-white shadow-nb">
                  <img
                    src={track.thumbnail_url}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                    onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-nb-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Disc3 className="h-5 w-5 text-nb-white" aria-hidden="true" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-nb-black">{track.title}</p>
                  <p className="truncate text-xs font-bold text-nb-black">{formatDuration(track.duration)}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Getting started hint — shown until first search */}
      {favorites.length === 0 && recentPlays.length === 0 && (
        <section className="rounded-nb-xl border-4 border-nb-black bg-nb-white p-5 shadow-nb-lg">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-nb border-3 border-nb-black bg-nb-black text-nb-white shadow-nb">
              <Disc3 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-extrabold text-nb-black">Welcome to MusicHub</h3>
              <p className="mt-1 text-sm font-bold text-nb-black leading-relaxed">
                Search any song, album, or artist above to start listening. Use the{' '}
                <span className="text-nb-black font-extrabold underline decoration-2 underline-offset-2">Play</span> button to stream instantly, or{' '}
                <span className="text-nb-black font-extrabold underline decoration-2 underline-offset-2">Save</span> to download for offline use.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Tip icon={<Disc3 className="h-4 w-4" />} text="Play streams instantly" />
                <Tip icon={<Download className="h-4 w-4" />} text="Save as MP3 or M4A" />
                <Tip icon={<Heart className="h-4 w-4" />} text="Like tracks to find them later" />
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
    <span className="flex items-center gap-1.5 rounded-nb border-3 border-nb-black bg-nb-white px-2.5 py-1 text-xs font-bold text-nb-black shadow-nb">
      <span className="text-nb-black">{icon}</span>
      {text}
    </span>
  )
}
