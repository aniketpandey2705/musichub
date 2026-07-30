import { useState } from 'react'
import { Plus, Trash2, List as ListIcon, LayoutGrid, Check, X, GripVertical, Play, Shuffle, DownloadCloud } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { SongCard } from '@/components/SongCard'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Tooltip } from '@/components/Tooltip'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPlaylists, createPlaylist, updatePlaylist, deletePlaylist, reorderPlaylistSongs } from '@/api/playlists'
import type { Playlist } from '@/api/playlists'
import { Reorder } from 'framer-motion'
import { Link } from 'react-router-dom'
import { usePlayerStore } from '@/stores/playerStore'
import { useDownloadStore } from '@/stores/downloadStore'

export function Playlists() {
  const queryClient = useQueryClient()
  const { data: playlists = [] } = useQuery({ queryKey: ['playlists'], queryFn: getPlaylists })
  const [name, setName] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const { playTrack, addToQueue, clearQueue, toggleShuffle, shuffle } = usePlayerStore()
  const enqueueDownload = useDownloadStore((s) => s.enqueueDownload)

  const active = activeId ? playlists.find((p) => p.id === activeId) : playlists[0]

  const createMut = useMutation({
    mutationFn: (title: string) => createPlaylist(title),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playlists'] }),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => updatePlaylist(id, title),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      setEditingId(null)
    },
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => deletePlaylist(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      if (activeId === active?.id) setActiveId(null)
      setIsConfirmOpen(false)
    },
  })

  const reorderMut = useMutation({
    mutationFn: ({ id, songIds }: { id: string; songIds: string[] }) => reorderPlaylistSongs(id, songIds),
    // Optimistic update would be better here, but invalidate is fine for now
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim()) {
      createMut.mutate(name.trim())
      setName('')
    }
  }

  const startEditing = (p: Playlist) => {
    setEditingId(p.id)
    setEditName(p.title)
  }

  const submitEdit = (id: string) => {
    if (editName.trim()) {
      updateMut.mutate({ id, title: editName.trim() })
    } else {
      setEditingId(null)
    }
  }

  const handleReorder = (newOrder: any[]) => {
    if (!active) return
    // Optimistically update the UI by hijacking the react query data
    queryClient.setQueryData(['playlists'], (old: Playlist[] | undefined) => {
      if (!old) return old
      return old.map(p => p.id === active.id ? { ...p, songs: newOrder } : p)
    })
    reorderMut.mutate({ id: active.id, songIds: newOrder.map(s => s.id) })
  }

  const handlePlayAll = () => {
    if (!active || active.songs.length === 0) return
    clearQueue()
    if (shuffle) toggleShuffle() // turn off shuffle
    for (const song of active.songs) {
      addToQueue({ ...song, duration: Number(song.duration) || 0 })
    }
  }

  const handleShuffleAll = () => {
    if (!active || active.songs.length === 0) return
    clearQueue()
    if (!shuffle) toggleShuffle() // turn on shuffle
    for (const song of active.songs) {
      addToQueue({ ...song, duration: Number(song.duration) || 0 })
    }
  }

  const handleDownloadAll = () => {
    if (!active || active.songs.length === 0) return
    for (const song of active.songs) {
      enqueueDownload({ ...song, duration: Number(song.duration) || 0 })
    }
  }

  const PlaylistArtwork = ({ playlist }: { playlist: Playlist }) => {
    if (playlist.songs.length === 0) {
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-nb border-3 border-nb-black bg-nb-white shadow-nb text-nb-black">
          <ListIcon className="h-6 w-6" />
        </div>
      )
    }
    const thumbs = playlist.songs.slice(0, 4).map(s => s.thumbnail_url)
    if (thumbs.length < 4) {
      return <img src={thumbs[0]} alt="" className="h-12 w-12 rounded-nb border-3 border-nb-black shadow-nb object-cover" />
    }
    return (
      <div className="grid h-12 w-12 grid-cols-2 grid-rows-2 gap-[1px] overflow-hidden rounded-nb border-3 border-nb-black shadow-nb bg-nb-black">
        {thumbs.map((t, i) => (
          <img key={i} src={t} alt="" className="h-full w-full object-cover" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="border-b-4 border-nb-black md:border-b-0 md:border-r-4">
        <div className="border-b-4 border-nb-black p-4">
          <form className="flex gap-2" onSubmit={handleCreate}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New playlist"
              className="h-9 min-w-0 flex-1 rounded-nb border-3 border-nb-black bg-nb-white px-3 text-sm font-bold text-nb-black outline-none shadow-nb focus:shadow-nb-lg transition-all"
            />
            <button disabled={createMut.isPending} className="flex h-9 w-9 items-center justify-center rounded-nb border-3 border-nb-black bg-accent text-nb-white shadow-nb hover:shadow-nb-lg transition-all btn-press" aria-label="Create playlist">
              <Plus className="h-5 w-5" />
            </button>
          </form>
        </div>
        
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h3 className="text-xs font-extrabold tracking-wider text-nb-black uppercase">Your Playlists</h3>
          <div className="flex items-center gap-1">
            <button onClick={() => setViewMode('list')} className={`p-1 rounded-nb border-2 ${viewMode === 'list' ? 'border-nb-black bg-nb-black text-nb-white shadow-nb' : 'border-transparent text-nb-black hover:border-nb-black hover:shadow-nb'}`}><ListIcon className="h-4 w-4" /></button>
            <button onClick={() => setViewMode('grid')} className={`p-1 rounded-nb border-2 ${viewMode === 'grid' ? 'border-nb-black bg-nb-black text-nb-white shadow-nb' : 'border-transparent text-nb-black hover:border-nb-black hover:shadow-nb'}`}><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>

        <div className={`p-2 overflow-y-auto ${viewMode === 'grid' ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-1'}`}>
          {playlists.map((playlist) => (
            <div
              key={playlist.id}
              onClick={() => setActiveId(playlist.id)}
              className={`group flex items-center gap-3 rounded-nb border-3 cursor-pointer transition-all ${
                viewMode === 'grid' ? 'flex-col items-start p-2' : 'px-3 py-2'
              } ${active?.id === playlist.id ? 'border-nb-black bg-nb-white shadow-nb text-nb-black' : 'border-transparent text-nb-black hover:border-nb-black hover:shadow-nb'}`}
            >
              {viewMode === 'grid' && (
                <div className="w-full aspect-square rounded-nb border-2 border-nb-black overflow-hidden bg-nb-white flex items-center justify-center shadow-nb">
                  {playlist.songs.length > 0 ? (
                    <img src={playlist.songs[0].thumbnail_url} className="w-full h-full object-cover" />
                  ) : <ListIcon className="h-8 w-8 text-nb-black" />}
                </div>
              )}
              {viewMode === 'list' && <PlaylistArtwork playlist={playlist} />}
              <div className="flex-1 min-w-0 flex flex-col">
                <span className="truncate text-sm font-extrabold">{playlist.title}</span>
                <span className="text-xs font-bold text-nb-black">{playlist.songs.length} track{playlist.songs.length !== 1 ? 's' : ''}</span>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <section className="min-h-0 overflow-y-auto relative bg-nb-white">
        {!active ? (
          <EmptyState 
            icon={<ListIcon className="h-10 w-10 text-nb-black" />}
            title="No playlists" 
            description="Create a playlist, then add tracks to it." 
          />
        ) : (
          <>
            <div className="sticky top-0 z-10 bg-nb-white border-b-4 border-nb-black px-6 py-6 flex items-center gap-6">
              <div className="w-32 h-32 shrink-0 shadow-nb-lg rounded-nb border-4 border-nb-black overflow-hidden bg-nb-white">
                {active.songs.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-nb-black">
                    <ListIcon className="h-10 w-10" />
                  </div>
                ) : (
                  <img src={active.songs[0].thumbnail_url} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold tracking-wider text-nb-black uppercase mb-2">Playlist</p>
                {editingId === active.id ? (
                  <div className="flex items-center gap-2 mb-2">
                    <input 
                      autoFocus
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && submitEdit(active.id)}
                      className="bg-nb-white text-3xl font-extrabold text-nb-black px-2 py-1 rounded-nb outline-none border-3 border-nb-black shadow-nb"
                    />
                    <button onClick={() => submitEdit(active.id)} className="p-2 rounded-nb border-3 border-nb-black bg-accent text-nb-white shadow-nb btn-press"><Check className="w-5 h-5" /></button>
                    <button onClick={() => setEditingId(null)} className="p-2 rounded-nb border-3 border-nb-black bg-nb-white shadow-nb text-nb-black btn-press"><X className="w-5 h-5" /></button>
                  </div>
                ) : (
                  <h2 
                    onClick={() => startEditing(active)} 
                    className="truncate text-3xl font-extrabold text-nb-black cursor-pointer hover:underline decoration-4 underline-offset-4 transition-all mb-2"
                  >
                    {active.title}
                  </h2>
                )}
                <p className="text-sm font-bold text-nb-black mb-4">{active.songs.length} track{active.songs.length !== 1 ? 's' : ''}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={handlePlayAll} disabled={active.songs.length === 0} className="flex h-10 items-center gap-2 rounded-nb border-3 border-nb-black bg-accent px-4 text-sm font-extrabold text-nb-white shadow-nb transition-all btn-press disabled:opacity-50">
                    <Play className="h-4 w-4 fill-current" />
                    Play
                  </button>
                  <button onClick={handleShuffleAll} disabled={active.songs.length === 0} className="flex h-10 items-center gap-2 rounded-nb border-3 border-nb-black bg-nb-white px-4 text-sm font-extrabold text-nb-black shadow-nb transition-all btn-press disabled:opacity-50">
                    <Shuffle className="h-4 w-4" />
                    Shuffle
                  </button>
                  <button onClick={handleDownloadAll} disabled={active.songs.length === 0} className="flex h-10 items-center gap-2 rounded-nb border-3 border-nb-black bg-nb-white px-4 text-sm font-extrabold text-nb-black shadow-nb transition-all btn-press disabled:opacity-50">
                    <DownloadCloud className="h-4 w-4" />
                    Download All
                  </button>
                </div>
              </div>
              <Tooltip content="Delete playlist" position="bottom">
                <button
                  onClick={() => setIsConfirmOpen(true)}
                  className="flex h-12 w-12 items-center justify-center rounded-nb border-3 border-nb-black bg-nb-white text-nb-black shadow-nb hover:shadow-nb-lg hover:bg-nb-black hover:text-nb-white transition-all btn-press shrink-0 focus:outline-none"
                  aria-label={`Delete ${active.title}`}
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </Tooltip>
            </div>

            <ConfirmDialog
              isOpen={isConfirmOpen}
              title="Delete playlist"
              description={`Are you sure you want to delete "${active.title}"? This action cannot be undone.`}
              confirmText="Delete"
              onConfirm={() => deleteMut.mutate(active.id)}
              onCancel={() => setIsConfirmOpen(false)}
              isLoading={deleteMut.isPending}
            />
            
            {active.songs.length === 0 ? (
              <div className="p-12">
                <EmptyState 
                  icon={<ListIcon className="h-12 w-12 text-nb-black" />}
                  title="Playlist is empty" 
                  description="Use the Add to Playlist action on any song to build this playlist." 
                />
                <div className="mt-6 flex justify-center">
                  <Link to="/" className="text-sm font-extrabold text-nb-black underline decoration-2 underline-offset-4 hover:bg-nb-black hover:text-nb-white">Go to Home</Link>
                </div>
              </div>
            ) : (
              <div className="p-4">
                <Reorder.Group axis="y" values={active.songs} onReorder={handleReorder} className="flex flex-col gap-1">
                  {active.songs.map((track, index) => (
                    <Reorder.Item key={track.id} value={track} className="relative group/reorder">
                      <div className="flex items-center">
                        <div className="w-8 shrink-0 flex items-center justify-center opacity-0 group-hover/reorder:opacity-100 cursor-grab active:cursor-grabbing text-nb-black">
                          <GripVertical className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          {/* Use video_id for SongCard to play it properly */}
                          <SongCard result={{ ...track, view_count: null, published_date: null, url: '' }} index={index} variant="row" />
                        </div>
                      </div>
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
