import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, Heart, ListMusic, ListPlus, Play, Pause, Check, Plus, ArrowRightToLine } from 'lucide-react'
import { Tooltip } from './Tooltip'
import { useDownloadStore } from '@/stores/downloadStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toastStore'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPlaylists, addSongToPlaylist, createPlaylist, removeSongFromPlaylist } from '@/api/playlists'

interface SongActionsProps {
  track: any // Must contain video_id, title, channel, thumbnail_url, duration
  showPlay?: boolean
  showQueue?: boolean
  showLike?: boolean
  showPlaylist?: boolean
  showDownload?: boolean
  isCurrent?: boolean
  iconOnly?: boolean
  className?: string
}

export function SongActions({
  track,
  showPlay = false,
  showQueue = true,
  showLike = true,
  showPlaylist = true,
  showDownload = true,
  isCurrent = false,
  iconOnly = false,
  className = ""
}: SongActionsProps) {
  const { openModal } = useDownloadStore()
  const playTrack = usePlayerStore(s => s.playTrack)
  const addToQueue = usePlayerStore(s => s.addToQueue)
  const insertNext = usePlayerStore(s => s.insertNext)
  const togglePlayPause = usePlayerStore(s => s.togglePlayPause)
  const isPlaying = usePlayerStore(s => s.isPlaying)
  const toggleFavorite = useLibraryStore(s => s.toggleFavorite)
  const isFavorite = useLibraryStore(s => s.favorites.some(f => f.video_id === track.video_id))
  const pushToast = useToastStore(s => s.pushToast)
  const queryClient = useQueryClient()
  
  const { data: playlists = [] } = useQuery({ queryKey: ['playlists'], queryFn: getPlaylists })
  
  const addMut = useMutation({
    mutationFn: ({ pId, song }: { pId: string, song: any }) => addSongToPlaylist(pId, song),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      pushToast('success', `Added to playlist`)
      setPlaylistOpen(false)
    },
  })
  
  const removeMut = useMutation({
    mutationFn: ({ pId, sId }: { pId: string, sId: string }) => removeSongFromPlaylist(pId, sId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      pushToast('success', `Removed from playlist`)
    },
  })

  const createMut = useMutation({
    mutationFn: (title: string) => createPlaylist(title),
    onSuccess: (newPlaylist) => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      addMut.mutate({ pId: newPlaylist.id, song: track })
    }
  })

  const liked = isFavorite

  const handleToggleFavorite = () => {
    toggleFavorite(track)
    if (liked) {
      pushToast('info', 'Removed from favorites')
    } else {
      pushToast('success', 'Added to favorites')
    }
  }

  const handleAddToQueue = () => {
    addToQueue(track)
    pushToast('success', 'Added to queue')
  }

  const handlePlayNext = () => {
    insertNext(track)
    pushToast('success', 'Playing next')
  }
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const playlistRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!playlistOpen) return
    const handler = (e: MouseEvent) => {
      if (playlistRef.current && !playlistRef.current.contains(e.target as Node)) {
        setPlaylistOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [playlistOpen])

  const handlePlaylistClick = (playlistId: string) => {
    const playlist = playlists.find(p => p.id === playlistId)
    const existingSong = playlist?.songs.find(s => s.video_id === track.video_id)
    if (existingSong) {
      removeMut.mutate({ pId: playlistId, sId: existingSong.id })
    } else {
      addMut.mutate({ pId: playlistId, song: track })
    }
  }

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (newPlaylistName.trim()) {
      createMut.mutate(newPlaylistName.trim())
      setNewPlaylistName('')
    }
  }

  // Prevents row clicks when interacting with buttons
  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation()

  return (
    <div className={`flex flex-shrink-0 items-center gap-1.5 ${className}`} onClick={stopPropagation}>
      {showPlay && (
        <Tooltip content={isCurrent && isPlaying ? "Pause" : "Play"}>
          <button
            type="button"
            onClick={() => isCurrent ? togglePlayPause() : playTrack(track)}
            aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className="flex min-h-8 min-w-8 items-center justify-center gap-1 rounded border border-border-default bg-bg-overlay px-2 py-1.5 text-xs font-medium text-text-secondary transition-all active:scale-95 hover:border-text-primary hover:bg-bg-elevated hover:text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            {isCurrent && isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span className={iconOnly ? "sr-only" : "hidden sm:inline"}>{isCurrent && isPlaying ? 'Pause' : 'Play'}</span>
          </button>
        </Tooltip>
      )}
      
      {showQueue && (
        <>
          <Tooltip content="Play next">
            <button
              type="button"
              onClick={handlePlayNext}
              aria-label={`Play ${track.title} next`}
              className="flex min-h-8 min-w-8 items-center justify-center rounded border border-border-default bg-bg-overlay text-text-secondary transition-all active:scale-95 hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <ArrowRightToLine className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip content="Add to queue">
            <button
              type="button"
              onClick={handleAddToQueue}
              aria-label={`Add ${track.title} to queue`}
              className="flex min-h-8 min-w-8 items-center justify-center rounded border border-border-default bg-bg-overlay text-text-secondary transition-all active:scale-95 hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <ListPlus className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </>
      )}

      {showLike && (
        <Tooltip content={liked ? 'Unlike' : 'Like'}>
          <button
            type="button"
            onClick={handleToggleFavorite}
            aria-label={liked ? `Unlike ${track.title}` : `Like ${track.title}`}
            className={`flex min-h-8 min-w-8 items-center justify-center rounded border border-border-default bg-bg-overlay transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
              liked ? 'text-accent border-accent/30' : 'text-text-secondary hover:text-accent hover:border-accent/30'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current text-accent' : ''}`} />
          </button>
        </Tooltip>
      )}

      {showPlaylist && (
        <div ref={playlistRef} className="relative">
          <Tooltip content="Add to playlist">
            <button
              type="button"
              onClick={() => setPlaylistOpen((v) => !v)}
              aria-label={`Add ${track.title} to playlist`}
              className={`flex min-h-8 min-w-8 items-center justify-center rounded border border-border-default bg-bg-overlay text-text-secondary transition-all active:scale-95 hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${playlistOpen ? 'border-accent bg-accent-muted text-accent' : ''}`}
            >
              <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>
          <AnimatePresence>
            {playlistOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ duration: 0.13 }}
                className="absolute right-0 bottom-full mb-1 z-[100] w-48 overflow-hidden rounded-md border border-border-default bg-bg-elevated shadow-elevated origin-bottom-right"
                role="listbox"
                aria-label="Select playlist"
              >
                <div className="max-h-48 overflow-y-auto">
                  {playlists.length === 0 && (
                    <p className="px-3 py-2 text-xs text-text-tertiary italic">No playlists yet</p>
                  )}
                  {playlists.map((playlist) => {
                    const isInPlaylist = playlist.songs.some(s => s.video_id === track.video_id)
                    return (
                      <button
                        key={playlist.id}
                        type="button"
                        role="option"
                        aria-selected={isInPlaylist}
                        onClick={() => handlePlaylistClick(playlist.id)}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-text-secondary transition-colors hover:bg-bg-surface hover:text-text-primary focus:outline-none"
                      >
                        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                          {isInPlaylist && <Check className="w-3 h-3 text-accent" />}
                        </div>
                        <span className="truncate flex-1">{playlist.title}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="border-t border-border-subtle p-2">
                  <form onSubmit={handleCreateSubmit} className="flex items-center gap-1">
                    <input 
                      value={newPlaylistName}
                      onChange={e => setNewPlaylistName(e.target.value)}
                      placeholder="New playlist..." 
                      className="flex-1 bg-bg-surface border border-border-default rounded px-2 py-1 text-xs outline-none focus:border-accent min-w-0"
                    />
                    <button disabled={createMut.isPending || !newPlaylistName.trim()} className="p-1 rounded bg-accent text-accent-ink hover:bg-accent-hover disabled:opacity-50 flex-shrink-0">
                      <Plus className="w-3 h-3" />
                    </button>
                  </form>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {showDownload && (
        <Tooltip content="Download">
          <button
            type="button"
            onClick={() => openModal(track)}
            aria-label={`Download ${track.title}`}
            className="flex min-h-8 min-w-8 items-center justify-center gap-1 rounded border border-border-default bg-bg-overlay px-2 py-1.5 text-xs font-medium text-text-secondary transition-all active:scale-95 hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <Download className="h-3.5 w-3.5" />
            <span className={iconOnly ? "sr-only" : "hidden sm:inline"}>Save</span>
          </button>
        </Tooltip>
      )}
    </div>
  )
}
