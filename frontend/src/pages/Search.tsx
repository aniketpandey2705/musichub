import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Search as SearchIcon, X, Loader2, Clock, TrendingUp, ArrowUpRight } from 'lucide-react'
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

const LOADING_QUIRKS = [
  "Tuning the guitars...",
  "Waking up the drummer...",
  "Warming up the vocal cords...",
  "Finding the perfect beat...",
  "Spinning the records...",
  "Connecting to the studio...",
  "Loading the vibe..."
]

export function Search() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''

  const [localValue, setLocalValue] = useState(initialQuery)
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery)
  const [duration, setDuration] = useState<string>('')
  const [sort, setSort] = useState<string>('relevance')
  const [isFocused, setIsFocused] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const user = useAuthStore(s => s.user)
  const currentTrack = usePlayerStore(s => s.activeTrack)

  const loadingQuirk = useMemo(() => {
    return LOADING_QUIRKS[Math.floor(Math.random() * LOADING_QUIRKS.length)]
  }, [submittedQuery])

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

  const handleSubmit = useCallback(async () => {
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
    <div className="relative h-full flex flex-col bg-black overflow-hidden">
      {/* Background Ambient Glows */}
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Search Header */}
      <div className="flex-none px-6 pt-12 pb-6 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6">
          <div>
            <div className="w-8 h-[3px] bg-[#FF2D55] rounded-full mb-4" />
            <h1 className="font-bold text-white tracking-tight mb-2">
              {isLoading && submittedQuery ? (
                <span className="text-[32px] md:text-[40px] animate-pulse">{loadingQuirk}</span>
              ) : (
                <span className="text-[40px] md:text-[48px] font-black">Search</span>
              )}
            </h1>
            <p className="text-[14px] font-medium text-white/40">
              Songs, artists, albums, playlists and more
            </p>
          </div>
          
          {/* Filters moved to top right */}
          {submittedQuery && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 items-center mask-linear-fade">
              {DURATION_OPTS.map(([val, label]) => (
                <button
                  key={val}
                  className={`px-4 py-2 rounded-full font-bold text-[12px] transition-all duration-300 whitespace-nowrap border ${
                    duration === val
                      ? 'bg-[#FF2D55] text-white border-[#FF2D55] shadow-[0_0_15px_rgba(255,45,85,0.3)]'
                      : 'bg-black/20 text-white/50 border-white/5 hover:bg-white/[0.05] hover:text-white/80'
                  } btn-press`}
                  onClick={() => setDuration(val)}
                >
                  {label}
                </button>
              ))}
              <div className="w-px h-5 bg-white/10 flex-shrink-0 mx-1" />
              {SORT_OPTS.map(([val, label]) => (
                <button
                  key={val}
                  className={`px-4 py-2 rounded-full font-bold text-[12px] transition-all duration-300 whitespace-nowrap border ${
                    sort === val
                      ? 'bg-[#FF2D55] text-white border-[#FF2D55] shadow-[0_0_15px_rgba(255,45,85,0.3)]'
                      : 'bg-black/20 text-white/50 border-white/5 hover:bg-white/[0.05] hover:text-white/80'
                  } btn-press`}
                  onClick={() => setSort(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Hero Search Bar */}
        <div 
          className={`flex items-center gap-4 px-5 h-14 rounded-full transition-all duration-300 shadow-lg group ${
            isFocused ? 'bg-[#FF2D55]/[0.08] border border-[#FF2D55]/40 shadow-[0_0_30px_rgba(255,45,85,0.1)]' : 'bg-[#FF2D55]/[0.04] border border-[#FF2D55]/20 hover:bg-[#FF2D55]/[0.08]'
          }`}
        >
          {isLoading || isFetching ? (
            <Loader2 className="h-5 w-5 text-accent animate-spin flex-shrink-0" />
          ) : (
            <SearchIcon className="h-5 w-5 flex-shrink-0 text-[#FF2D55]" />
          )}
          <input
            ref={inputRef}
            type="text"
            id="search-input"
            aria-label="Search for songs"
            value={localValue}
            onChange={(e) => setLocalValue(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit()
              if (e.key === 'Escape') handleClear()
            }}
            placeholder="Search your vibe..."
            autoComplete="off"
            spellCheck={false}
            className="flex-1 bg-transparent text-[15px] font-medium text-white placeholder:text-white/40 outline-none w-full"
          />
          {localValue && (
            <button
              className="flex-shrink-0 p-2 rounded-full bg-white/5 hover:bg-white/20 transition-colors duration-300"
              onClick={handleClear}
              aria-label="Clear search"
            >
              <X className="h-5 w-5 text-white/70" />
            </button>
          )}
        </div>
      </div>

        {/* Old Filter Pills location - removed */}

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-6 pb-6 relative z-10">

        {/* Search history */}
        {!submittedQuery && searchHistory && searchHistory.length > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-4 px-2">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-white/80" strokeWidth={1.5} />
                <span className="text-[15px] font-bold text-white tracking-tight">Recent Searches</span>
              </div>
              <button
                className="text-[12px] font-semibold text-white/50 hover:text-white transition-colors btn-press"
                onClick={handleClearHistory}
              >
                Clear all
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {searchHistory.map((item: string, i: number) => (
                <button
                  key={i}
                  className="group flex items-center justify-between p-2 pr-5 rounded-full bg-white/[0.02] hover:bg-white/[0.05] border border-transparent hover:border-white/5 transition-all duration-300 text-left w-full"
                  onClick={() => {
                    setLocalValue(item)
                    setSubmittedQuery(item)
                  }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-white/[0.04] flex items-center justify-center flex-shrink-0 group-hover:bg-white/[0.08] transition-colors">
                      <Clock className="h-4 w-4 text-white/40 group-hover:text-white/80 transition-colors" />
                    </div>
                    <span className="text-[14px] font-medium text-white/60 group-hover:text-white transition-colors">{item}</span>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-white/20 group-hover:text-white/60 transition-colors" />
                </button>
              ))}
            </div>
          </div>
        )}

      {/* Empty / suggest state */}
      {!submittedQuery && (!searchHistory || searchHistory.length === 0) && (
        <div className="flex flex-col items-center justify-center py-20 px-4 border border-white/5 rounded-3xl bg-white/[0.01] border-dashed mt-4">
          <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mb-6 shadow-inner">
            <TrendingUp className="h-10 w-10 text-white/20" />
          </div>
          <p className="text-[17px] font-black text-white/50 text-center mb-1">Search Your Vibe</p>
          <p className="text-[14px] font-semibold text-white/30 text-center max-w-[280px]">Search for songs, artists, or albums to start listening.</p>
        </div>
      )}

      {/* Loading skeletons */}
      {isLoading && submittedQuery && (
        <div className="flex flex-col gap-2 mt-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 p-3 rounded-xl border border-transparent">
                <div className="w-14 h-14 rounded-lg bg-white/5 skeleton flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-white/5 skeleton rounded w-1/3" />
                  <div className="h-3 bg-white/5 skeleton rounded w-1/4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-6 rounded-2xl p-5 flex items-center gap-4 bg-red-500/10 border border-red-500/20 shadow-[0_0_30px_rgba(255,0,0,0.1)]">
            <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
              <X className="h-5 w-5 text-red-500" />
            </div>
            <div className="flex flex-col">
              <span className="text-[15px] font-bold text-red-400">Search failed</span>
              <span className="text-[13px] font-semibold text-white/50">Check your connection and try again.</span>
            </div>
          </div>
        )}

        {/* Results list */}
        {results?.results && results.results.length > 0 && !isLoading && (
          <div className="flex flex-col gap-2 mt-2">
            {results.results.map((track: any, index: number) => (
              <SongCard key={track.video_id} result={track} index={index} />
            ))}
          </div>
        )}

        {/* No results */}
        {results?.results && results.results.length === 0 && !isLoading && submittedQuery && (
          <div className="flex flex-col items-center justify-center py-20 px-4 border border-white/5 rounded-3xl bg-white/[0.01] border-dashed mt-4">
            <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mb-6 shadow-inner">
              <SearchIcon className="h-10 w-10 text-white/20" />
            </div>
            <p className="text-[17px] font-black text-white/50 text-center mb-1">
              No results for &quot;{submittedQuery}&quot;
            </p>
            <p className="text-[14px] font-semibold text-white/30 text-center">Try a different search term or check spelling.</p>
          </div>
        )}
      </div>
    </div>
  )
}
