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
import { getProxyImageUrl } from '@/utils/image'

export function Playlists() {
  const queryClient = useQueryClient()
  const { data: playlists = [] } = useQuery({ queryKey: ['playlists'], queryFn: getPlaylists })
  const [name, setName] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const { playContext, toggleShuffle, shuffle } = usePlayerStore()
  const startDownload = useDownloadStore((s) => s.startDownload)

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
    queryClient.setQueryData(['playlists'], (old: Playlist[] | undefined) => {
      if (!old) return old
      return old.map(p => p.id === active.id ? { ...p, songs: newOrder } : p)
    })
    reorderMut.mutate({ id: active.id, songIds: newOrder.map(s => s.id) })
  }

  const handlePlayAll = () => {
    if (!active || active.songs.length === 0) return
    if (shuffle) toggleShuffle()
    playContext('playlist', active.id, active.songs.map(s => ({ ...s, duration: Number(s.duration) || 0 })))
  }

  const handleShuffleAll = () => {
    if (!active || active.songs.length === 0) return
    if (!shuffle) toggleShuffle()
    playContext('playlist', active.id, active.songs.map(s => ({ ...s, duration: Number(s.duration) || 0 })))
  }

  const handleDownloadAll = async () => {
    if (!active || active.songs.length === 0) return
    for (const song of active.songs) {
      await startDownload({
        video_id: song.video_id,
        title: song.title,
        channel: song.channel,
        thumbnail_url: song.thumbnail_url,
        duration: Number(song.duration) || 0,
        format: 'mp3',
      })
    }
  }

  const PlaylistArtwork = ({ playlist }: { playlist: Playlist }) => {
    if (playlist.songs.length === 0) {
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.06] border border-glass-border text-text-tertiary">
          <ListIcon className="h-5 w-5" />
        </div>
      )
    }
    const thumbs = playlist.songs.slice(0, 4).map(s => s.thumbnail_url)
    if (thumbs.length < 4) {
      return <img src={thumbs[0]} alt="" className="h-12 w-12 rounded-xl border border-glass-border object-cover" />
    }
    return (
      <div className="grid h-12 w-12 grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden rounded-xl border border-glass-border bg-black/60">
        {thumbs.map((t, i) => (
          <img key={i} src={t} alt="" className="h-full w-full object-cover" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] bg-bg-base">
      <aside className="border-b border-glass-border md:border-b-0 md:border-r border-glass-border bg-black overflow-y-auto">
        <div className="border-b border-glass-border p-4">
          <form className="flex gap-2" onSubmit={handleCreate}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New playlist title"
              className="h-10 min-w-0 flex-1 rounded-xl border border-glass-border bg-white/[0.06] px-3.5 text-xs font-semibold text-text-primary outline-none focus:border-accent"
            />
            <button disabled={createMut.isPending} className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-accent-glow hover:scale-105 transition-all btn-press" aria-label="Create playlist">
              <Plus className="h-5 w-5" />
            </button>
          </form>
        </div>
        
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h3 className="text-xs font-extrabold tracking-wider text-text-tertiary uppercase">Playlists</h3>
          <div className="flex items-center gap-1">
            <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-lg border transition-all ${viewMode === 'list' ? 'border-accent text-accent bg-accent/15' : 'border-transparent text-text-tertiary hover:text-text-primary'}`}><ListIcon className="h-4 w-4" /></button>
            <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-lg border transition-all ${viewMode === 'grid' ? 'border-accent text-accent bg-accent/15' : 'border-transparent text-text-tertiary hover:text-text-primary'}`}><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>

        <div className={`p-2.5 overflow-y-auto ${viewMode === 'grid' ? 'grid grid-cols-2 gap-2.5' : 'flex flex-col gap-1.5'}`}>
          {playlists.map((playlist) => (
            <div
              key={playlist.id}
              onClick={() => setActiveId(playlist.id)}
              className={`group flex items-center gap-3 rounded-2xl border cursor-pointer transition-all ${
                viewMode === 'grid' ? 'flex-col items-start p-3' : 'px-3 py-2.5'
              } ${active?.id === playlist.id ? 'border-accent/40 bg-accent/15 text-text-primary shadow-accent-glow' : 'border-glass-border bg-white/[0.02] text-text-secondary hover:bg-white/[0.06] hover:text-text-primary'}`}
            >
              {viewMode === 'grid' && (
                <div className="w-full aspect-square rounded-xl border border-glass-border overflow-hidden bg-black/40 flex items-center justify-center">
                  {playlist.songs.length > 0 ? (
                    <img src={getProxyImageUrl(playlist.songs[0].thumbnail_url)} className="w-full h-full object-cover" />
                  ) : <ListIcon className="h-8 w-8 text-text-tertiary" />}
                </div>
              )}
              {viewMode === 'list' && <PlaylistArtwork playlist={playlist} />}
              <div className="flex-1 min-w-0 flex flex-col">
                <span className="truncate text-sm font-bold">{playlist.title}</span>
                <span className="text-xs text-text-tertiary">{playlist.songs.length} track{playlist.songs.length !== 1 ? 's' : ''}</span>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <section className="min-h-0 overflow-y-auto relative bg-bg-base">
        {!active ? (
          <EmptyState 
            icon={<ListIcon className="h-10 w-10 text-text-tertiary" />}
            title="No playlists yet" 
            description="Create your first playlist in the left sidebar." 
          />
        ) : (
          <>
            <div className="sticky top-0 z-10 bg-black/80 backdrop-blur-xl border-b border-glass-border px-8 py-6 flex items-center gap-6">
              <div className="w-28 h-28 shrink-0 rounded-2xl border border-glass-border overflow-hidden bg-white/[0.04] shadow-float">
                {active.songs.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-text-tertiary">
                    <ListIcon className="h-10 w-10" />
                  </div>
                ) : (
                  <img src={getProxyImageUrl(active.songs[0].thumbnail_url)} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold tracking-wider text-accent uppercase mb-1">Playlist</p>
                {editingId === active.id ? (
                  <div className="flex items-center gap-2 mb-2">
                    <input 
                      autoFocus
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && submitEdit(active.id)}
                      className="bg-black/80 text-2xl font-extrabold text-text-primary px-3 py-1 rounded-xl outline-none border border-accent"
                    />
                    <button onClick={() => submitEdit(active.id)} className="p-2 rounded-xl bg-accent text-accent-ink shadow-accent-glow btn-press"><Check className="w-4 h-4" /></button>
                    <button onClick={() => setEditingId(null)} className="p-2 rounded-xl bg-white/10 text-text-primary btn-press"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <h2 
                    onClick={() => startEditing(active)} 
                    className="truncate text-3xl font-extrabold text-text-primary cursor-pointer hover:text-accent transition-colors mb-1"
                  >
                    {active.title}
                  </h2>
                )}
                <p className="text-xs font-medium text-text-tertiary mb-4">{active.songs.length} track{active.songs.length !== 1 ? 's' : ''}</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button onClick={handlePlayAll} disabled={active.songs.length === 0} className="flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-xs font-extrabold text-accent-ink shadow-accent-glow hover:scale-105 transition-all btn-press disabled:opacity-50">
                    <Play className="h-4 w-4 fill-current" />
                    Play
                  </button>
                  <button onClick={handleShuffleAll} disabled={active.songs.length === 0} className="flex h-10 items-center gap-2 rounded-full bg-white/[0.06] border border-glass-border px-4 text-xs font-semibold text-text-primary hover:bg-white/10 transition-all btn-press disabled:opacity-50">
                    <Shuffle className="h-3.5 w-3.5" />
                    Shuffle
                  </button>
                  <button onClick={handleDownloadAll} disabled={active.songs.length === 0} className="flex h-10 items-center gap-2 rounded-full bg-white/[0.06] border border-glass-border px-4 text-xs font-semibold text-text-primary hover:bg-white/10 transition-all btn-press disabled:opacity-50">
                    <DownloadCloud className="h-3.5 w-3.5" />
                    Download All
                  </button>
                </div>
              </div>
              <Tooltip content="Delete playlist" position="bottom">
                <button
                  onClick={() => setIsConfirmOpen(true)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-glass-border bg-white/[0.04] text-text-tertiary hover:border-danger/40 hover:text-danger transition-all btn-press shrink-0 focus:outline-none"
                  aria-label={`Delete ${active.title}`}
                >
                  <Trash2 className="h-4 w-4" />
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
                  icon={<ListIcon className="h-12 w-12 text-text-tertiary" />}
                  title="Playlist is empty" 
                  description="Use the Add to Playlist action on any song to build this playlist." 
                />
                <div className="mt-6 flex justify-center">
                  <Link to="/" className="text-xs font-bold text-accent hover:underline">Browse songs</Link>
                </div>
              </div>
            ) : (
              <div className="p-6 max-w-7xl mx-auto">
                <Reorder.Group axis="y" values={active.songs} onReorder={handleReorder} className="flex flex-col gap-2">
                  {active.songs.map((track, index) => (
                    <Reorder.Item key={track.id} value={track} className="relative group/reorder">
                      <div className="flex items-center gap-2">
                        <div className="w-6 shrink-0 flex items-center justify-center opacity-0 group-hover/reorder:opacity-100 cursor-grab active:cursor-grabbing text-text-tertiary">
                          <GripVertical className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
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
