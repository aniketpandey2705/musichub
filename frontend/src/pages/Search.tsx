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
  ChevronRight,
  ListPlus,
  Plus,
  Check,
} from 'lucide-react'
import {
  searchMusic,
  getSearchSuggestions,
  getArtistDetails,
  getAlbumDetails,
  getTopCharts,
  type SearchFilters,
} from '@/api/search'
import { createPlaylist, getPlaylists, addSongToPlaylist } from '@/api/playlists'
import { getSearchHistory, clearSearchHistory } from '@/api/history'
import { usePlayerStore } from '@/stores/playerStore'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'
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
  | { kind: 'artist'; id: string; name?: string }
  | { kind: 'album'; id: string }
  | null

export function Search() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''
  const initialAlbumId = searchParams.get('album') ?? ''

  const [localValue, setLocalValue] = useState(initialQuery)
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery)
  const [debouncedSuggestQuery, setDebouncedSuggestQuery] = useState('')
  const [category, setCategory] = useState<SearchCategory>('all')
  const [duration, setDuration] = useState<string>('')
  const [chartCountry, setChartCountry] = useState<string>('ZZ')
  const [isFocused, setIsFocused] = useState(false)
  const [activeDetail, setActiveDetail] = useState<ActiveDetail>(null)
  const [showSaveMenu, setShowSaveMenu] = useState(false)
  const [isSavingAlbum, setIsSavingAlbum] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const debounceTimerRef = useRef<number | null>(null)
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const activeTrack = usePlayerStore((s) => s.activeTrack)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const pushToast = useToastStore((s) => s.pushToast)

  const loadingQuirk = useMemo(() => {
    return LOADING_QUIRKS[Math.floor(Math.random() * LOADING_QUIRKS.length)]
  }, [submittedQuery])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (initialQuery !== submittedQuery) {
      setLocalValue(initialQuery)
      setSubmittedQuery(initialQuery)
    }
  }, [initialQuery])

  useEffect(() => {
    if (initialAlbumId) {
      setActiveDetail({ kind: 'album', id: initialAlbumId })
    }
  }, [initialAlbumId])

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
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 5,
  })

  const {
    data: artistDetail,
    isLoading: artistLoading,
    error: artistError,
  } = useQuery({
    queryKey: ['artist-detail', activeDetail?.kind === 'artist' ? activeDetail.id : ''],
    queryFn: () =>
      getArtistDetails(
        activeDetail!.id,
        activeDetail?.kind === 'artist' ? activeDetail.name : undefined,
      ),
    enabled: activeDetail?.kind === 'artist',
    staleTime: 1000 * 60 * 30,
  })

  const {
    data: albumDetail,
    isLoading: albumLoading,
    error: albumError,
  } = useQuery({
    queryKey: ['album-detail', activeDetail?.kind === 'album' ? activeDetail.id : ''],
    queryFn: () => getAlbumDetails(activeDetail!.id),
    enabled: activeDetail?.kind === 'album',
    staleTime: 1000 * 60 * 60,
  })

  const { data: userPlaylists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: getPlaylists,
    enabled: !!user && showSaveMenu,
    staleTime: 30_000,
  })

  useEffect(() => {
    setShowSaveMenu(false)
  }, [activeDetail])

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

  const handleSaveAlbumToPlaylist = async (target: { id: string; title: string } | 'new') => {
    if (!albumDetail || !albumDetail.tracks.length || isSavingAlbum) return
    if (!user) {
      pushToast('info', 'Sign in to save albums to a playlist.')
      return
    }

    setIsSavingAlbum(true)
    try {
      let playlistId: string
      let playlistTitle: string

      if (target === 'new') {
        const created = await createPlaylist(albumDetail.title)
        playlistId = created.id
        playlistTitle = created.title
      } else {
        playlistId = target.id
        playlistTitle = target.title
      }

      let added = 0
      for (const track of albumDetail.tracks) {
        try {
          await addSongToPlaylist(playlistId, {
            video_id: track.video_id,
            title: track.title,
            channel: track.channel,
            thumbnail_url: track.thumbnail_url,
            duration: track.duration,
          })
          added += 1
        } catch {
          // Skip duplicate or individual track failure and continue
        }
      }

      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      setShowSaveMenu(false)
      pushToast('success', `Saved ${added} ${added === 1 ? 'track' : 'tracks'} to "${playlistTitle}"`)
    } catch {
      pushToast('error', 'Failed to save album to playlist.')
    } finally {
      setIsSavingAlbum(false)
    }
  }

  const songs = musicResults?.songs ?? []
  const artists = musicResults?.artists ?? []
  const albums = musicResults?.albums ?? []
  const hasAnyResults = songs.length > 0 || artists.length > 0 || albums.length > 0

  // Pick a spotlight result for the "All" tab: prefer top artist if query matches closely, else top song
  const spotlightArtist = artists[0] ?? null
  const spotlightSong = songs[0] ?? null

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

          {/* Duration Filters */}
          {submittedQuery && !activeDetail && (category === 'all' || category === 'songs') && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 items-center">
              {DURATION_OPTS.map(([val, label]) => (
                <button
                  key={val}
                  className={`px-3.5 py-1.5 rounded-full font-bold text-[12px] transition-all duration-200 whitespace-nowrap border ${
                    duration === val
                      ? 'bg-[#FF2D55] text-white border-[#FF2D55] shadow-[0_0_15px_rgba(255,45,85,0.3)]'
                      : 'bg-transparent border-transparent text-white/50 hover:bg-white/[0.07] hover:border-white/10 hover:text-white'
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
            className={`flex items-center gap-3.5 px-6 h-14 rounded-full border transition-all duration-200 ${
              isFocused
                ? 'bg-white/[0.08] border-accent/55 ring-4 ring-accent/10 shadow-[0_8px_32px_rgba(0,0,0,0.45)]'
                : 'bg-white/[0.04] border-white/[0.1] hover:bg-white/[0.07] hover:border-white/[0.18]'
            }`}
          >
            {isLoading || isFetching ? (
              <Loader2 className="h-[18px] w-[18px] text-accent animate-spin flex-shrink-0" />
            ) : (
              <SearchIcon className={`h-[18px] w-[18px] flex-shrink-0 transition-colors ${isFocused ? 'text-accent' : 'text-white/45'}`} />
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
            <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-black/90 backdrop-blur-2xl border border-white/[0.1] shadow-2xl overflow-hidden z-30">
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
                className={`px-4 py-1.5 rounded-full text-[12px] font-bold transition-all border btn-press ${
                  category === tab.id
                    ? 'bg-white text-black border-white shadow-sm'
                    : 'bg-transparent border-transparent text-white/55 hover:bg-white/[0.08] hover:border-white/15 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Scroll Area */}
      <div className={`flex-1 overflow-y-auto px-6 relative z-10 ${activeTrack ? 'pb-32' : 'pb-10'}`}>
        {/* ── Artist Detail View ───────────────────────────────────── */}
        {activeDetail?.kind === 'artist' && (
          <div className="mt-2 space-y-6">
            <button
              onClick={() => setActiveDetail(null)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-[12px] font-bold text-white/70 hover:text-white transition-all btn-press"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            {artistLoading ? (
              <DetailSkeleton kind="artist" />
            ) : artistError ? (
              <div className="rounded-2xl p-5 flex items-center gap-4 bg-red-500/10 border border-red-500/20">
                <X className="h-5 w-5 text-red-500 flex-shrink-0" />
                <div className="flex flex-col">
                  <span className="text-[15px] font-bold text-red-400">Could not load artist</span>
                  <span className="text-[13px] font-semibold text-white/50">Please try again in a moment.</span>
                </div>
              </div>
            ) : artistDetail ? (
              <div className="space-y-8">
                <div className="relative overflow-hidden flex flex-col sm:flex-row sm:items-center gap-6 p-6 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
                  {artistDetail.thumbnail_url && (
                    <img
                      src={artistDetail.thumbnail_url}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-125 pointer-events-none"
                    />
                  )}
                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-6 w-full">
                    {artistDetail.thumbnail_url ? (
                      <img
                        src={artistDetail.thumbnail_url}
                        alt={artistDetail.name}
                        className="w-28 h-28 rounded-full object-cover shadow-2xl border border-white/15 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-28 h-28 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                        <UserIcon className="h-10 w-10 text-white/40" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FF2D55]/15 border border-[#FF2D55]/30 text-[10px] font-black uppercase tracking-widest text-[#FF2D55]">
                        Artist
                      </span>
                      <h2 className="text-3xl font-black text-white truncate mt-2">{artistDetail.name}</h2>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-white/55 mt-1">
                        {artistDetail.subscribers && <span>{artistDetail.subscribers} subscribers</span>}
                        {artistDetail.views && <span>{artistDetail.views}</span>}
                      </div>
                      {artistDetail.songs.length > 0 && (
                        <button
                          onClick={() => playTrackList(artistDetail.songs)}
                          className="mt-4 inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#FF2D55] text-white text-xs font-bold shadow-[0_0_20px_rgba(255,45,85,0.35)] hover:brightness-110 transition-all btn-press"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Play Top Songs
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {artistDetail.songs.length > 0 && (
                  <section>
                    <SectionHeading title="Top Songs" icon={<Music className="h-4 w-4 text-[#FF2D55]" />} />
                    <div className="flex flex-col gap-1.5">
                      {artistDetail.songs.map((track, idx) => (
                        <SongCard key={track.video_id} result={track} index={idx} />
                      ))}
                    </div>
                  </section>
                )}

                {artistDetail.albums.length > 0 && (
                  <section>
                    <SectionHeading title="Albums" icon={<Disc3 className="h-4 w-4 text-[#FF2D55]" />} />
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
                    <SectionHeading title="Singles & EPs" icon={<Disc3 className="h-4 w-4 text-[#FF2D55]" />} />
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
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-[12px] font-bold text-white/70 hover:text-white transition-all btn-press"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            {albumLoading ? (
              <DetailSkeleton kind="album" />
            ) : albumError ? (
              <div className="rounded-2xl p-5 flex items-center gap-4 bg-red-500/10 border border-red-500/20">
                <X className="h-5 w-5 text-red-500 flex-shrink-0" />
                <div className="flex flex-col">
                  <span className="text-[15px] font-bold text-red-400">Could not load album</span>
                  <span className="text-[13px] font-semibold text-white/50">Please try again in a moment.</span>
                </div>
              </div>
            ) : albumDetail ? (
              <div className="space-y-6">
                <div className="relative z-20 flex flex-col sm:flex-row sm:items-center gap-6 p-6 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
                  {albumDetail.thumbnail_url && (
                    <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
                      <img
                        src={albumDetail.thumbnail_url}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-125"
                      />
                    </div>
                  )}
                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-6 w-full">
                    {albumDetail.thumbnail_url ? (
                      <img
                        src={albumDetail.thumbnail_url}
                        alt={albumDetail.title}
                        className="w-32 h-32 rounded-xl object-cover shadow-2xl border border-white/15 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-32 h-32 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
                        <Disc3 className="h-10 w-10 text-white/40" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">
                        {albumDetail.type}
                        {albumDetail.year ? ` · ${albumDetail.year}` : ''}
                      </p>
                      <h2 className="text-2xl sm:text-3xl font-black text-white truncate mt-1.5">
                        {albumDetail.title}
                      </h2>
                      <p className="text-sm font-semibold text-white/60 mt-1">
                        {albumDetail.artist}
                        {albumDetail.track_count ? ` · ${albumDetail.track_count} tracks` : ''}
                      </p>
                      {albumDetail.tracks.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-3 relative">
                          <button
                            onClick={() => playTrackList(albumDetail.tracks)}
                            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#FF2D55] text-white text-xs font-bold shadow-[0_0_20px_rgba(255,45,85,0.35)] hover:brightness-110 transition-all btn-press"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            Play Album
                          </button>

                          <div className="relative">
                            <button
                              onClick={() => {
                                if (!user) {
                                  pushToast('info', 'Sign in to save albums to a playlist.')
                                  return
                                }
                                setShowSaveMenu((v) => !v)
                              }}
                              disabled={isSavingAlbum}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white text-xs font-bold transition-all btn-press disabled:opacity-50"
                            >
                              {isSavingAlbum ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ListPlus className="h-3.5 w-3.5" />
                              )}
                              {isSavingAlbum ? 'Saving...' : 'Save to Playlist'}
                            </button>

                            {showSaveMenu && (
                              <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-neutral-900/95 backdrop-blur-xl border border-white/15 shadow-2xl p-2 z-40">
                                <button
                                  onClick={() => handleSaveAlbumToPlaylist('new')}
                                  disabled={isSavingAlbum}
                                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-[#FF2D55] hover:bg-white/10 transition-colors"
                                >
                                  <Plus className="h-4 w-4 flex-shrink-0" />
                                  <span className="truncate">New playlist: &quot;{albumDetail.title}&quot;</span>
                                </button>

                                {userPlaylists.length > 0 && (
                                  <div className="my-1.5 border-t border-white/10" />
                                )}

                                <div className="max-h-48 overflow-y-auto space-y-0.5">
                                  {userPlaylists.map((pl) => (
                                    <button
                                      key={pl.id}
                                      onClick={() => handleSaveAlbumToPlaylist({ id: pl.id, title: pl.title })}
                                      disabled={isSavingAlbum}
                                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                                    >
                                      <span className="truncate">{pl.title}</span>
                                      <Check className="h-3.5 w-3.5 text-white/25 flex-shrink-0" />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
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
                      className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] transition-all text-[13px] font-medium text-white/70 hover:text-white"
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

            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[18px] font-black text-white tracking-tight">Top Charts</h2>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {CHART_COUNTRIES.map((c) => (
                    <button
                      key={c.code}
                      onClick={() => setChartCountry(c.code)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap border ${
                        chartCountry === c.code
                          ? 'bg-[#FF2D55] border-[#FF2D55] text-white'
                          : 'bg-transparent border-transparent text-white/50 hover:bg-white/[0.08] hover:border-white/15 hover:text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {chartsLoading ? (
                <ChartsSkeleton />
              ) : charts && (charts.artists.length > 0 || charts.songs.length > 0) ? (
                <div className="space-y-7">
                  {charts.artists.length > 0 && (
                    <div>
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-white/45 mb-3">
                        Charting Artists
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
                        {charts.artists.slice(0, 6).map((artist) => (
                          <ArtistCard
                            key={artist.browse_id}
                            artist={artist}
                            onSelect={() =>
                              setActiveDetail({ kind: 'artist', id: artist.browse_id, name: artist.name })
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {charts.songs.length > 0 && (
                    <div>
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-white/45 mb-3">
                        Top Songs
                      </h3>
                      <div className="flex flex-col gap-1.5">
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

        {/* ── Search Dummy Loading Skeletons ───────────────────────── */}
        {submittedQuery && !activeDetail && isLoading && (
          <SearchResultsSkeleton category={category} />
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
            {/* Spotlight + Top Songs split layout in 'all' mode */}
            {category === 'all' && (spotlightArtist || spotlightSong) && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Top Result Spotlight */}
                <div className="lg:col-span-4 flex flex-col">
                  <SectionHeading title="Top Result" icon={<Flame className="h-4 w-4 text-[#FF2D55]" />} />
                  <div className="flex-1 flex">
                    {spotlightArtist ? (
                      <SpotlightArtistCard
                        artist={spotlightArtist}
                        onSelect={() =>
                          setActiveDetail({
                            kind: 'artist',
                            id: spotlightArtist.browse_id,
                            name: spotlightArtist.name,
                          })
                        }
                      />
                    ) : spotlightSong ? (
                      <SpotlightSongCard
                        song={spotlightSong}
                        onPlay={() =>
                          playTrack({
                            video_id: spotlightSong.video_id,
                            title: spotlightSong.title,
                            channel: spotlightSong.channel,
                            thumbnail_url: spotlightSong.thumbnail_url,
                            duration: spotlightSong.duration,
                          })
                        }
                      />
                    ) : null}
                  </div>
                </div>

                {/* Top Songs */}
                {songs.length > 0 && (
                  <div className="lg:col-span-8 flex flex-col">
                    <SectionHeading
                      title="Songs"
                      icon={<Music className="h-4 w-4 text-[#FF2D55]" />}
                      actionLabel={songs.length > 4 ? 'See all' : undefined}
                      onAction={() => setCategory('songs')}
                    />
                    <div className="flex flex-col gap-1.5 flex-1 justify-between">
                      {songs.slice(0, 4).map((track, index) => (
                        <SongCard key={track.video_id} result={track} index={index} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Artists Grid */}
            {(category === 'all' || category === 'artists') && artists.length > 0 && (
              <section>
                <SectionHeading
                  title="Artists"
                  icon={<UserIcon className="h-4 w-4 text-[#FF2D55]" />}
                  actionLabel={category === 'all' && artists.length > 5 ? 'See all' : undefined}
                  onAction={() => setCategory('artists')}
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {(category === 'all' ? artists.slice(0, 5) : artists).map((artist) => (
                    <ArtistCard
                      key={artist.browse_id}
                      artist={artist}
                      onSelect={() =>
                        setActiveDetail({ kind: 'artist', id: artist.browse_id, name: artist.name })
                      }
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Albums Grid */}
            {(category === 'all' || category === 'albums') && albums.length > 0 && (
              <section>
                <SectionHeading
                  title="Albums"
                  icon={<Disc3 className="h-4 w-4 text-[#FF2D55]" />}
                  actionLabel={category === 'all' && albums.length > 5 ? 'See all' : undefined}
                  onAction={() => setCategory('albums')}
                />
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

            {/* Songs List (full list in 'songs' tab, or remaining songs in 'all' tab) */}
            {category === 'songs' && songs.length > 0 && (
              <section>
                <SectionHeading title="Songs" icon={<Music className="h-4 w-4 text-[#FF2D55]" />} />
                <div className="flex flex-col gap-1.5">
                  {songs.map((track, index) => (
                    <SongCard key={track.video_id} result={track} index={index} />
                  ))}
                </div>
              </section>
            )}

            {category === 'all' && songs.length > 4 && (
              <section>
                <SectionHeading title="More Songs" icon={<Music className="h-4 w-4 text-[#FF2D55]" />} />
                <div className="flex flex-col gap-1.5">
                  {songs.slice(4).map((track, index) => (
                    <SongCard key={track.video_id} result={track} index={index + 4} />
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

/* ── Reusable Section Heading ────────────────────────────────────────────── */

function SectionHeading({
  title,
  icon,
  actionLabel,
  onAction,
}: {
  title: string
  icon: React.ReactNode
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-[15px] font-black text-white tracking-tight">{title}</h2>
      </div>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="inline-flex items-center gap-0.5 text-[12px] font-bold text-white/45 hover:text-[#FF2D55] transition-colors"
        >
          <span>{actionLabel}</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

/* ── Safe Image with Fallback ───────────────────────────────────────────── */

function SafeImage({
  src,
  alt,
  className,
  fallback,
}: {
  src?: string | null
  alt: string
  className: string
  fallback: React.ReactNode
}) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  if (!src || failed) {
    return <>{fallback}</>
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}

/* ── Spotlight Cards ─────────────────────────────────────────────────────── */

function SpotlightArtistCard({
  artist,
  onSelect,
}: {
  artist: ArtistSearchResult
  onSelect: () => void
}) {
  return (
    <button
      onClick={onSelect}
      className="group relative overflow-hidden w-full h-full flex flex-col justify-between text-left p-6 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] hover:border-white/[0.14] transition-all duration-300 btn-press"
    >
      {artist.thumbnail_url && (
        <img
          src={artist.thumbnail_url}
          alt=""
          referrerPolicy="no-referrer"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-125 pointer-events-none"
        />
      )}
      <div className="relative z-10 flex flex-col gap-4">
        <div className="w-24 h-24 rounded-full overflow-hidden bg-white/10 border border-white/15 shadow-xl">
          <SafeImage
            src={artist.thumbnail_url}
            alt={artist.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fallback={
              <div className="w-full h-full flex items-center justify-center">
                <UserIcon className="h-9 w-9 text-white/35" />
              </div>
            }
          />
        </div>
        <div className="min-w-0">
          <h3 className="text-2xl font-black text-white truncate">{artist.name}</h3>
          <p className="text-xs font-semibold text-white/50 mt-1">
            {artist.subscribers ? `${artist.subscribers} · Artist` : 'Artist'}
          </p>
        </div>
      </div>
      <div className="relative z-10 mt-5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FF2D55] text-white text-xs font-bold shadow-[0_0_18px_rgba(255,45,85,0.35)] group-hover:brightness-110 transition-all">
          Open Artist <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  )
}

function SpotlightSongCard({
  song,
  onPlay,
}: {
  song: SearchResult
  onPlay: () => void
}) {
  return (
    <button
      onClick={onPlay}
      className="group relative overflow-hidden w-full h-full flex flex-col justify-between text-left p-6 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] hover:border-white/[0.14] transition-all duration-300 btn-press"
    >
      {song.thumbnail_url && (
        <img
          src={song.thumbnail_url}
          alt=""
          referrerPolicy="no-referrer"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-125 pointer-events-none"
        />
      )}
      <div className="relative z-10 flex flex-col gap-4">
        <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-white/10 border border-white/15 shadow-xl">
          <SafeImage
            src={song.thumbnail_url}
            alt={song.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fallback={
              <div className="w-full h-full flex items-center justify-center">
                <Music className="h-9 w-9 text-white/35" />
              </div>
            }
          />
        </div>
        <div className="min-w-0">
          <h3 className="text-2xl font-black text-white truncate">{song.title}</h3>
          <p className="text-xs font-semibold text-white/55 truncate mt-1">{song.channel}</p>
        </div>
      </div>
      <div className="relative z-10 mt-5">
        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FF2D55] text-white text-xs font-bold shadow-[0_0_18px_rgba(255,45,85,0.35)] group-hover:brightness-110 transition-all">
          <Play className="h-3.5 w-3.5 fill-current" /> Play Now
        </span>
      </div>
    </button>
  )
}

/* ── Artist & Album Grid Cards ───────────────────────────────────────────── */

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
      className="group flex flex-col items-center text-center p-3 rounded-2xl bg-transparent border border-transparent hover:bg-white/[0.05] hover:border-white/[0.1] transition-all duration-200 btn-press"
    >
      <div className="relative w-24 h-24 md:w-28 md:h-28 mb-3">
        <div className="w-full h-full rounded-full overflow-hidden bg-white/[0.06] ring-1 ring-white/10 group-hover:ring-white/25 shadow-lg transition-all duration-300">
          <SafeImage
            src={artist.thumbnail_url}
            alt={artist.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fallback={
              <div className="w-full h-full flex items-center justify-center">
                <UserIcon className="h-8 w-8 text-white/30" />
              </div>
            }
          />
        </div>
        {artist.rank && (
          <span className="absolute -bottom-0.5 right-0.5 px-2 py-0.5 rounded-full bg-black/95 text-[10px] font-black tabular-nums text-white border border-white/15 shadow-md">
            #{artist.rank}
          </span>
        )}
      </div>
      <span className="text-[13px] font-bold text-white truncate w-full">
        {artist.name}
      </span>
      <span className="text-[11px] font-medium text-white/45 truncate w-full mt-0.5">
        {artist.subscribers || 'Artist'}
      </span>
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
      className="group flex flex-col text-left p-3 rounded-[16px] bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.05] hover:border-white/[0.12] transition-all duration-300 btn-press"
    >
      <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-white/10 mb-3 shadow-lg border border-white/5">
        <SafeImage
          src={album.thumbnail_url}
          alt={album.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          fallback={
            <div className="w-full h-full flex items-center justify-center">
              <Disc3 className="h-8 w-8 text-white/30" />
            </div>
          }
        />
        <div className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#FF2D55] text-white flex items-center justify-center shadow-lg opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <Play className="h-4 w-4 ml-0.5 fill-current" />
        </div>
      </div>
      <span className="text-[13px] font-bold text-white truncate w-full group-hover:text-white transition-colors">
        {album.title}
      </span>
      <span className="text-[11px] font-medium text-white/45 truncate w-full mt-0.5">
        {album.artist}
        {album.year ? ` · ${album.year}` : ''}
      </span>
    </button>
  )
}

/* ── Dummy Shimmer Loading Skeletons ─────────────────────────────────────── */

function SongRowSkeletons({ count = 6 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 p-3 rounded-[14px] bg-white/[0.02] border border-white/[0.04]"
        >
          <div className="w-14 h-14 rounded-lg bg-white/5 skeleton flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 bg-white/5 skeleton rounded w-2/5" />
            <div className="h-3 bg-white/5 skeleton rounded w-1/4" />
          </div>
          <div className="h-3 bg-white/5 skeleton rounded w-10 flex-shrink-0" />
        </div>
      ))}
    </div>
  )
}

function ArtistGridSkeletons({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col items-center p-4 rounded-[16px] bg-white/[0.02] border border-white/[0.04]"
        >
          <div className="w-24 h-24 rounded-full bg-white/5 skeleton mb-3" />
          <div className="h-3.5 bg-white/5 skeleton rounded w-3/4 mb-1.5" />
          <div className="h-2.5 bg-white/5 skeleton rounded w-1/2" />
        </div>
      ))}
    </div>
  )
}

function AlbumGridSkeletons({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col p-3 rounded-[16px] bg-white/[0.02] border border-white/[0.04]"
        >
          <div className="w-full aspect-square rounded-xl bg-white/5 skeleton mb-3" />
          <div className="h-3.5 bg-white/5 skeleton rounded w-4/5 mb-1.5" />
          <div className="h-2.5 bg-white/5 skeleton rounded w-3/5" />
        </div>
      ))}
    </div>
  )
}

function ChartsSkeleton() {
  return (
    <div className="space-y-7">
      <div>
        <div className="h-3 w-32 bg-white/5 skeleton rounded mb-3" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col items-center p-4 rounded-[16px] bg-white/[0.02] border border-white/[0.04]"
            >
              <div className="w-24 h-24 rounded-full bg-white/5 skeleton mb-3" />
              <div className="h-3.5 bg-white/5 skeleton rounded w-3/4 mb-1.5" />
              <div className="h-2.5 bg-white/5 skeleton rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="h-3 w-24 bg-white/5 skeleton rounded mb-3" />
        <SongRowSkeletons count={8} />
      </div>
    </div>
  )
}

function SearchResultsSkeleton({ category }: { category: SearchCategory }) {
  if (category === 'artists') {
    return (
      <div className="mt-4 space-y-3">
        <div className="h-4 w-24 bg-white/5 skeleton rounded" />
        <ArtistGridSkeletons count={10} />
      </div>
    )
  }
  if (category === 'albums') {
    return (
      <div className="mt-4 space-y-3">
        <div className="h-4 w-24 bg-white/5 skeleton rounded" />
        <AlbumGridSkeletons count={10} />
      </div>
    )
  }
  if (category === 'songs') {
    return (
      <div className="mt-4 space-y-3">
        <div className="h-4 w-24 bg-white/5 skeleton rounded" />
        <SongRowSkeletons count={8} />
      </div>
    )
  }

  return (
    <div className="mt-4 space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <div className="h-4 w-24 bg-white/5 skeleton rounded" />
          <div className="flex items-center gap-5 p-5 rounded-2xl bg-white/[0.02] border border-white/[0.04]">
            <div className="w-24 h-24 rounded-full bg-white/5 skeleton flex-shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="h-4 w-16 bg-white/5 skeleton rounded-full" />
              <div className="h-6 w-3/4 bg-white/5 skeleton rounded" />
              <div className="h-3 w-1/2 bg-white/5 skeleton rounded" />
            </div>
          </div>
        </div>
        <div className="lg:col-span-7 space-y-3">
          <div className="h-4 w-20 bg-white/5 skeleton rounded" />
          <SongRowSkeletons count={4} />
        </div>
      </div>

      <div className="space-y-3">
        <div className="h-4 w-20 bg-white/5 skeleton rounded" />
        <ArtistGridSkeletons count={5} />
      </div>

      <div className="space-y-3">
        <div className="h-4 w-20 bg-white/5 skeleton rounded" />
        <AlbumGridSkeletons count={5} />
      </div>
    </div>
  )
}

function DetailSkeleton({ kind }: { kind: 'artist' | 'album' }) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center gap-6 p-6 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
        <div
          className={`${
            kind === 'artist' ? 'w-28 h-28 rounded-full' : 'w-32 h-32 rounded-xl'
          } bg-white/5 skeleton flex-shrink-0`}
        />
        <div className="flex-1 space-y-3">
          <div className="h-4 w-16 bg-white/5 skeleton rounded-full" />
          <div className="h-7 w-1/2 bg-white/5 skeleton rounded" />
          <div className="h-3.5 w-1/3 bg-white/5 skeleton rounded" />
          <div className="h-8 w-32 bg-white/5 skeleton rounded-full mt-2" />
        </div>
      </div>
      <SongRowSkeletons count={6} />
    </div>
  )
}
