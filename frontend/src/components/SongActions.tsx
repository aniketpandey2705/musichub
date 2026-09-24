import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, Heart, ListMusic, ListPlus, Play, Pause, Check, Plus, ArrowRightToLine, X, Loader2, Headphones, Music, MoreHorizontal } from 'lucide-react'
import { Tooltip } from './Tooltip'
import { useDownloadStore } from '@/stores/downloadStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toastStore'
import type { DownloadFormat } from '@/types'
import { formatDuration } from '@/utils/format'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPlaylists, addSongToPlaylist, createPlaylist, removeSongFromPlaylist } from '@/api/playlists'
import { favoritesApi } from '@/api/favorites'
import { getProxyImageUrl } from '@/utils/image'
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
  variant?: 'default' | 'ghost'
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
  variant = "default",
}: SongActionsProps) {

  const { startDownload }   = useDownloadStore()
  const { defaultFormat, setDefaultFormat } = useLibraryStore()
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
    // Only used when it was a dropdown. We don't need to close on click outside 
    // because the portal backdrop handles it now, but keeping it is harmless.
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

  const [activePopover, setActivePopover] = useState<'none' | 'playlist' | 'download'>('none')
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({})
  const hoverTimeoutRef = useRef<NodeJS.Timeout>()

  const handleMouseEnter = (e: React.MouseEvent, type: 'playlist' | 'download') => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const isBottomHalf = rect.top > window.innerHeight / 2
    const isRightHalf = rect.left > window.innerWidth / 2

    let style: React.CSSProperties = {}
    if (isBottomHalf) {
      style.bottom = window.innerHeight - rect.top + 8
      style.maxHeight = Math.min(rect.top - 24, 700)
    } else {
      style.top = rect.bottom + 8
      style.maxHeight = Math.min(window.innerHeight - rect.bottom - 24, 700)
    }

    if (isRightHalf) {
      style.right = window.innerWidth - rect.right
      // Clamp if it goes off left
      if (window.innerWidth - rect.right + 380 > window.innerWidth) {
        style.right = 16
      }
    } else {
      style.left = rect.left
      // Clamp if it goes off right
      if (rect.left + 380 > window.innerWidth) {
        style.left = window.innerWidth - 380 - 16
      }
    }

    setPopoverStyle(style)
    setActivePopover(type)
  }

  const handleMouseLeave = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setActivePopover('none')
    }, 300)
  }

  const clearHoverTimeout = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
  }

  const [dlFormat, setDlFormat] = useState<DownloadFormat>(defaultFormat)
  const [isDlStarting, setIsDlStarting] = useState(false)

  const handleDownloadSubmit = async () => {
    setIsDlStarting(true)
    try {
      await startDownload({
        video_id: track.video_id,
        title: track.title,
        channel: track.channel,
        thumbnail_url: track.thumbnail_url,
        duration: track.duration,
        format: dlFormat,
      })
      pushToast('success', `Started ${dlFormat.toUpperCase()} download.`)
      setActivePopover('none')
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to start download.')
    } finally {
      setIsDlStarting(false)
    }
  }

  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation()

  // Base modern glass button styles
  const btnBase = variant === 'ghost' 
    ? "flex items-center justify-center rounded-full transition-all duration-200 btn-press focus:outline-none"
    : "flex items-center justify-center rounded-full border border-white/5 transition-all duration-200 btn-press focus:outline-none focus:border-white/20"
  
  // Consistent size classes
  const sizeClass = iconOnly 
    ? (buttonClassName || "h-[34px] w-[34px]") 
    : (buttonClassName || "h-[34px] w-[34px]")

  // State base classes
  const activeBase = variant === 'ghost'
    ? "text-accent"
    : "bg-white/[0.05] text-accent border-accent/50"
    
  const inactiveBase = variant === 'ghost'
    ? "text-white/70 hover:text-white hover:bg-white/10"
    : "bg-transparent text-white/50 hover:bg-white/[0.05] hover:text-white/80"

  // Scale icons based on button size
  const svgClass = "h-4 w-4"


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
            <button type="button" onClick={handlePlayNext} aria-label={`Play ${track.title} next`} className={`${btnBase} ${sizeClass} ${inactiveBase}`}>
              <ArrowRightToLine className={svgClass} />
            </button>
          </Tooltip>
          <Tooltip content="Add to queue">
            <button type="button" onClick={handleAddToQueue} aria-label={`Add ${track.title} to queue`} className={`${btnBase} ${sizeClass} ${inactiveBase}`}>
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
            className={`${btnBase} ${sizeClass} ${liked ? activeBase : inactiveBase}`}
          >
            <Heart className={`${svgClass} ${liked ? 'fill-current text-accent' : ''}`} />
          </button>
        </Tooltip>
      )}

      {showPlaylist && (
        <div ref={playlistRef} className="relative inline-flex items-center justify-center">
          <Tooltip content="More options">
            <button
              type="button"
              onMouseEnter={(e) => handleMouseEnter(e, 'playlist')}
              onMouseLeave={handleMouseLeave}
              aria-label={`More options for ${track.title}`}
              className={`${btnBase} ${sizeClass} ${activePopover === 'playlist' ? activeBase : inactiveBase}`}
            >
              <MoreHorizontal className={svgClass} aria-hidden="true" />
            </button>
          </Tooltip>
          {typeof document !== 'undefined' && createPortal(
            <AnimatePresence>
              {activePopover === 'playlist' && (
                <div 
                  className="fixed z-[120] pointer-events-auto shadow-2xl rounded-3xl"
                  style={{ ...popoverStyle, width: '380px' }}
                  onMouseEnter={clearHoverTimeout}
                  onMouseLeave={handleMouseLeave}
                >
                  <motion.div
                    key="modal"
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    transition={{ duration: 0.2 }}
                    className="relative z-10 w-full h-full overflow-hidden rounded-2xl border border-white/10 bg-[#242424] shadow-[0_20px_60px_rgba(0,0,0,0.8)] flex flex-col"
                    role="dialog"
                    onClick={stopPropagation}
                  >
                    {/* Header */}
                    <div className="relative overflow-hidden p-6 pb-6 flex-shrink-0 bg-white/[0.02]">
                      <div className="relative z-10 flex items-start justify-between">
                        <div className="flex items-center gap-4">
                          <div className="h-14 w-14 rounded-xl overflow-hidden shadow-2xl flex-shrink-0 border border-white/10 relative">
                            {track?.thumbnail_url ? (
                              <img src={getProxyImageUrl(track.thumbnail_url)} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full bg-white/5 flex items-center justify-center">
                                <ListMusic className="w-6 h-6 text-white/30" />
                              </div>
                            )}
                            <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-xl" />
                          </div>
                          <div>
                             <h3 className="text-[20px] font-black text-white leading-tight tracking-tight drop-shadow-md">Add to Playlist</h3>
                             <p className="text-[13px] font-semibold text-white/60 mt-0.5 truncate max-w-[200px] drop-shadow-sm">{track.title}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActivePopover('none')}
                          className="rounded-full h-8 w-8 flex items-center justify-center bg-black/20 backdrop-blur-md text-white/60 hover:bg-white/20 hover:text-white transition-all btn-press shadow-sm"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* Playlist items */}
                    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 custom-scrollbar">
                       {playlists.length === 0 && (
                          <div className="px-4 py-12 text-center flex flex-col items-center gap-3">
                             <div className="h-16 w-16 rounded-2xl bg-white/[0.03] flex items-center justify-center border border-white/5 shadow-inner">
                               <ListPlus className="h-7 w-7 text-white/20" />
                             </div>
                             <p className="text-[14px] font-semibold text-white/40">No playlists yet.</p>
                          </div>
                       )}
                       {playlists.map((playlist) => {
                          const isInPlaylist = playlist.songs.some(s => s.video_id === track.video_id)
                          return (
                            <button
                               key={playlist.id}
                               type="button"
                               onClick={() => handlePlaylistClick(playlist.id)}
                               className={`group relative flex w-full items-center gap-4 overflow-hidden rounded-xl p-3 text-left transition-all duration-200 btn-press focus:outline-none border ${
                                 isInPlaylist
                                   ? 'bg-white/[0.05] border-accent/30'
                                   : 'bg-white/[0.02] border-transparent hover:bg-white/[0.06] hover:border-white/10'
                               }`}
                            >
                               <div className={`relative z-10 h-11 w-11 flex-shrink-0 rounded-lg flex items-center justify-center transition-all duration-300 ${
                                 isInPlaylist 
                                   ? 'bg-accent text-accent-ink shadow-[0_2px_8px_rgba(255,45,85,0.4)]' 
                                   : 'bg-black/40 text-white/40 group-hover:bg-black/60 group-hover:text-white/80'
                               }`}>
                                 {isInPlaylist ? <Check className="h-5 w-5" /> : <ListMusic className="h-5 w-5" />}
                               </div>
                               <div className="relative z-10 flex-1 min-w-0">
                                 <p className={`truncate font-semibold text-[15px] ${isInPlaylist ? 'text-white' : 'text-white/80'}`}>{playlist.title}</p>
                                 <p className="text-[12px] font-medium text-white/40 mt-0.5">{playlist.songs.length} songs</p>
                               </div>
                            </button>
                          )
                       })}
                    </div>
                    
                    {/* Create New */}
                    <div className="flex-shrink-0 p-4 pt-2 pb-6 bg-black/20">
                      <form onSubmit={handleCreateSubmit} className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            value={newPlaylistName}
                            onChange={e => setNewPlaylistName(e.target.value)}
                            placeholder="Create new playlist..."
                            className="w-full rounded-xl border border-white/[0.08] bg-black/40 px-5 py-3.5 text-[14px] font-bold text-white outline-none min-w-0 placeholder:text-white/30 focus:border-accent/50 focus:bg-white/[0.04] transition-all shadow-inner focus:shadow-[0_0_15px_rgba(255,45,85,0.1)]"
                          />
                        </div>
                        <button
                          disabled={createMut.isPending || !newPlaylistName.trim()}
                          className="flex h-[50px] w-[50px] items-center justify-center rounded-xl bg-accent text-accent-ink shadow-[0_0_20px_rgba(255,45,85,0.4)] transition-all btn-press disabled:opacity-30 disabled:hover:scale-100 hover:scale-[1.05] flex-shrink-0"
                        >
                          <Plus className="h-6 w-6" />
                        </button>
                      </form>
                    </div>

                  </motion.div>
                </div>
              )}
            </AnimatePresence>,
            document.body
          )}
        </div>
      )}

      {showDownload && (
        <div className="relative inline-flex items-center justify-center ml-1">
          <Tooltip content="Download">
            <button
              type="button"
              onMouseEnter={(e) => handleMouseEnter(e, 'download')}
              onMouseLeave={handleMouseLeave}
              aria-label={`Download ${track.title}`}
              className="flex items-center justify-center gap-1.5 h-[32px] px-3.5 rounded-full bg-transparent border border-white/20 text-white transition-colors hover:bg-white/10 focus:outline-none text-[12px] font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              <span className={iconOnly ? "sr-only" : "hidden sm:inline"}>Download</span>
            </button>
          </Tooltip>
          {typeof document !== 'undefined' && createPortal(
            <AnimatePresence>
              {activePopover === 'download' && (
                <div 
                  className="fixed z-[120] pointer-events-auto shadow-2xl rounded-3xl"
                  style={{ ...popoverStyle, width: '380px' }}
                  onMouseEnter={clearHoverTimeout}
                  onMouseLeave={handleMouseLeave}
                >
                  <motion.div
                    key="dl-modal"
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    transition={{ duration: 0.2 }}
                    className="relative z-10 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#242424] shadow-[0_20px_60px_rgba(0,0,0,0.8)] flex flex-col"
                    role="dialog"
                    onClick={stopPropagation}
                  >
                    {/* Header / Info Section */}
                    <div className="relative overflow-hidden p-6 pb-6 flex-shrink-0 bg-white/[0.02]">
                      <div className="relative z-10 flex items-start justify-between">
                        <div className="flex items-center gap-4">
                          <div className="h-14 w-14 rounded-xl overflow-hidden shadow-2xl flex-shrink-0 border border-white/10 relative">
                            {track?.thumbnail_url ? (
                              <img src={getProxyImageUrl(track.thumbnail_url)} alt="" className="w-full h-full object-cover bg-white/5" />
                            ) : (
                              <div className="w-full h-full bg-white/5 flex items-center justify-center">
                                <ListMusic className="w-6 h-6 text-white/30" />
                              </div>
                            )}
                            <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-xl" />
                          </div>
                          <div>
                            <h3 className="line-clamp-2 text-[18px] font-black text-white leading-tight tracking-tight drop-shadow-md">
                              {track.title}
                            </h3>
                            <p className="mt-0.5 truncate text-[13px] font-semibold text-white/60 drop-shadow-sm">
                              {track.channel} &middot; {formatDuration(track.duration)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActivePopover('none')}
                          className="rounded-full h-8 w-8 flex items-center justify-center bg-black/20 backdrop-blur-md text-white/60 hover:bg-white/20 hover:text-white transition-all btn-press shadow-sm -mr-2"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* Formats Section */}
                    <div className="px-6 py-6 overflow-y-auto">
                      <p className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-white/40">
                        Choose Audio Format
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {(['mp3', 'm4a'] as DownloadFormat[]).map((f) => {
                          const isActive = dlFormat === f;
                          return (
                            <button
                              key={f}
                              type="button"
                              onClick={() => {
                                setDlFormat(f)
                                setDefaultFormat(f)
                              }}
                              className={`group relative flex flex-col items-start overflow-hidden rounded-xl p-4 text-left transition-all duration-200 btn-press focus:outline-none border ${
                                isActive
                                  ? 'bg-white/[0.05] border-accent/30 shadow-[0_2px_10px_rgba(0,0,0,0.2)]'
                                  : 'bg-white/[0.02] border-transparent hover:bg-white/[0.06] hover:border-white/10 text-white/60'
                              }`}
                            >
                              <div className="relative z-10 flex items-center justify-between w-full mb-1">
                                <span className={`text-sm font-extrabold uppercase tracking-wide transition-colors ${isActive ? 'text-accent' : 'text-white/60 group-hover:text-white'}`}>
                                  {f}
                                </span>
                                {f === 'mp3' ? <Headphones className={`h-4 w-4 transition-colors ${isActive ? 'text-accent' : 'text-white/30 group-hover:text-white/50'}`} /> : <Music className={`h-4 w-4 transition-colors ${isActive ? 'text-accent' : 'text-white/30 group-hover:text-white/50'}`} />}
                              </div>
                              <span className={`relative z-10 mt-1 text-[12px] font-medium transition-colors ${isActive ? 'text-white/80' : 'text-white/40 group-hover:text-white/60'}`}>
                                {f === 'mp3' ? '320 kbps HQ' : 'AAC Original'}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Action Section */}
                    <div className="px-6 pb-6 pt-2">
                      <button
                        type="button"
                        onClick={handleDownloadSubmit}
                        disabled={isDlStarting}
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white text-black text-[14px] font-bold transition-colors hover:bg-white/90 focus:outline-none disabled:opacity-50"
                      >
                        {isDlStarting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Starting...
                          </>
                        ) : (
                          <>
                            <Download className="h-4 w-4" />
                            Download {dlFormat.toUpperCase()}
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>,
            document.body
          )}
        </div>
      )}
    </div>
  )
}
