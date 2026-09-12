import { useState, useCallback, useRef, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Search as SearchIcon, X, Loader2, Clock, TrendingUp } from 'lucide-react'
import { searchYouTube, type SearchFilters } from '@/api/search'
import { getSearchHistory, clearSearchHistory } from '@/api/history'
import { usePlayerStore } from '@/stores/playerStore'
import { useAuthStore } from '@/stores/authStore'
import { SongCard } from '@/components/SongCard'
import { formatDuration } from '@/utils/format'

const DURATION_OPTS: [string, string][] = [
  ['',       'Any length'],
  ['short',  'Short'],
  ['medium', 'Medium'],
  ['long',   'Long'],
]
const SORT_OPTS: [string, string][] = [
  ['relevance', 'Relevant'],
  ['views',     'Most views'],
  ['date',      'Newest'],
]

/** Matches mobile SearchScreen — glass search bar + filter pills + results */
export function Search() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''

  const [localValue, setLocalValue] = useState(initialQuery)
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery)
  const [duration, setDuration] = useState<string>('')
  const [sort, setSort] = useState<string>('relevance')

  const inputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const user = useAuthStore(s => s.user)
  const currentTrack = usePlayerStore(s => s.currentIndex >= 0 ? s.queue[s.currentIndex] : null)

  // Auto-focus on mount
  useEffect(() => { inputRef.current?.focus() }, [])
  // Sync URL param
  useEffect(() => {
    if (initialQuery && !submittedQuery) {
      setLocalValue(initialQuery)
      setSubmittedQuery(initialQuery)
    }
  }, [initialQuery])

  const { data: searchHistory } = useQuery({
    queryKey: ['search-history'],
    queryFn: () => getSearchHistory(10),
    enabled: !!user && !submittedQuery,
    staleTime: 30_000,
  })

  const { data: results, isLoading, isFetching, error } = useQuery({
    queryKey: ['search', submittedQuery, duration, sort],
    queryFn: () => searchYouTube(submittedQuery, 20, {
      duration: duration as SearchFilters['duration'],
      sort: sort as SearchFilters['sort'],
    }),
    enabled: !!submittedQuery,
    staleTime: 1000 * 60 * 60,
    gcTime:   1000 * 60 * 60 * 2,
  })

  const handleSubmit = useCallback(() => {
    const q = localValue.trim()
    if (!q) return
    setSubmittedQuery(q)
    setSearchParams({ q })
  }, [localValue, setSearchParams])

  const handleClear = () => {
    setLocalValue('')
    setSubmittedQuery('')
    setSearchParams({})
    inputRef.current?.focus()
  }

  const handleClearHistory = async () => {
    await clearSearchHistory()
    queryClient.invalidateQueries({ queryKey: ['search-history'] })
  }

  return (
    <div className="h-full flex flex-col bg-bg-base">

      {/* ── Search bar — matches mobile SearchScreen searchBar ────────────── */}
      <div className="flex-none px-4 pt-5 pb-3">
        {/* Glass input row */}
        <div
          className="flex items-center gap-3 px-4 py-0"
          style={{
            height: 48,
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.10)',
            borderRadius: 14,
          }}
        >
          {isLoading || isFetching ? (
            <Loader2 className="h-5 w-5 text-accent animate-spin flex-shrink-0" />
          ) : (
            <SearchIcon className="h-5 w-5 text-text-tertiary flex-shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            id="search-input"
            aria-label="Search for songs"
            value={localValue}
            onChange={(e) => setLocalValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit()
              if (e.key === 'Escape') handleClear()
            }}
            placeholder="Search for songs…"
            autoComplete="off"
            spellCheck={false}
            className="flex-1 bg-transparent text-sm font-semibold text-text-primary placeholder:text-text-tertiary outline-none"
          />
          {localValue && (
            <button
              className="flex-shrink-0 p-1 rounded-full btn-press"
              onClick={handleClear}
              aria-label="Clear search"
            >
              <X className="h-4 w-4 text-text-tertiary" />
            </button>
          )}
        </div>
      </div>

      {/* ── Filter pills — shown when results are showing ──────────────────── */}
      {submittedQuery && (
        <div className="flex-none px-4 pb-3">
          <div className="h-scroll">
            {DURATION_OPTS.map(([val, label]) => (
              <button
                key={val}
                className={`pill btn-press ${duration === val ? 'pill-active' : ''}`}
                onClick={() => setDuration(val)}
              >
                {label}
              </button>
            ))}
            <div className="w-px h-6 self-center" style={{ background: 'rgba(255,255,255,0.10)' }} />
            {SORT_OPTS.map(([val, label]) => (
              <button
                key={val}
                className={`pill btn-press ${sort === val ? 'pill-active' : ''}`}
                onClick={() => setSort(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Body — scroll area ─────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-4 pb-6">

        {/* Search history — shown when no query */}
        {!submittedQuery && searchHistory && searchHistory.length > 0 && (
          <div className="mt-2">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-text-tertiary" />
                <span className="text-sm font-bold text-text-primary">Recent Searches</span>
              </div>
              <button
                className="text-xs font-semibold text-accent btn-press"
                onClick={handleClearHistory}
              >
                Clear all
              </button>
            </div>
            {searchHistory.map((item: string, i: number) => (
              <button
                key={i}
                className="song-row w-full text-left btn-press"
                onClick={() => {
                  setLocalValue(item)
                  setSubmittedQuery(item)
                }}
              >
                <div className="circle-btn !w-10 !h-10 flex-shrink-0">
                  <Clock className="h-4 w-4 text-text-tertiary" />
                </div>
                <span className="text-sm font-semibold text-text-primary">{item}</span>
              </button>
            ))}
          </div>
        )}

        {/* Empty / suggest state */}
        {!submittedQuery && (!searchHistory || searchHistory.length === 0) && (
          <div className="flex flex-col items-center py-16 text-center">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl mb-4"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}
            >
              <TrendingUp className="h-8 w-8 text-text-tertiary" />
            </div>
            <p className="text-sm font-semibold text-text-secondary">Search for songs, artists, or albums</p>
            <p className="text-xs text-text-tertiary mt-1">Results will appear here</p>
          </div>
        )}

        {/* Loading skeletons */}
        {isLoading && submittedQuery && (
          <div className="flex flex-col gap-2 mt-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <div className="skeleton flex-shrink-0" style={{ width: 48, height: 48, borderRadius: 10 }} />
                <div className="flex-1 space-y-2">
                  <div className="skeleton" style={{ height: 13 }} />
                  <div className="skeleton" style={{ height: 11, width: '60%' }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div
            className="mt-4 rounded-2xl p-4 flex items-center gap-3 text-sm"
            style={{ background: 'rgba(255,107,107,0.10)', border: '1px solid rgba(255,107,107,0.20)' }}
          >
            <span className="text-danger font-semibold">Search failed.</span>
            <span className="text-text-secondary">Check your connection and try again.</span>
          </div>
        )}

        {/* Results list */}
        {results?.results && results.results.length > 0 && !isLoading && (
          <div className="flex flex-col gap-1 mt-2">
            {results.results.map((track: any, index: number) => (
              <SongCard key={track.video_id} result={track} index={index} />
            ))}
          </div>
        )}

        {/* No results */}
        {results?.results && results.results.length === 0 && !isLoading && submittedQuery && (
          <div className="flex flex-col items-center py-16 text-center">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl mb-4"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <SearchIcon className="h-8 w-8 text-text-tertiary" />
            </div>
            <p className="text-sm font-semibold text-text-secondary">
              No results for &quot;{submittedQuery}&quot;
            </p>
            <p className="text-xs text-text-tertiary mt-1">Try a different search</p>
          </div>
        )}
      </div>
    </div>
  )
}
