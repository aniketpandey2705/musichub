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
        <div className="flex h-12 w-12 items-center justify-center rounded-md bg-bg-elevated text-text-tertiary">
          <ListIcon className="h-6 w-6" />
        </div>
      )
    }
    const thumbs = playlist.songs.slice(0, 4).map(s => s.thumbnail_url)
    if (thumbs.length < 4) {
      return <img src={thumbs[0]} alt="" className="h-12 w-12 rounded-md object-cover" />
    }
    return (
      <div className="grid h-12 w-12 grid-cols-2 grid-rows-2 gap-[1px] overflow-hidden rounded-md bg-bg-elevated">
        {thumbs.map((t, i) => (
          <img key={i} src={t} alt="" className="h-full w-full object-cover" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="border-b border-border-subtle md:border-b-0 md:border-r">
        <div className="border-b border-border-subtle p-4">
          <form className="flex gap-2" onSubmit={handleCreate}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New playlist"
              className="h-9 min-w-0 flex-1 rounded-md border border-border-default bg-bg-surface px-3 text-sm text-text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent/50 transition-all"
            />
            <button disabled={createMut.isPending} className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-accent-ink hover:bg-accent-hover transition-colors" aria-label="Create playlist">
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </div>
        
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h3 className="text-xs font-medium tracking-wider text-text-tertiary uppercase">Your Playlists</h3>
          <div className="flex items-center gap-1">
            <button onClick={() => setViewMode('list')} className={`p-1 rounded ${viewMode === 'list' ? 'text-accent bg-accent/10' : 'text-text-tertiary hover:text-text-secondary'}`}><ListIcon className="h-4 w-4" /></button>
            <button onClick={() => setViewMode('grid')} className={`p-1 rounded ${viewMode === 'grid' ? 'text-accent bg-accent/10' : 'text-text-tertiary hover:text-text-secondary'}`}><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>

        <div className={`p-2 overflow-y-auto ${viewMode === 'grid' ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-1'}`}>
          {playlists.map((playlist) => (
            <div
              key={playlist.id}
              onClick={() => setActiveId(playlist.id)}
              className={`group flex items-center gap-3 rounded-md cursor-pointer transition-colors ${
                viewMode === 'grid' ? 'flex-col items-start p-2' : 'px-3 py-2'
              } ${active?.id === playlist.id ? 'bg-bg-elevated text-text-primary' : 'text-text-secondary hover:bg-bg-surface'}`}
            >
              {viewMode === 'grid' && (
                <div className="w-full aspect-square rounded-md overflow-hidden bg-bg-elevated flex items-center justify-center">
                  {playlist.songs.length > 0 ? (
                    <img src={playlist.songs[0].thumbnail_url} className="w-full h-full object-cover" />
                  ) : <ListIcon className="h-8 w-8 text-text-tertiary" />}
                </div>
              )}
              {viewMode === 'list' && <PlaylistArtwork playlist={playlist} />}
              <div className="flex-1 min-w-0 flex flex-col">
                <span className="truncate text-sm font-medium">{playlist.title}</span>
                <span className="text-xs text-text-tertiary">{playlist.songs.length} track{playlist.songs.length !== 1 ? 's' : ''}</span>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <section className="min-h-0 overflow-y-auto relative">
        {!active ? (
          <EmptyState 
            icon={<ListIcon className="h-10 w-10 opacity-50" />}
            title="No playlists" 
            description="Create a playlist, then add tracks to it." 
          />
        ) : (
          <>
            <div className="sticky top-0 z-10 bg-bg-base/80 backdrop-blur-md border-b border-border-subtle px-6 py-6 flex items-center gap-6">
              <div className="w-32 h-32 shrink-0 shadow-lg shadow-black/20">
                {active.songs.length === 0 ? (
                  <div className="w-full h-full bg-bg-elevated rounded-lg flex items-center justify-center text-text-tertiary border border-border-subtle">
                    <ListIcon className="h-10 w-10" />
                  </div>
                ) : (
                  <img src={active.songs[0].thumbnail_url} className="w-full h-full rounded-lg object-cover border border-border-subtle" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold tracking-wider text-accent uppercase mb-2">Playlist</p>
                {editingId === active.id ? (
                  <div className="flex items-center gap-2 mb-2">
                    <input 
                      autoFocus
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && submitEdit(active.id)}
                      className="bg-bg-elevated text-3xl font-bold text-text-primary px-2 py-1 rounded outline-none border border-accent"
                    />
                    <button onClick={() => submitEdit(active.id)} className="p-2 bg-accent text-accent-ink rounded hover:bg-accent-hover"><Check className="w-4 h-4" /></button>
                    <button onClick={() => setEditingId(null)} className="p-2 bg-bg-elevated rounded hover:bg-bg-surface"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <h2 
                    onClick={() => startEditing(active)} 
                    className="truncate text-3xl font-bold text-text-primary cursor-pointer hover:text-accent transition-colors mb-2"
                  >
                    {active.title}
                  </h2>
                )}
                <p className="text-sm text-text-tertiary mb-4">{active.songs.length} track{active.songs.length !== 1 ? 's' : ''}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={handlePlayAll} disabled={active.songs.length === 0} className="flex h-9 items-center gap-1.5 rounded bg-accent px-4 text-xs font-semibold text-accent-ink transition-all hover:bg-accent-hover active:scale-95 disabled:opacity-50 disabled:active:scale-100">
                    <Play className="h-4 w-4 fill-current" />
                    Play
                  </button>
                  <button onClick={handleShuffleAll} disabled={active.songs.length === 0} className="flex h-9 items-center gap-1.5 rounded bg-bg-surface border border-border-default px-4 text-xs font-semibold text-text-primary transition-all hover:bg-bg-elevated hover:border-border-strong active:scale-95 disabled:opacity-50 disabled:active:scale-100">
                    <Shuffle className="h-4 w-4" />
                    Shuffle
                  </button>
                  <button onClick={handleDownloadAll} disabled={active.songs.length === 0} className="flex h-9 items-center gap-1.5 rounded bg-bg-surface border border-border-default px-4 text-xs font-semibold text-text-primary transition-all hover:bg-bg-elevated hover:border-border-strong active:scale-95 disabled:opacity-50 disabled:active:scale-100">
                    <DownloadCloud className="h-4 w-4" />
                    Download All
                  </button>
                </div>
              </div>
              <Tooltip content="Delete playlist" position="bottom">
                <button
                  onClick={() => setIsConfirmOpen(true)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-bg-elevated text-text-tertiary hover:bg-danger/10 hover:text-danger transition-all active:scale-95 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-danger"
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
                  icon={<ListIcon className="h-10 w-10 opacity-50" />}
                  title="Playlist is empty" 
                  description="Use the Add to Playlist action on any song to build this playlist." 
                />
                <div className="mt-6 flex justify-center">
                  <Link to="/" className="text-sm font-medium text-accent hover:underline">Go to Home</Link>
                </div>
              </div>
            ) : (
              <div className="p-4">
                <Reorder.Group axis="y" values={active.songs} onReorder={handleReorder} className="flex flex-col gap-1">
                  {active.songs.map((track, index) => (
                    <Reorder.Item key={track.id} value={track} className="relative group/reorder">
                      <div className="flex items-center">
                        <div className="w-8 shrink-0 flex items-center justify-center opacity-0 group-hover/reorder:opacity-100 cursor-grab active:cursor-grabbing text-text-tertiary">
                          <GripVertical className="w-4 h-4" />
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
