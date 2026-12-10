import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Search as SearchIcon,
  X,
  Loader2,
  Clock,
  TrendingUp,
  ArrowUpRight,
  ArrowLeft,
  Disc3,
  User as UserIcon,
  Music,
  Play,
  Flame,
} from 'lucide-react'
import {
  searchMusic,
  getSearchSuggestions,
  getArtistDetails,
  getAlbumDetails,
  getTopCharts,
  type SearchFilters,
} from '@/api/search'
import { getSearchHistory, clearSearchHistory } from '@/api/history'
import { usePlayerStore } from '@/stores/playerStore'
import { useAuthStore } from '@/stores/authStore'
import { SongCard } from '@/components/SongCard'
import type {
  AlbumSearchResult,
  ArtistSearchResult,
  SearchCategory,
  SearchResult,
} from '@/types'

const CATEGORY_TABS: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
]

const DURATION_OPTS: [string, string][] = [
  ['', 'Any length'],
  ['short', 'Short'],
  ['medium', 'Medium'],
  ['long', 'Long'],
]

const CHART_COUNTRIES: { code: string; label: string }[] = [
  { code: 'ZZ', label: 'Global' },
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'UK' },
  { code: 'JP', label: 'Japan' },
  { code: 'KR', label: 'South Korea' },
]

const LOADING_QUIRKS = [
  'Tuning the guitars...',
  'Waking up the drummer...',
  'Warming up the vocal cords...',
  'Finding the perfect beat...',
  'Spinning the records...',
  'Connecting to the studio...',
  'Loading the vibe...',
]

const DEBOUNCE_MS = 500

type ActiveDetail =
  | { kind: 'artist'; id: string }
  | { kind: 'album'; id: string }
  | null

export function Search() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''

  const [localValue, setLocalValue] = useState(initialQuery)
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery)
  const [debouncedSuggestQuery, setDebouncedSuggestQuery] = useState('')
  const [category, setCategory] = useState<SearchCategory>('all')
  const [duration, setDuration] = useState<string>('')
  const [chartCountry, setChartCountry] = useState<string>('ZZ')
  const [isFocused, setIsFocused] = useState(false)
  const [activeDetail, setActiveDetail] = useState<ActiveDetail>(null)

  const inputRef = useRef<HTMLInputElement>(null)
  const debounceTimerRef = useRef<number | null>(null)
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = usePlayerStore((s) => s.addToQueue)

  const loadingQuirk = useMemo(() => {
    return LOADING_QUIRKS[Math.floor(Math.random() * LOADING_QUIRKS.length)]
  }, [submittedQuery])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (initialQuery && !submittedQuery) {
      setLocalValue(initialQuery)
      setSubmittedQuery(initialQuery)
    }
  }, [initialQuery, submittedQuery])

  // Debounce typing: only fire API after user pauses typing for DEBOUNCE_MS
  useEffect(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }

    const trimmed = localValue.trim()
    if (!trimmed) {
      setDebouncedSuggestQuery('')
      setSubmittedQuery('')
      return
    }

    if (trimmed === submittedQuery) return

    debounceTimerRef.current = window.setTimeout(() => {
      setDebouncedSuggestQuery(trimmed)
      setSubmittedQuery(trimmed)
      setActiveDetail(null)
      setSearchParams({ q: trimmed })
    }, DEBOUNCE_MS)

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current)
      }
    }
  }, [localValue, submittedQuery, setSearchParams])

  const { data: searchHistory } = useQuery({
    queryKey: ['search-history'],
    queryFn: () => getSearchHistory(8),
    enabled: !!user && !submittedQuery && !activeDetail,
    staleTime: 30_000,
  })

  const { data: suggestions = [] } = useQuery({
    queryKey: ['search-suggestions', debouncedSuggestQuery],
    queryFn: () => getSearchSuggestions(debouncedSuggestQuery),
    enabled: isFocused && debouncedSuggestQuery.length >= 2,
    staleTime: 60_000,
  })

  const { data: charts, isLoading: chartsLoading } = useQuery({
    queryKey: ['top-charts', chartCountry],
    queryFn: () => getTopCharts(chartCountry),
    enabled: !submittedQuery && !activeDetail,
    staleTime: 1000 * 60 * 15,
  })

  const {
    data: musicResults,
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey: ['search-music', submittedQuery, category, duration],
    queryFn: () =>
      searchMusic(
        submittedQuery,
        category,
        category === 'all' ? 15 : 20,
        duration as SearchFilters['duration'],
      ),
    enabled: !!submittedQuery && !activeDetail,
    staleTime: 1000 * 60 * 15,
    gcTime: 1000 * 60 * 60,
  })

  const { data: artistDetail, isLoading: artistLoading } = useQuery({
    queryKey: ['artist-detail', activeDetail?.kind === 'artist' ? activeDetail.id : ''],
    queryFn: () => getArtistDetails(activeDetail!.id),
    enabled: activeDetail?.kind === 'artist',
    staleTime: 1000 * 60 * 30,
  })

  const { data: albumDetail, isLoading: albumLoading } = useQuery({
    queryKey: ['album-detail', activeDetail?.kind === 'album' ? activeDetail.id : ''],
    queryFn: () => getAlbumDetails(activeDetail!.id),
    enabled: activeDetail?.kind === 'album',
    staleTime: 1000 * 60 * 60,
  })

  const runImmediateSearch = useCallback(
    (rawQuery: string) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = null
      }
      const q = rawQuery.trim()
      if (!q) return
      setLocalValue(q)
      setDebouncedSuggestQuery(q)
      setSubmittedQuery(q)
      setActiveDetail(null)
      setIsFocused(false)
      setSearchParams({ q })
    },
    [setSearchParams],
  )

  const handleClear = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    setLocalValue('')
    setDebouncedSuggestQuery('')
    setSubmittedQuery('')
    setActiveDetail(null)
    setSearchParams({})
    inputRef.current?.focus()
  }

  const handleClearHistory = async () => {
    await clearSearchHistory()
    queryClient.invalidateQueries({ queryKey: ['search-history'] })
  }

  const playTrackList = async (tracks: SearchResult[]) => {
    if (!tracks.length) return
    const [first, ...rest] = tracks
    await playTrack({
      video_id: first.video_id,
      title: first.title,
      channel: first.channel,
      thumbnail_url: first.thumbnail_url,
      duration: first.duration,
    })
    for (const track of rest) {
      await addToQueue({
        video_id: track.video_id,
        title: track.title,
        channel: track.channel,
        thumbnail_url: track.thumbnail_url,
        duration: track.duration,
      })
    }
  }

  const songs = musicResults?.songs ?? []
  const artists = musicResults?.artists ?? []
  const albums = musicResults?.albums ?? []
  const hasAnyResults = songs.length > 0 || artists.length > 0 || albums.length > 0

  return (
    <div className="relative h-full flex flex-col bg-black overflow-hidden">
      {/* Background Ambient Glow */}
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Search Header */}
      <div className="flex-none px-6 pt-12 pb-4 relative z-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <div className="w-8 h-[3px] bg-[#FF2D55] rounded-full mb-4" />
            <h1 className="font-bold text-white tracking-tight mb-1.5">
              {isLoading && submittedQuery && !activeDetail ? (
                <span className="text-[32px] md:text-[40px] animate-pulse">{loadingQuirk}</span>
              ) : (
                <span className="text-[36px] md:text-[44px] font-black">Search</span>
              )}
            </h1>
            <p className="text-[14px] font-medium text-white/40">
              Songs, artists, albums, and global top charts
            </p>
          </div>

          {/* Duration Filters (only when viewing songs/all results) */}
          {submittedQuery && !activeDetail && (category === 'all' || category === 'songs') && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 items-center">
              {DURATION_OPTS.map(([val, label]) => (
                <button
                  key={val}
                  className={`px-3.5 py-1.5 rounded-[8px] font-bold text-[12px] transition-all duration-200 whitespace-nowrap border ${
                    duration === val
                      ? 'bg-[#FF2D55] text-white border-[#FF2D55] shadow-[0_0_15px_rgba(255,45,85,0.3)]'
                      : 'bg-black/20 text-white/50 border-white/5 hover:bg-white/[0.05] hover:text-white/80'
                  } btn-press`}
                  onClick={() => setDuration(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Hero Search Bar + Debounced Suggestions Dropdown */}
        <div className="relative">
          <div
            className={`flex items-center gap-4 px-5 h-14 rounded-[12px] transition-all duration-300 shadow-lg ${
              isFocused
                ? 'bg-[#FF2D55]/[0.08] border border-[#FF2D55]/40 shadow-[0_0_30px_rgba(255,45,85,0.1)]'
                : 'bg-[#FF2D55]/[0.04] border border-[#FF2D55]/20 hover:bg-[#FF2D55]/[0.08]'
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
              aria-label="Search for songs, artists, or albums"
              value={localValue}
              onChange={(e) => setLocalValue(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => {
                // Delay blur so suggestion clicks register before closing
                window.setTimeout(() => setIsFocused(false), 150)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') runImmediateSearch(localValue)
                if (e.key === 'Escape') handleClear()
              }}
              placeholder="Search songs, artists, or albums..."
              autoComplete="off"
              spellCheck={false}
              className="flex-1 bg-transparent text-[15px] font-medium text-white placeholder:text-white/40 outline-none w-full"
            />
            {localValue && (
              <button
                className="flex-shrink-0 p-2 rounded-full bg-white/5 hover:bg-white/20 transition-colors duration-200"
                onClick={handleClear}
                aria-label="Clear search"
              >
                <X className="h-4 w-4 text-white/70" />
              </button>
            )}
          </div>

          {/* Suggestions Dropdown */}
          {isFocused && suggestions.length > 0 && localValue.trim().length >= 2 && (
            <div className="absolute left-0 right-0 mt-2 rounded-xl bg-neutral-900/95 backdrop-blur-xl border border-white/10 shadow-2xl overflow-hidden z-30">
              {suggestions.slice(0, 6).map((s) => (
                <button
                  key={s}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    runImmediateSearch(s)
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-[13px] font-medium text-white/75 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <SearchIcon className="h-3.5 w-3.5 text-white/35 flex-shrink-0" />
                  <span className="truncate">{s}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category Tabs */}
        {submittedQuery && !activeDetail && (
          <div className="flex items-center gap-2 mt-4 overflow-x-auto no-scrollbar">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCategory(tab.id)}
                className={`px-4 py-1.5 rounded-full text-[12px] font-bold transition-all btn-press ${
                  category === tab.id
                    ? 'bg-white text-black'
                    : 'bg-white/[0.06] text-white/60 hover:bg-white/[0.12] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Scroll Area */}
      <div className="flex-1 overflow-y-auto px-6 pb-8 relative z-10">
        {/* ── Artist Detail View ───────────────────────────────────── */}
        {activeDetail?.kind === 'artist' && (
          <div className="mt-2 space-y-6">
            <button
              onClick={() => setActiveDetail(null)}
              className="inline-flex items-center gap-2 text-[13px] font-bold text-white/60 hover:text-white transition-colors btn-press"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            {artistLoading ? (
              <div className="flex items-center gap-3 py-12 text-white/50">
                <Loader2 className="h-5 w-5 animate-spin text-[#FF2D55]" />
                <span className="text-sm font-semibold">Loading artist profile...</span>
              </div>
            ) : artistDetail ? (
              <div className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-center gap-6 p-6 rounded-2xl bg-white/[0.03] border border-white/10">
                  {artistDetail.thumbnail_url ? (
                    <img
                      src={artistDetail.thumbnail_url}
                      alt={artistDetail.name}
                      className="w-28 h-28 rounded-full object-cover shadow-xl border border-white/10 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-28 h-28 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                      <UserIcon className="h-10 w-10 text-white/40" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-black uppercase tracking-widest text-[#FF2D55]">Artist</span>
                    <h2 className="text-3xl font-black text-white truncate mt-1">{artistDetail.name}</h2>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-white/50 mt-1">
                      {artistDetail.subscribers && <span>{artistDetail.subscribers} subscribers</span>}
                      {artistDetail.views && <span>{artistDetail.views}</span>}
                    </div>
                    {artistDetail.songs.length > 0 && (
                      <button
                        onClick={() => playTrackList(artistDetail.songs)}
                        className="mt-4 inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#FF2D55] text-white text-xs font-bold hover:brightness-110 transition-all btn-press"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Play Top Songs
                      </button>
                    )}
                  </div>
                </div>

                {artistDetail.songs.length > 0 && (
                  <section>
                    <h3 className="text-[16px] font-bold text-white mb-3">Top Songs</h3>
                    <div className="flex flex-col gap-2">
                      {artistDetail.songs.map((track, idx) => (
                        <SongCard key={track.video_id} result={track} index={idx} />
                      ))}
                    </div>
                  </section>
                )}

                {artistDetail.albums.length > 0 && (
                  <section>
                    <h3 className="text-[16px] font-bold text-white mb-3">Albums</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {artistDetail.albums.map((alb) => (
                        <AlbumCard
                          key={alb.browse_id}
                          album={alb}
                          onSelect={() => setActiveDetail({ kind: 'album', id: alb.browse_id })}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {artistDetail.singles.length > 0 && (
                  <section>
                    <h3 className="text-[16px] font-bold text-white mb-3">Singles & EPs</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {artistDetail.singles.map((s) => (
                        <AlbumCard
                          key={s.browse_id}
                          album={s}
                          onSelect={() => setActiveDetail({ kind: 'album', id: s.browse_id })}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* ── Album Detail View ────────────────────────────────────── */}
        {activeDetail?.kind === 'album' && (
          <div className="mt-2 space-y-6">
            <button
              onClick={() => setActiveDetail(null)}
              className="inline-flex items-center gap-2 text-[13px] font-bold text-white/60 hover:text-white transition-colors btn-press"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            {albumLoading ? (
              <div className="flex items-center gap-3 py-12 text-white/50">
                <Loader2 className="h-5 w-5 animate-spin text-[#FF2D55]" />
                <span className="text-sm font-semibold">Loading album tracks...</span>
              </div>
            ) : albumDetail ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-6 p-6 rounded-2xl bg-white/[0.03] border border-white/10">
                  {albumDetail.thumbnail_url ? (
                    <img
                      src={albumDetail.thumbnail_url}
                      alt={albumDetail.title}
                      className="w-32 h-32 rounded-xl object-cover shadow-xl border border-white/10 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
                      <Disc3 className="h-10 w-10 text-white/40" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-black uppercase tracking-widest text-[#FF2D55]">
                      {albumDetail.type}
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-black text-white truncate mt-1">
                      {albumDetail.title}
                    </h2>
                    <p className="text-sm font-semibold text-white/60 mt-1">
                      {albumDetail.artist}
                      {albumDetail.year ? ` · ${albumDetail.year}` : ''}
                      {albumDetail.track_count ? ` · ${albumDetail.track_count} tracks` : ''}
                    </p>
                    {albumDetail.tracks.length > 0 && (
                      <button
                        onClick={() => playTrackList(albumDetail.tracks)}
                        className="mt-4 inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#FF2D55] text-white text-xs font-bold hover:brightness-110 transition-all btn-press"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Play Album
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {albumDetail.tracks.map((track, idx) => (
                    <SongCard key={`${track.video_id}-${idx}`} result={track} index={idx} />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ── Landing View: Recent Searches + Top Charts ─────────────── */}
        {!submittedQuery && !activeDetail && (
          <div className="mt-4 space-y-8">
            {/* Recent Searches */}
            {searchHistory && searchHistory.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-white/70" strokeWidth={1.8} />
                    <span className="text-[15px] font-bold text-white tracking-tight">Recent Searches</span>
                  </div>
                  <button
                    className="text-[12px] font-semibold text-white/50 hover:text-white transition-colors btn-press"
                    onClick={handleClearHistory}
                  >
                    Clear all
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {searchHistory.map((item: string, i: number) => (
                    <button
                      key={i}
                      className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/5 transition-all text-[13px] font-medium text-white/70 hover:text-white"
                      onClick={() => runImmediateSearch(item)}
                    >
                      <Clock className="h-3.5 w-3.5 text-white/40 group-hover:text-white/70" />
                      <span>{item}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-white/25 group-hover:text-white/70" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Top Charts */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Flame className="h-5 w-5 text-[#FF2D55]" />
                  <h2 className="text-[18px] font-black text-white tracking-tight">Top Charts</h2>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {CHART_COUNTRIES.map((c) => (
                    <button
                      key={c.code}
                      onClick={() => setChartCountry(c.code)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all whitespace-nowrap ${
                        chartCountry === c.code
                          ? 'bg-[#FF2D55] text-white'
                          : 'bg-white/[0.05] text-white/55 hover:bg-white/[0.1] hover:text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {chartsLoading ? (
                <div className="flex items-center gap-3 py-10 text-white/45">
                  <Loader2 className="h-5 w-5 animate-spin text-[#FF2D55]" />
                  <span className="text-sm font-semibold">Loading Top Charts...</span>
                </div>
              ) : charts && (charts.artists.length > 0 || charts.songs.length > 0) ? (
                <div className="space-y-6">
                  {charts.artists.length > 0 && (
                    <div>
                      <h3 className="text-[13px] font-bold uppercase tracking-wider text-white/45 mb-3">
                        Charting Artists
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
                        {charts.artists.slice(0, 6).map((artist) => (
                          <ArtistCard
                            key={artist.browse_id}
                            artist={artist}
                            onSelect={() => setActiveDetail({ kind: 'artist', id: artist.browse_id })}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {charts.songs.length > 0 && (
                    <div>
                      <h3 className="text-[13px] font-bold uppercase tracking-wider text-white/45 mb-3">
                        Top Songs
                      </h3>
                      <div className="flex flex-col gap-2">
                        {charts.songs.slice(0, 15).map((track, idx) => (
                          <SongCard key={track.video_id} result={track} index={idx} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-14 px-4 border border-white/5 rounded-3xl bg-white/[0.01] border-dashed">
                  <TrendingUp className="h-8 w-8 text-white/20 mb-3" />
                  <p className="text-sm font-semibold text-white/40">Charts unavailable right now.</p>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ── Search Loading Skeletons ─────────────────────────────── */}
        {submittedQuery && !activeDetail && isLoading && (
          <div className="flex flex-col gap-2 mt-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-3 rounded-xl">
                <div className="w-14 h-14 rounded-lg bg-white/5 skeleton flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-white/5 skeleton rounded w-1/3" />
                  <div className="h-3 bg-white/5 skeleton rounded w-1/4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Search Error ─────────────────────────────────────────── */}
        {submittedQuery && !activeDetail && error && (
          <div className="mt-6 rounded-2xl p-5 flex items-center gap-4 bg-red-500/10 border border-red-500/20">
            <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
              <X className="h-5 w-5 text-red-500" />
            </div>
            <div className="flex flex-col">
              <span className="text-[15px] font-bold text-red-400">Search failed</span>
              <span className="text-[13px] font-semibold text-white/50">
                Check your connection and try again.
              </span>
            </div>
          </div>
        )}

        {/* ── Search Results ───────────────────────────────────────── */}
        {submittedQuery && !activeDetail && !isLoading && musicResults && (
          <div className="space-y-8 mt-4">
            {(category === 'all' || category === 'artists') && artists.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <UserIcon className="h-4 w-4 text-[#FF2D55]" />
                  <h2 className="text-[15px] font-bold text-white">Artists</h2>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {(category === 'all' ? artists.slice(0, 5) : artists).map((artist) => (
                    <ArtistCard
                      key={artist.browse_id}
                      artist={artist}
                      onSelect={() => setActiveDetail({ kind: 'artist', id: artist.browse_id })}
                    />
                  ))}
                </div>
              </section>
            )}

            {(category === 'all' || category === 'albums') && albums.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <Disc3 className="h-4 w-4 text-[#FF2D55]" />
                  <h2 className="text-[15px] font-bold text-white">Albums</h2>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {(category === 'all' ? albums.slice(0, 5) : albums).map((album) => (
                    <AlbumCard
                      key={album.browse_id}
                      album={album}
                      onSelect={() => setActiveDetail({ kind: 'album', id: album.browse_id })}
                    />
                  ))}
                </div>
              </section>
            )}

            {(category === 'all' || category === 'songs') && songs.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <Music className="h-4 w-4 text-[#FF2D55]" />
                  <h2 className="text-[15px] font-bold text-white">Songs</h2>
                </div>
                <div className="flex flex-col gap-2">
                  {songs.map((track, index) => (
                    <SongCard key={track.video_id} result={track} index={index} />
                  ))}
                </div>
              </section>
            )}

            {!hasAnyResults && (
              <div className="flex flex-col items-center justify-center py-20 px-4 border border-white/5 rounded-3xl bg-white/[0.01] border-dashed">
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <SearchIcon className="h-8 w-8 text-white/20" />
                </div>
                <p className="text-[17px] font-black text-white/50 text-center mb-1">
                  No results for &quot;{submittedQuery}&quot;
                </p>
                <p className="text-[13px] font-semibold text-white/30 text-center">
                  Try another keyword or switch category tab.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function ArtistCard({
  artist,
  onSelect,
}: {
  artist: ArtistSearchResult
  onSelect: () => void
}) {
  return (
    <button
      onClick={onSelect}
      className="group flex flex-col items-center text-center p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 hover:border-white/15 transition-all btn-press"
    >
      <div className="relative w-24 h-24 rounded-full overflow-hidden bg-white/10 mb-3 shadow-lg">
        {artist.thumbnail_url ? (
          <img
            src={artist.thumbnail_url}
            alt={artist.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <UserIcon className="h-8 w-8 text-white/30" />
          </div>
        )}
        {artist.rank && (
          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full bg-black/80 text-[10px] font-black text-[#FF2D55] border border-white/10">
            #{artist.rank}
          </span>
        )}
      </div>
      <span className="text-[13px] font-bold text-white truncate w-full">{artist.name}</span>
      {artist.subscribers && (
        <span className="text-[11px] font-medium text-white/45 truncate w-full mt-0.5">
          {artist.subscribers}
        </span>
      )}
    </button>
  )
}

function AlbumCard({
  album,
  onSelect,
}: {
  album: AlbumSearchResult
  onSelect: () => void
}) {
  return (
    <button
      onClick={onSelect}
      className="group flex flex-col text-left p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 hover:border-white/15 transition-all btn-press"
    >
      <div className="w-full aspect-square rounded-xl overflow-hidden bg-white/10 mb-3 shadow-lg">
        {album.thumbnail_url ? (
          <img
            src={album.thumbnail_url}
            alt={album.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Disc3 className="h-8 w-8 text-white/30" />
          </div>
        )}
      </div>
      <span className="text-[13px] font-bold text-white truncate w-full">{album.title}</span>
      <span className="text-[11px] font-medium text-white/45 truncate w-full mt-0.5">
        {album.artist}
        {album.year ? ` · ${album.year}` : ''}
      </span>
    </button>
  )
}
