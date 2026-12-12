import { useState } from 'react'
import { Plus, Trash2, List as ListIcon, LayoutGrid, Check, X, GripVertical, Play, Shuffle, DownloadCloud, Import, Link2, CheckCircle2, XCircle, Loader2, Pin, PinOff } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { EmptyState } from '@/components/EmptyState'
import { SongCard } from '@/components/SongCard'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Tooltip } from '@/components/Tooltip'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPlaylists, createPlaylist, updatePlaylist, deletePlaylist, reorderPlaylistSongs, importPlaylist } from '@/api/playlists'
import type { ImportEvent } from '@/api/playlists'
import { getTopListening } from '@/api/history'
import type { Playlist } from '@/api/playlists'
import { Reorder } from 'framer-motion'
import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { usePlayerStore } from '@/stores/playerStore'
import { useDownloadStore } from '@/stores/downloadStore'
import { useToastStore } from '@/stores/toastStore'
import { useSidebarStore } from '@/stores/sidebarStore'
import { getProxyImageUrl } from '@/utils/image'

export function Playlists() {
  const queryClient = useQueryClient()
  const { pinnedPlaylistIds, togglePlaylist } = useSidebarStore()
  const { data: dbPlaylists = [] } = useQuery({ queryKey: ['playlists'], queryFn: getPlaylists })
  const { data: topListening } = useQuery({ queryKey: ['history', 'top'], queryFn: () => getTopListening(20) })
  
  // Compute Top 20 auto-playlist
  const top20Playlist = useMemo(() => {
    if (!topListening || topListening.length === 0) return null
    
    return {
      id: 'system_top_20',
      title: 'Your Top 20',
      songs: topListening,
      isSystem: true
    }
  }, [topListening])

  const playlists = useMemo(() => {
    return top20Playlist ? [top20Playlist, ...dbPlaylists] : dbPlaylists
  }, [top20Playlist, dbPlaylists])

  const [name, setName] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [isCreating, setIsCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const { playContext, toggleShuffle, shuffle } = usePlayerStore()
  const startDownload = useDownloadStore((s) => s.startDownload)
  const pushToast = useToastStore((s) => s.pushToast)

  // Import state
  const [isImporting, setIsImporting] = useState(false)
  const [importUrl, setImportUrl] = useState('')
  const [showImportInput, setShowImportInput] = useState(false)
  const [importProgress, setImportProgress] = useState<{
    status: string
    playlistTitle?: string
    current: number
    total: number
    currentTrack?: string
    currentArtist?: string
    matched: number
    failed: number
    lastStatus?: 'ok' | 'not_found'
  } | null>(null)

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

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault()
    const url = importUrl.trim()
    if (!url || isImporting) return

    setIsImporting(true)
    setImportProgress({ status: 'connecting', current: 0, total: 0, matched: 0, failed: 0 })

    try {
      await importPlaylist(url, (event: ImportEvent) => {
        switch (event.type) {
          case 'status':
            setImportProgress(prev => prev ? { ...prev, status: event.message } : null)
            break
          case 'info':
            setImportProgress(prev => prev ? {
              ...prev,
              status: 'matching',
              playlistTitle: event.title,
              total: event.total,
            } : null)
            break
          case 'searching':
            setImportProgress(prev => prev ? {
              ...prev,
              status: 'searching',
              current: event.index,
              currentTrack: event.title,
              currentArtist: event.artist,
            } : null)
            break
          case 'match':
            setImportProgress(prev => prev ? {
              ...prev,
              status: 'matching',
              current: event.index,
              currentTrack: event.title,
              currentArtist: event.artist,
              lastStatus: event.status,
              matched: event.status === 'ok' ? prev.matched + 1 : prev.matched,
              failed: event.status === 'not_found' ? prev.failed + 1 : prev.failed,
            } : null)
            break
          case 'saving':
            setImportProgress(prev => prev ? { ...prev, status: 'saving' } : null)
            break
          case 'complete':
            pushToast('success', `Imported "${event.title}" — ${event.matched} tracks`)
            queryClient.invalidateQueries({ queryKey: ['playlists'] })
            setActiveId(event.playlist_id)
            break
          case 'error':
            pushToast('error', event.message)
            break
        }
      })
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Import failed')
    } finally {
      setIsImporting(false)
      setImportProgress(null)
      setImportUrl('')
      setShowImportInput(false)
    }
  }

  const PlaylistArtwork = ({ playlist }: { playlist: Playlist }) => {
    if (playlist.songs.length === 0) {
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-md bg-white/[0.05] text-white/40">
          <ListIcon className="h-5 w-5" />
        </div>
      )
    }
    const thumbs = playlist.songs.slice(0, 4).map(s => s.thumbnail_url)
    if (thumbs.length < 4) {
      return <img src={thumbs[0]} alt="" className="h-12 w-12 rounded-md object-cover" />
    }
    return (
      <div className="grid h-12 w-12 grid-cols-2 grid-rows-2 gap-px overflow-hidden rounded-md bg-white/10">
        {thumbs.map((t, i) => (
          <img key={i} src={t} alt="" className="h-full w-full object-cover" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[270px_minmax(0,1fr)] bg-black">
      <aside className="border-b border-white/[0.08] md:border-b-0 md:border-r md:border-white/[0.08] bg-black overflow-y-auto flex flex-col">
        <div className="flex items-end justify-between px-5 pt-10 pb-3">
          <div>
            <div className="w-6 h-[3px] bg-accent rounded-full mb-2.5" />
            <h3 className="text-xl font-black text-white tracking-tight">Playlists</h3>
          </div>
          <div className="flex items-center gap-1 text-white/45 pb-0.5">
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg border transition-all ${
                viewMode === 'list'
                  ? 'text-white bg-white/[0.12] border-white/20'
                  : 'bg-transparent border-transparent hover:text-white hover:bg-white/[0.08] hover:border-white/15'
              }`}
              aria-label="List view"
              title="List view"
            >
              <ListIcon className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg border transition-all ${
                viewMode === 'grid'
                  ? 'text-white bg-white/[0.12] border-white/20'
                  : 'bg-transparent border-transparent hover:text-white hover:bg-white/[0.08] hover:border-white/15'
              }`}
              aria-label="Grid view"
              title="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="px-4 pb-3 flex items-center gap-2">
          <button
            onClick={() => setIsCreating(!isCreating)}
            className={`flex-1 flex items-center justify-center gap-1.5 h-8 rounded-full text-xs font-semibold border transition-all btn-press ${
              isCreating
                ? 'text-white bg-white/[0.14] border-white/25'
                : 'bg-white/[0.05] border-white/[0.1] text-white/80 hover:text-white hover:bg-white/[0.1] hover:border-white/20'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
          <button
            onClick={() => setShowImportInput(!showImportInput)}
            className={`flex-[1.45] flex items-center justify-center gap-1.5 h-8 rounded-full text-xs font-semibold border transition-all btn-press ${
              showImportInput
                ? 'text-accent bg-accent/15 border-accent/35'
                : 'bg-white/[0.05] border-white/[0.1] text-white/80 hover:text-white hover:bg-white/[0.1] hover:border-white/20'
            }`}
            title="Import YouTube Music or Spotify playlist"
          >
            <Import className="h-3.5 w-3.5" />
            <span>YT / Spotify</span>
          </button>
        </div>

        <AnimatePresence>
          {showImportInput && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-3 space-y-1.5">
                <form className="flex gap-2" onSubmit={handleImport}>
                  <div className="relative flex-1">
                    <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/30" />
                    <input
                      autoFocus
                      value={importUrl}
                      onChange={(e) => setImportUrl(e.target.value)}
                      placeholder="Paste YT Music or Spotify URL…"
                      disabled={isImporting}
                      className="h-9 w-full min-w-0 rounded-lg border border-glass-border bg-white/[0.04] pl-9 pr-3 text-xs font-semibold text-text-primary outline-none focus:border-accent/50 transition-all placeholder:text-white/30 disabled:opacity-50"
                    />
                  </div>
                </form>
                <p className="text-[11px] text-white/40 px-1">
                  Paste any public YouTube Music or Spotify playlist link and press Enter.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {importProgress && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="mx-3 mb-3 rounded-xl border border-accent/20 bg-accent/[0.05] p-3.5">
                {importProgress.playlistTitle && (
                  <p className="text-[13px] font-bold text-white truncate mb-2">
                    {importProgress.playlistTitle}
                  </p>
                )}

                {importProgress.total > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40 shadow-inner mb-2">
                    <motion.div
                      className="h-full bg-accent shadow-[0_0_10px_rgba(255,45,85,0.5)]"
                      animate={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {importProgress.status === 'saving' ? (
                    <Loader2 className="h-3.5 w-3.5 text-accent animate-spin flex-shrink-0" />
                  ) : importProgress.lastStatus === 'ok' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-400 flex-shrink-0" />
                  ) : importProgress.lastStatus === 'not_found' ? (
                    <XCircle className="h-3.5 w-3.5 text-white/30 flex-shrink-0" />
                  ) : (
                    <Loader2 className="h-3.5 w-3.5 text-accent animate-spin flex-shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    {importProgress.currentTrack ? (
                      <p className="text-[11px] font-semibold text-white/70 truncate">
                        {importProgress.currentTrack}
                        {importProgress.currentArtist && <span className="text-white/40"> — {importProgress.currentArtist}</span>}
                      </p>
                    ) : (
                      <p className="text-[11px] font-semibold text-white/50">
                        {importProgress.status === 'saving' ? 'Saving playlist…' : 'Connecting…'}
                      </p>
                    )}
                  </div>
                </div>

                {importProgress.total > 0 && (
                  <p className="text-[10px] font-bold text-white/40 mt-2">
                    {importProgress.current}/{importProgress.total}
                    {importProgress.matched > 0 && <span className="text-green-400/80"> · {importProgress.matched} matched</span>}
                    {importProgress.failed > 0 && <span className="text-white/30"> · {importProgress.failed} skipped</span>}
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {isCreating && (
          <div className="px-3 pb-3">
            <form className="flex gap-2" onSubmit={(e) => { handleCreate(e); setIsCreating(false); }}>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Playlist name..."
                className="h-9 min-w-0 flex-1 rounded-lg border border-glass-border bg-white/[0.04] px-3 text-xs font-semibold text-text-primary outline-none focus:border-white/20 transition-all"
                onBlur={() => { if (!name.trim()) setIsCreating(false); }}
              />
            </form>
          </div>
        )}

        <div className={`pb-28 overflow-y-auto ${viewMode === 'grid' ? 'grid grid-cols-2 gap-2 px-3' : 'flex flex-col gap-0.5 px-2.5'}`}>
          {playlists.map((playlist) => (
            <div
              key={playlist.id}
              onClick={() => setActiveId(playlist.id)}
              className={`group flex items-center gap-3 cursor-pointer rounded-xl transition-all ${
                viewMode === 'grid' ? 'flex-col items-start p-2.5' : 'px-3 py-2.5'
              } ${active?.id === playlist.id ? 'bg-white/[0.1] text-white' : 'text-white/60 hover:bg-white/[0.04] hover:text-white'}`}
            >
              {viewMode === 'grid' && (
                <div className="w-full aspect-square rounded-lg overflow-hidden bg-white/5 flex items-center justify-center shadow-md">
                  {playlist.songs.length > 0 ? (
                    <img src={getProxyImageUrl(playlist.songs[0].thumbnail_url)} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : <ListIcon className="h-8 w-8 text-white/20" />}
                </div>
              )}
              {viewMode === 'list' && (
                <div className="shrink-0 rounded-md overflow-hidden bg-white/5 shadow-sm">
                  <PlaylistArtwork playlist={playlist} />
                </div>
              )}
              <div className="flex-1 min-w-0 flex flex-col justify-center">
                <span className={`truncate text-sm font-semibold ${active?.id === playlist.id ? 'text-white' : 'text-text-primary group-hover:text-white transition-colors'}`}>{playlist.title}</span>
                <span className="text-[11px] font-medium text-text-tertiary mt-0.5">{playlist.songs.length} track{playlist.songs.length !== 1 ? 's' : ''}</span>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <section className="min-h-0 overflow-y-auto relative bg-black pb-28">
        {!active ? (
          <EmptyState 
            icon={<ListIcon className="h-10 w-10 text-text-tertiary" />}
            title="No playlists yet" 
            description="Create your first playlist in the left sidebar." 
          />
        ) : (
          <>
            <div className="sticky top-0 z-10 bg-black/85 backdrop-blur-xl border-b border-white/[0.08] px-6 md:px-8 pt-10 pb-6 flex items-center gap-6">
              <div className="w-28 h-28 shrink-0 rounded-2xl border border-white/[0.1] overflow-hidden bg-white/[0.04] shadow-2xl">
                {active.songs.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-white/30">
                    <ListIcon className="h-10 w-10" />
                  </div>
                ) : (
                  <img src={getProxyImageUrl(active.songs[0].thumbnail_url)} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="w-8 h-[3px] bg-accent rounded-full mb-2.5" />
                <p className="text-[11px] font-bold tracking-wider text-accent uppercase mb-1">{(active as any).isSystem ? 'Auto Playlist' : 'Playlist'}</p>
                {editingId === active.id && !(active as any).isSystem ? (
                  <div className="flex items-center gap-2 mb-2">
                    <input 
                      autoFocus
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && submitEdit(active.id)}
                      className="bg-black/80 text-2xl md:text-3xl font-black text-white px-3 py-1 rounded-xl outline-none border border-accent"
                    />
                    <button onClick={() => submitEdit(active.id)} className="p-2 rounded-xl bg-accent text-accent-ink shadow-accent-glow btn-press"><Check className="w-4 h-4" /></button>
                    <button onClick={() => setEditingId(null)} className="p-2 rounded-xl bg-white/10 text-white btn-press"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <h2 
                    onClick={() => !(active as any).isSystem && startEditing(active)} 
                    className={`truncate text-3xl md:text-4xl font-black text-white tracking-tight mb-1 ${(active as any).isSystem ? '' : 'cursor-pointer hover:text-accent transition-colors'}`}
                  >
                    {active.title}
                  </h2>
                )}
                <p className="text-xs md:text-sm font-medium text-white/45 mb-4">{active.songs.length} track{active.songs.length !== 1 ? 's' : ''}</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button onClick={handlePlayAll} disabled={active.songs.length === 0} className="flex h-9 items-center gap-2 rounded-full bg-accent px-5 text-xs font-bold text-accent-ink shadow-accent-glow hover:scale-105 transition-all btn-press disabled:opacity-50">
                    <Play className="h-4 w-4 fill-current" />
                    Play
                  </button>
                  <button onClick={handleShuffleAll} disabled={active.songs.length === 0} className="flex h-9 items-center gap-2 rounded-full bg-transparent border border-transparent px-4 text-xs font-semibold text-white/65 hover:text-white hover:bg-white/[0.08] hover:border-white/15 transition-all btn-press disabled:opacity-50">
                    <Shuffle className="h-3.5 w-3.5" />
                    Shuffle
                  </button>
                  <button onClick={handleDownloadAll} disabled={active.songs.length === 0} className="flex h-9 items-center gap-2 rounded-full bg-transparent border border-transparent px-4 text-xs font-semibold text-white/65 hover:text-white hover:bg-white/[0.08] hover:border-white/15 transition-all btn-press disabled:opacity-50">
                    <DownloadCloud className="h-3.5 w-3.5" />
                    Download All
                  </button>
                </div>
              </div>
              {!(active as any).isSystem && (
                <div className="flex flex-col gap-2 shrink-0">
                  <Tooltip content={pinnedPlaylistIds.includes(active.id) ? "Unpin from sidebar" : "Pin to sidebar"} position="bottom">
                    <button
                      onClick={() => togglePlaylist(active.id)}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all btn-press focus:outline-none ${
                        pinnedPlaylistIds.includes(active.id)
                          ? 'text-accent border-accent/40 bg-accent/10'
                          : 'bg-transparent border-transparent text-text-tertiary hover:bg-white/[0.06] hover:border-white/20 hover:text-white'
                      }`}
                      aria-label="Toggle pin to sidebar"
                    >
                      {pinnedPlaylistIds.includes(active.id) ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    </button>
                  </Tooltip>
                  <Tooltip content="Delete playlist" position="bottom">
                    <button
                      onClick={() => setIsConfirmOpen(true)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-transparent bg-transparent text-text-tertiary hover:bg-white/[0.06] hover:border-danger/40 hover:text-danger transition-all btn-press focus:outline-none"
                      aria-label={`Delete ${active.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </Tooltip>
                </div>
              )}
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
                {(active as any).isSystem ? (
                  <div className="flex flex-col gap-2">
                    {active.songs.map((track, index) => (
                      <div key={track.id || track.video_id || index} className="relative group/reorder">
                        <div className="flex items-center gap-2">
                          <div className="w-6 shrink-0 flex items-center justify-center text-text-tertiary opacity-0"></div>
                          <div className="flex-1 min-w-0">
                            <SongCard result={{ ...track, view_count: null, published_date: null, url: '' }} index={index} variant="row" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Reorder.Group axis="y" values={active.songs} onReorder={handleReorder} className="flex flex-col gap-2">
                    {active.songs.map((track, index) => (
                      <Reorder.Item key={track.id || track.video_id || index} value={track} className="relative group/reorder">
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
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
