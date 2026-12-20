import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Search,
  X,
  ArrowLeft,
  Play,
  Plus,
  Check,
  TrendingUp,
  Disc3,
  User as UserIcon,
} from 'lucide-react'
import { searchApi } from '../api/search'
import { playlistsApi } from '../api/playlists'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import { FeatureGlassCard } from '../components/FeatureGlassCard'
import { SongRow } from '../components/SongRow'
import type { SearchCategory } from '../types'

const CATEGORIES: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
]

const COUNTRIES = [
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'USA' },
  { code: 'GB', label: 'UK' },
  { code: 'KR', label: 'Korea' },
  { code: 'JP', label: 'Japan' },
]

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const { pushToast } = useToastStore()
  const { queue, currentIndex, playTrack, playList } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null

  const initialQ = searchParams.get('q') || ''
  const albumId = searchParams.get('album')
  const artistName = searchParams.get('artist')
  const artistChannelId = searchParams.get('channelId')

  const [inputValue, setInputValue] = useState(initialQ)
  const [debouncedQuery, setDebouncedQuery] = useState(initialQ)
  const [category, setCategory] = useState<SearchCategory>('all')
  const [country, setCountry] = useState('IN')
  const [savedAlbum, setSavedAlbum] = useState(false)

  useEffect(() => {
    const qParam = searchParams.get('q') || ''
    if (qParam !== inputValue && qParam) {
      setInputValue(qParam)
      setDebouncedQuery(qParam)
    }
  }, [searchParams])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(inputValue.trim())
    }, 350)
    return () => clearTimeout(timer)
  }, [inputValue])

  const { data: searchResults, isFetching: isSearching } = useQuery({
    queryKey: ['search', debouncedQuery, category],
    queryFn: () => searchApi.searchMusic(debouncedQuery, category, 20),
    enabled: debouncedQuery.length > 0 && !albumId && !artistName && !artistChannelId,
  })

  const { data: charts, isLoading: isChartsLoading } = useQuery({
    queryKey: ['charts', country],
    queryFn: () => searchApi.getCharts(country),
    enabled: !debouncedQuery && !albumId && !artistName && !artistChannelId,
  })

  const { data: albumDetail, isLoading: isAlbumLoading } = useQuery({
    queryKey: ['album', albumId],
    queryFn: () => searchApi.getAlbum(albumId!),
    enabled: !!albumId,
  })

  const { data: artistDetail, isLoading: isArtistLoading } = useQuery({
    queryKey: ['artist', artistChannelId, artistName],
    queryFn: () =>
      searchApi.getArtist(artistChannelId || artistName || '', artistName || undefined),
    enabled: !!(artistChannelId || artistName),
  })

  const handlePlayListAt = async (songs: any[], index: number) => {
    await playList(songs)
    if (index > 0) {
      await usePlayerStore.getState().jumpToIndex(index)
    }
  }

  const handleSaveAlbumToPlaylist = async () => {
    if (!albumDetail || albumDetail.tracks.length === 0) return
    try {
      const pl = await playlistsApi.create(`${albumDetail.title} — ${albumDetail.artist}`)
      for (const track of albumDetail.tracks) {
        await playlistsApi.addSong(pl.id, track)
      }
      setSavedAlbum(true)
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      pushToast('success', `Saved "${albumDetail.title}" to playlists`)
    } catch {
      pushToast('error', 'Could not save album to playlist')
    }
  }

  const clearDetailParams = () => {
    setSavedAlbum(false)
    const next = new URLSearchParams()
    if (debouncedQuery) next.set('q', debouncedQuery)
    setSearchParams(next)
  }

  // Album Detail View
  if (albumId) {
    return (
      <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-5">
        <button
          onClick={clearDetailParams}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        {isAlbumLoading || !albumDetail ? (
          <div className="py-16 text-center text-sm text-white/50">Loading album...</div>
        ) : (
          <>
            <div className="flex flex-col items-center text-center space-y-3">
              <img
                src={albumDetail.thumbnail_url}
                alt={albumDetail.title}
                className="w-48 h-48 rounded-2xl object-cover shadow-2xl border border-white/10"
              />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-accent">
                  ALBUM {albumDetail.year ? `• ${albumDetail.year}` : ''}
                </p>
                <h1 className="mt-1 text-2xl font-extrabold text-white">{albumDetail.title}</h1>
                <p className="text-sm text-white/60">{albumDetail.artist}</p>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <button
                  onClick={() => albumDetail.tracks.length > 0 && playList(albumDetail.tracks)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-accent text-white text-sm font-bold active:scale-95 transition-transform"
                >
                  <Play className="w-4 h-4 fill-white" /> Play All
                </button>
                <button
                  onClick={handleSaveAlbumToPlaylist}
                  disabled={savedAlbum}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/10 border border-white/15 text-white text-sm font-semibold active:scale-95 transition-transform disabled:opacity-60"
                >
                  {savedAlbum ? <Check className="w-4 h-4 text-accent" /> : <Plus className="w-4 h-4" />}
                  {savedAlbum ? 'Saved' : 'Save to Playlist'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
              {albumDetail.tracks.map((track, idx) => (
                <SongRow
                  key={track.video_id}
                  song={track}
                  isCurrent={currentTrack?.video_id === track.video_id}
                  onPress={() => handlePlayListAt(albumDetail.tracks, idx)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    )
  }

  // Artist Detail View
  if (artistName || artistChannelId) {
    return (
      <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-6">
        <button
          onClick={clearDetailParams}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        {isArtistLoading || !artistDetail ? (
          <div className="py-16 text-center text-sm text-white/50">Loading artist...</div>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <img
                src={artistDetail.thumbnail_url}
                alt={artistDetail.name}
                className="w-20 h-20 rounded-full object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-widest text-accent">ARTIST</p>
                <h1 className="text-2xl font-extrabold text-white truncate">{artistDetail.name}</h1>
                {artistDetail.subscribers && (
                  <p className="text-xs text-white/55">{artistDetail.subscribers}</p>
                )}
              </div>
            </div>

            {artistDetail.top_songs.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-white">Top Songs</h2>
                  <button
                    onClick={() => playList(artistDetail.top_songs)}
                    className="px-4 py-1.5 rounded-full bg-accent text-xs font-bold text-white"
                  >
                    Play All
                  </button>
                </div>
                <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
                  {artistDetail.top_songs.map((song, idx) => (
                    <SongRow
                      key={song.video_id}
                      song={song}
                      isCurrent={currentTrack?.video_id === song.video_id}
                      onPress={() => handlePlayListAt(artistDetail.top_songs, idx)}
                    />
                  ))}
                </div>
              </section>
            )}

            {artistDetail.albums.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-extrabold text-white">Albums</h2>
                <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                  {artistDetail.albums.map((alb) => (
                    <FeatureGlassCard
                      key={alb.browse_id}
                      className="w-40 shrink-0"
                      eyebrow={alb.year || 'ALBUM'}
                      title={alb.title}
                      subtitle={alb.artist}
                      imageUrl={alb.thumbnail_url}
                      onPress={() => setSearchParams({ album: alb.browse_id })}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    )
  }

  return (
    <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-6">
      <div>
        <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
        <h1 className="text-2xl font-extrabold tracking-tight text-white">Discover</h1>
        <p className="text-xs text-white/50">Search tracks, explore artists, albums & charts</p>
      </div>

      {/* Pill Search Bar */}
      <div className="flex items-center gap-2.5 h-11 px-4 rounded-full bg-[#111111] border border-white/10 focus-within:border-accent/60 transition-colors">
        <Search className="w-4 h-4 text-white/45 shrink-0" />
        <input
          type="search"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Search songs, artists, albums..."
          className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
        />
        {inputValue && (
          <button
            onClick={() => {
              setInputValue('')
              setDebouncedQuery('')
              setSearchParams({})
            }}
            className="p-1 text-white/50 hover:text-white"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Pills */}
      {debouncedQuery && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                category === cat.id
                  ? 'bg-accent text-white'
                  : 'bg-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Search Results */}
      {debouncedQuery ? (
        <div className="space-y-6">
          {isSearching && (
            <p className="text-xs text-white/50">Searching "{debouncedQuery}"...</p>
          )}

          {searchResults?.artists && searchResults.artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-accent" /> Artists
              </h2>
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                {searchResults.artists.map((artist) => (
                  <button
                    key={artist.browse_id}
                    onClick={() =>
                      setSearchParams({
                        channelId: artist.browse_id,
                        artist: artist.name,
                      })
                    }
                    className="w-24 shrink-0 flex flex-col items-center text-center active:scale-95 transition-transform"
                  >
                    <img
                      src={artist.thumbnail_url}
                      alt={artist.name}
                      className="w-20 h-20 rounded-full object-cover border border-white/10"
                      loading="lazy"
                    />
                    <p className="mt-2 text-xs font-semibold text-white truncate w-full">
                      {artist.name}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {searchResults?.albums && searchResults.albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                <Disc3 className="w-3.5 h-3.5 text-accent" /> Albums
              </h2>
              <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                {searchResults.albums.map((alb) => (
                  <FeatureGlassCard
                    key={alb.browse_id}
                    className="w-40 shrink-0"
                    eyebrow={alb.year || alb.type || 'ALBUM'}
                    title={alb.title}
                    subtitle={alb.artist}
                    imageUrl={alb.thumbnail_url}
                    onPress={() => setSearchParams({ album: alb.browse_id })}
                  />
                ))}
              </div>
            </section>
          )}

          {searchResults?.songs && searchResults.songs.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white/60">Songs</h2>
              <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
                {searchResults.songs.map((song) => (
                  <SongRow
                    key={song.video_id}
                    song={song}
                    isCurrent={currentTrack?.video_id === song.video_id}
                    onPress={() => playTrack(song)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Top Charts when idle */
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-accent" /> Top Charts
            </h2>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {COUNTRIES.map((c) => (
              <button
                key={c.code}
                onClick={() => setCountry(c.code)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                  country === c.code
                    ? 'bg-accent text-white'
                    : 'bg-white/[0.07] text-white/70 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {isChartsLoading ? (
            <div className="py-12 text-center text-xs text-white/50">Loading charts...</div>
          ) : (
            charts?.songs && (
              <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
                {charts.songs.map((song, idx) => (
                  <SongRow
                    key={song.video_id}
                    song={song}
                    isCurrent={currentTrack?.video_id === song.video_id}
                    onPress={() => handlePlayListAt(charts.songs, idx)}
                  />
                ))}
              </div>
            )
          )}
        </section>
      )}
    </div>
  )
}
