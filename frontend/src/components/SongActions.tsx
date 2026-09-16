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
import { favoritesApi } from '@/api/favorites'

interface SongActionsProps {
  track: any
  showPlay?: boolean
  showQueue?: boolean
  showLike?: boolean
  showPlaylist?: boolean
  showDownload?: boolean
  isCurrent?: boolean
  iconOnly?: boolean
  className?: string
  buttonClassName?: string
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
  className = "",
  buttonClassName = "",
}: SongActionsProps) {

  const { openModal }       = useDownloadStore()
  const playTrack           = usePlayerStore(s => s.playTrack)
  const addToQueue          = usePlayerStore(s => s.addToQueue)
  const insertNext          = usePlayerStore(s => s.insertNext)
  const togglePlayPause     = usePlayerStore(s => s.togglePlayPause)
  const isPlaying           = usePlayerStore(s => s.isPlaying)
  const pushToast           = useToastStore(s => s.pushToast)
  const queryClient         = useQueryClient()
  const { data: playlists = [] } = useQuery({ queryKey: ['playlists'], queryFn: getPlaylists })
  const { data: favorites = [] } = useQuery({ queryKey: ['favorites'], queryFn: favoritesApi.getFavorites })

  const isFavorite = favorites.some(f => f.video_id === track.video_id)

  const toggleFavoriteMut = useMutation({
    mutationFn: (t: any) => isFavorite ? favoritesApi.removeFavorite(t.video_id) : favoritesApi.addFavorite(t),
    onMutate: async (t: any) => {
      await queryClient.cancelQueries({ queryKey: ['favorites'] })
      const previous = queryClient.getQueryData<any[]>(['favorites'])
      queryClient.setQueryData<any[]>(['favorites'], old => {
        if (!old) return []
        return isFavorite ? old.filter(f => f.video_id !== t.video_id) : [t, ...old]
      })
      return { previous }
    },
    onError: (err, newTodo, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['favorites'], context.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] })
    }
  })

  const addMut = useMutation({
    mutationFn: ({ pId, song }: { pId: string, song: any }) => addSongToPlaylist(pId, song),
    onSuccess: () => {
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
    toggleFavoriteMut.mutate(track)
    pushToast(liked ? 'info' : 'success', liked ? 'Removed from favorites' : 'Added to favorites')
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

  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation()

  // Base modern glass button styles
  const btnBase = "flex items-center justify-center rounded-full border border-glass-border transition-all duration-200 btn-press focus:outline-none focus:border-accent"
  
  // Consistent size classes
  const sizeClass = iconOnly 
    ? (buttonClassName || "h-9 w-9") 
    : (buttonClassName || "h-9 px-3.5 gap-1.5 text-xs font-semibold")

  // State base classes
  const activeBase = "bg-accent text-accent-ink border-accent shadow-accent-glow"
  const inactiveBase = "bg-white/[0.04] text-text-secondary hover:bg-white/[0.1] hover:text-text-primary"

  // Scale icons based on button size
  const svgClass = iconOnly && buttonClassName.includes('11') 
    ? "h-5 w-5" 
    : (iconOnly ? "h-4 w-4" : "h-3.5 w-3.5")


  return (
    <div className={`flex flex-shrink-0 items-center gap-2 ${className}`} onClick={stopPropagation}>
      {showPlay && (
        <Tooltip content={isCurrent && isPlaying ? "Pause" : "Play"}>
          <button
            type="button"
            onClick={() => isCurrent ? togglePlayPause() : playTrack(track)}
            aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className={`${btnBase} ${sizeClass} ${inactiveBase} hover:bg-accent`}
          >
            {isCurrent && isPlaying ? (
              <Pause className={`${svgClass} fill-current`} />
            ) : (
              <Play className={`${svgClass} fill-current`} />
            )}
            <span className={iconOnly ? "sr-only" : "hidden sm:inline"}>{isCurrent && isPlaying ? 'Pause' : 'Play'}</span>
          </button>
        </Tooltip>
      )}

      {showQueue && (
        <>
          <Tooltip content="Play next">
            <button type="button" onClick={handlePlayNext} aria-label={`Play ${track.title} next`} className={`${btnBase} ${sizeClass} ${inactiveBase} hover:bg-[#3B82F6]`}>
              <ArrowRightToLine className={svgClass} />
            </button>
          </Tooltip>
          <Tooltip content="Add to queue">
            <button type="button" onClick={handleAddToQueue} aria-label={`Add ${track.title} to queue`} className={`${btnBase} ${sizeClass} ${inactiveBase} hover:bg-[#3B82F6]`}>
              <ListPlus className={svgClass} />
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
            className={`${btnBase} ${sizeClass} ${liked ? `bg-[#F43F5E] ${activeBase}` : `${inactiveBase} hover:bg-[#F43F5E]`}`}
          >
            <Heart className={`${svgClass} ${liked ? 'fill-current' : ''}`} />
          </button>
        </Tooltip>
      )}

      {showPlaylist && (
        <div ref={playlistRef} className="relative inline-flex items-center justify-center">
          <Tooltip content="Add to playlist">
            <button
              type="button"
              onClick={() => setPlaylistOpen((v) => !v)}
              aria-label={`Add ${track.title} to playlist`}
              className={`${btnBase} ${sizeClass} ${playlistOpen ? `bg-[#8B5CF6] ${activeBase}` : `${inactiveBase} hover:bg-[#8B5CF6]`}`}
            >
              <ListMusic className={svgClass} aria-hidden="true" />
            </button>
          </Tooltip>
          <AnimatePresence>
            {playlistOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 bottom-full mb-2 z-[100] w-56 overflow-hidden rounded-2xl border border-glass-border bg-bg-sheet/95 backdrop-blur-2xl shadow-float origin-bottom-right"
                role="listbox"
                aria-label="Select playlist"
              >
                <div className="max-h-48 overflow-y-auto">
                  {playlists.length === 0 && (
                    <p className="px-4 py-3 text-xs text-text-tertiary italic">No playlists created</p>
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
                        className="flex w-full items-center gap-2.5 border-b border-glass-border px-3.5 py-2.5 text-left text-xs font-semibold text-text-primary transition-colors hover:bg-white/10 last:border-b-0"
                      >
                        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 text-accent">
                          {isInPlaylist && <Check className="w-4 h-4" />}
                        </div>
                        <span className="truncate flex-1">{playlist.title}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="border-t border-glass-border p-2.5 bg-black/40">
                  <form onSubmit={handleCreateSubmit} className="flex items-center gap-1.5">
                    <input
                      value={newPlaylistName}
                      onChange={e => setNewPlaylistName(e.target.value)}
                      placeholder="New playlist..."
                      className="flex-1 rounded-xl border border-glass-border bg-white/[0.06] px-3 py-1.5 text-xs text-text-primary outline-none min-w-0 placeholder:text-text-tertiary focus:border-accent"
                    />
                    <button
                      disabled={createMut.isPending || !newPlaylistName.trim()}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-accent-glow transition-all btn-press disabled:opacity-50 flex-shrink-0"
                    >
                      <Plus className="w-4 h-4" />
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
            className={`${btnBase} ${sizeClass} ${inactiveBase} hover:bg-[#10B981]`}
          >
            <Download className={svgClass} />
            <span className={iconOnly ? "sr-only" : "hidden sm:inline"}>Save</span>
          </button>
        </Tooltip>
      )}
    </div>
  )
}
