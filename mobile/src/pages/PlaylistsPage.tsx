import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Play, Shuffle, Trash2, ArrowLeft, Pencil, Check, X } from 'lucide-react'
import { playlistsApi } from '../api/playlists'
import { favoritesApi } from '../api/favorites'
import { historyApi } from '../api/history'
import { searchApi } from '../api/search'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import { FeatureGlassCard } from '../components/FeatureGlassCard'
import { SongRow } from '../components/SongRow'

export function PlaylistsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const { pushToast } = useToastStore()
  const { queue, currentIndex, playList } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null

  const selectedId = searchParams.get('id')
  const tab = searchParams.get('tab') // 'liked' | 'history' | 'made-for-you' | null
  const [showCreate, setShowCreate] = useState(searchParams.get('create') === '1')
  const [newTitle, setNewTitle] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')

  const { data: playlists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: () => playlistsApi.list(),
    enabled: !!user,
  })

  const { data: selectedPlaylist } = useQuery({
    queryKey: ['playlist', selectedId],
    queryFn: () => playlistsApi.get(selectedId!),
    enabled: !!selectedId,
  })

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => favoritesApi.list(),
    enabled: !!user && tab === 'liked',
  })

  const { data: plays = [] } = useQuery({
    queryKey: ['history', 'plays'],
    queryFn: () => historyApi.getPlays(50),
    enabled: !!user && tab === 'history',
  })

  const { data: topListening = [] } = useQuery({
    queryKey: ['history', 'top-listening'],
    queryFn: () => historyApi.getTopListening(20),
    enabled: !!user && tab === 'made-for-you',
  })

  const { data: featuredMix } = useQuery({
    queryKey: ['featured-mix'],
    queryFn: () => searchApi.getFeaturedMix(),
    enabled: tab === 'made-for-you',
  })

  const handlePlayListAt = async (songs: any[], index: number) => {
    await playList(songs)
    if (index > 0) {
      await usePlayerStore.getState().jumpToIndex(index)
    }
  }

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    try {
      const created = await playlistsApi.create(newTitle.trim())
      setNewTitle('')
      setShowCreate(false)
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      pushToast('success', `Created "${created.title}"`)
      setSearchParams({ id: created.id })
    } catch {
      pushToast('error', 'Failed to create playlist')
    }
  }

  const handleRename = async (id: string) => {
    if (!editTitle.trim()) return
    try {
      await playlistsApi.rename(id, editTitle.trim())
      setEditingId(null)
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      queryClient.invalidateQueries({ queryKey: ['playlist', id] })
      pushToast('success', 'Playlist renamed')
    } catch {
      pushToast('error', 'Failed to rename playlist')
    }
  }

  const handleDeletePlaylist = async (id: string) => {
    try {
      await playlistsApi.remove(id)
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      setSearchParams({})
      pushToast('info', 'Playlist deleted')
    } catch {
      pushToast('error', 'Failed to delete playlist')
    }
  }

  const handleRemoveSongFromPlaylist = async (playlistId: string, songId: string) => {
    try {
      await playlistsApi.removeSong(playlistId, songId)
      queryClient.invalidateQueries({ queryKey: ['playlist', playlistId] })
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      pushToast('info', 'Removed from playlist')
    } catch {
      pushToast('error', 'Could not remove song')
    }
  }

  // Liked Songs View
  if (tab === 'liked') {
    return (
      <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-5">
        <button
          onClick={() => setSearchParams({})}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Playlists
        </button>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-accent">COLLECTION</p>
            <h1 className="text-2xl font-extrabold text-white">Liked Songs</h1>
            <p className="text-xs text-white/50">{favorites.length} songs</p>
          </div>
          {favorites.length > 0 && (
            <button
              onClick={() => playList(favorites)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-accent text-white text-sm font-bold active:scale-95 transition-transform"
            >
              <Play className="w-4 h-4 fill-white" /> Play All
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
          {favorites.map((fav, idx) => (
            <SongRow
              key={fav.video_id}
              song={fav}
              isCurrent={currentTrack?.video_id === fav.video_id}
              onPress={() => handlePlayListAt(favorites, idx)}
            />
          ))}
        </div>
      </div>
    )
  }

  // Play History View
  if (tab === 'history') {
    return (
      <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-5">
        <button
          onClick={() => setSearchParams({})}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Playlists
        </button>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-accent">YOUR LIBRARY</p>
            <h1 className="text-2xl font-extrabold text-white">Play History</h1>
          </div>
          {plays.length > 0 && (
            <button
              onClick={async () => {
                await historyApi.clearPlays()
                queryClient.invalidateQueries({ queryKey: ['history', 'plays'] })
                pushToast('info', 'Play history cleared')
              }}
              className="px-3.5 py-1.5 rounded-full bg-white/10 text-xs font-semibold text-white/75 hover:text-white"
            >
              Clear
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
          {plays.map((song, idx) => (
            <SongRow
              key={`${song.video_id}-${idx}`}
              song={song}
              isCurrent={currentTrack?.video_id === song.video_id}
              onPress={() => handlePlayListAt(plays, idx)}
            />
          ))}
        </div>
      </div>
    )
  }

  // Made for You View
  if (tab === 'made-for-you') {
    return (
      <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-5">
        <button
          onClick={() => setSearchParams({})}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Playlists
        </button>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-accent">CURATED</p>
          <h1 className="text-2xl font-extrabold text-white">Made for You</h1>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          {featuredMix && featuredMix.tracks.length > 0 && (
            <FeatureGlassCard
              eyebrow="FEATURED MIX"
              title={featuredMix.title || 'Weekly Featured Mix'}
              subtitle={`${featuredMix.tracks.length} tracks`}
              imageUrl={featuredMix.tracks[0]?.thumbnail_url}
              onPress={() => playList(featuredMix.tracks)}
            />
          )}
          {topListening.length > 0 && (
            <FeatureGlassCard
              eyebrow="MOST PLAYED"
              title="Your Top 20"
              subtitle={`${topListening.length} tracks`}
              imageUrl={topListening[0]?.thumbnail_url}
              onPress={() => playList(topListening)}
            />
          )}
        </div>
      </div>
    )
  }

  // Single Playlist Detail View
  if (selectedId && selectedPlaylist) {
    const songs = selectedPlaylist.songs || []
    return (
      <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSearchParams({})}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" /> All Playlists
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setEditingId(selectedPlaylist.id)
                setEditTitle(selectedPlaylist.title)
              }}
              className="p-2 rounded-full bg-white/10 text-white/75 hover:text-white"
              aria-label="Rename playlist"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleDeletePlaylist(selectedPlaylist.id)}
              className="p-2 rounded-full bg-white/10 text-red-400 hover:text-red-300"
              aria-label="Delete playlist"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-24 h-24 rounded-2xl overflow-hidden bg-white/10 border border-white/10 shrink-0">
            {songs[0]?.thumbnail_url ? (
              <img src={songs[0].thumbnail_url} alt={selectedPlaylist.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/30 text-xs">No Art</div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-widest text-accent">PLAYLIST</p>
            {editingId === selectedPlaylist.id ? (
              <div className="flex items-center gap-2 mt-1">
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-white/10 border border-white/20 rounded-lg px-2.5 py-1 text-sm text-white focus:outline-none"
                />
                <button onClick={() => handleRename(selectedPlaylist.id)} className="p-1.5 text-accent">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => setEditingId(null)} className="p-1.5 text-white/50">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <h1 className="text-2xl font-extrabold text-white truncate">{selectedPlaylist.title}</h1>
            )}
            <p className="text-xs text-white/50 mt-0.5">{songs.length} tracks</p>
          </div>
        </div>

        {songs.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => playList(songs)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent text-white text-sm font-bold active:scale-95 transition-transform"
            >
              <Play className="w-4 h-4 fill-white" /> Play
            </button>
            <button
              onClick={() => {
                const rand = Math.floor(Math.random() * songs.length)
                handlePlayListAt(songs, rand)
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 text-white text-sm font-semibold active:scale-95 transition-transform"
            >
              <Shuffle className="w-4 h-4" /> Shuffle
            </button>
          </div>
        )}

        <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
          {songs.length === 0 ? (
            <p className="p-6 text-center text-xs text-white/45">
              This playlist is empty. Add songs from search or player!
            </p>
          ) : (
            songs.map((song, idx) => (
              <SongRow
                key={`${song.id}-${idx}`}
                song={song}
                isCurrent={currentTrack?.video_id === song.video_id}
                onPress={() => handlePlayListAt(songs, idx)}
                onRemove={() => handleRemoveSongFromPlaylist(selectedPlaylist.id, song.id)}
              />
            ))
          )}
        </div>
      </div>
    )
  }

  // All Playlists Grid
  return (
    <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Playlists</h1>
          <p className="text-xs text-white/50">{playlists.length} collections</p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent text-white text-xs font-bold active:scale-95 transition-transform"
        >
          <Plus className="w-4 h-4" /> New
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreatePlaylist}
          className="flex items-center gap-2 p-3 rounded-2xl bg-[#111111] border border-white/15"
        >
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Playlist name..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none px-2"
          />
          <button
            type="submit"
            className="px-4 py-1.5 rounded-full bg-accent text-xs font-bold text-white"
          >
            Create
          </button>
        </form>
      )}

      <div className="grid grid-cols-2 gap-3.5">
        {playlists.map((pl) => (
          <FeatureGlassCard
            key={pl.id}
            eyebrow="PLAYLIST"
            title={pl.title}
            subtitle={`${pl.songs?.length ?? pl.song_count ?? 0} tracks`}
            imageUrl={pl.songs?.[0]?.thumbnail_url}
            onPress={() => setSearchParams({ id: pl.id })}
          />
        ))}
      </div>
    </div>
  )
}
