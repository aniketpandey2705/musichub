import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, Heart, ListPlus, Play, Pause, Check, Plus, ArrowRightToLine, Loader2, MoreHorizontal } from 'lucide-react'
import { Tooltip } from './Tooltip'
import { useDownloadStore } from '@/stores/downloadStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toastStore'
import type { DownloadFormat } from '@/types'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPlaylists, addSongToPlaylist, createPlaylist, removeSongFromPlaylist } from '@/api/playlists'
import { favoritesApi } from '@/api/favorites'
import { useThemeStore } from '@/stores/themeStore'
import { playUiSound } from '@/utils/soundEffects'
import { LiquidGlassSurface } from './LiquidGlassButton'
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
  const isLight             = useThemeStore(s => s.theme === 'light')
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
    playUiSound(liked ? 'unlike' : 'like')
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
      if (window.innerWidth - rect.right + 280 > window.innerWidth) {
        style.right = 16
      }
    } else {
      style.left = rect.left
      // Clamp if it goes off right
      if (rect.left + 280 > window.innerWidth) {
        style.left = window.innerWidth - 280 - 16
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
    : (buttonClassName || "h-[34px] w-auto px-3")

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
            {!iconOnly && <span className="hidden sm:inline ml-1.5 text-[12px] font-medium">{isCurrent && isPlaying ? 'Pause' : 'Play'}</span>}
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
                  className="fixed z-[120] pointer-events-auto"
                  style={{ ...popoverStyle, width: '280px' }}
                  onMouseEnter={clearHoverTimeout}
                  onMouseLeave={handleMouseLeave}
                  onClick={stopPropagation}
                >
                  <motion.div
                    key="modal"
                    initial={{ opacity: 0, scale: 0.95, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 6 }}
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    role="dialog"
                  >
                    <LiquidGlassSurface
                      radius={18}
                      blur={22}
                      className="p-3.5"
                      style={{
                        background: isLight
                          ? 'linear-gradient(135deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.66) 100%)'
                          : 'linear-gradient(135deg, rgba(24,24,28,0.76) 0%, rgba(12,12,15,0.68) 100%)',
                      }}
                    >
                      <div className="space-y-2.5">
                        <p className={`text-xs font-bold ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                          Add to Playlist
                        </p>

                        <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
                          {playlists.length === 0 ? (
                            <p className={`text-[11px] py-3 text-center ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                              No playlists yet
                            </p>
                          ) : (
                            playlists.map((playlist) => {
                              const isInPlaylist = playlist.songs.some(s => s.video_id === track.video_id)
                              return (
                                <button
                                  key={playlist.id}
                                  type="button"
                                  onClick={() => handlePlaylistClick(playlist.id)}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[10px] text-left transition-colors ${
                                    isInPlaylist
                                      ? isLight
                                        ? 'bg-[#FF2D55]/12 text-neutral-900'
                                        : 'bg-[#FF2D55]/20 text-[#ffffff]'
                                      : isLight
                                        ? 'hover:bg-black/[0.05] text-neutral-800'
                                        : 'hover:bg-white/[0.08] text-white/85'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold truncate">{playlist.title}</p>
                                    <p className={`text-[10px] ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                                      {playlist.songs.length} {playlist.songs.length === 1 ? 'song' : 'songs'}
                                    </p>
                                  </div>
                                  <span
                                    className={`flex h-4 w-4 items-center justify-center rounded-full border flex-shrink-0 ${
                                      isInPlaylist
                                        ? 'bg-[#FF2D55] border-[#FF2D55] text-[#ffffff]'
                                        : isLight
                                          ? 'border-neutral-300'
                                          : 'border-white/25'
                                    }`}
                                  >
                                    {isInPlaylist && <Check className="w-2.5 h-2.5" />}
                                  </span>
                                </button>
                              )
                            })
                          )}
                        </div>

                        <form onSubmit={handleCreateSubmit} className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            value={newPlaylistName}
                            onChange={e => setNewPlaylistName(e.target.value)}
                            placeholder="New playlist..."
                            className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-[8px] text-xs outline-none border ${
                              isLight
                                ? 'bg-[#ffffff] border-neutral-200 text-neutral-900 placeholder:text-neutral-400'
                                : 'bg-white/[0.06] border-white/10 text-[#ffffff] placeholder:text-white/35'
                            }`}
                          />
                          <button
                            type="submit"
                            disabled={createMut.isPending || !newPlaylistName.trim()}
                            className="p-1.5 rounded-[8px] bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-[#ffffff] disabled:opacity-40"
                            title="Create playlist"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      </div>
                    </LiquidGlassSurface>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>,
            document.body
          )}
        </div>
      )}

      {showDownload && (
        <div className="relative inline-flex items-center justify-center">
          <Tooltip content="Download">
            <button
              type="button"
              onMouseEnter={(e) => handleMouseEnter(e, 'download')}
              onMouseLeave={handleMouseLeave}
              aria-label={`Download ${track.title}`}
              className={`${btnBase} ${iconOnly ? (buttonClassName || "h-[34px] w-[34px]") : (buttonClassName || "h-[34px] px-3")} ${activePopover === 'download' ? activeBase : inactiveBase}`}
            >
              <Download className={svgClass} />
              {!iconOnly && <span className="hidden sm:inline ml-1.5 text-[12px] font-medium">Download</span>}
            </button>
          </Tooltip>
          {typeof document !== 'undefined' && createPortal(
            <AnimatePresence>
              {activePopover === 'download' && (
                <div 
                  className="fixed z-[120] pointer-events-auto"
                  style={{ ...popoverStyle, width: '280px' }}
                  onMouseEnter={clearHoverTimeout}
                  onMouseLeave={handleMouseLeave}
                  onClick={stopPropagation}
                >
                  <motion.div
                    key="dl-modal"
                    initial={{ opacity: 0, scale: 0.95, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 6 }}
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    role="dialog"
                  >
                    <LiquidGlassSurface
                      radius={18}
                      blur={22}
                      className="p-3.5"
                      style={{
                        background: isLight
                          ? 'linear-gradient(135deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.66) 100%)'
                          : 'linear-gradient(135deg, rgba(24,24,28,0.76) 0%, rgba(12,12,15,0.68) 100%)',
                      }}
                    >
                      <div className="space-y-3">
                        <p className={`text-xs font-bold ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                          Download Format
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                          {(['mp3', 'm4a'] as DownloadFormat[]).map((f) => {
                            const selected = dlFormat === f
                            return (
                              <button
                                key={f}
                                type="button"
                                onClick={() => {
                                  setDlFormat(f)
                                  setDefaultFormat(f)
                                }}
                                className={`py-2 px-3 rounded-[10px] text-xs font-bold uppercase border transition-all ${
                                  selected
                                    ? 'bg-[#FF2D55] border-[#FF2D55] text-[#ffffff] shadow-sm'
                                    : isLight
                                      ? 'bg-black/[0.04] border-neutral-200 text-neutral-700 hover:bg-black/[0.08]'
                                      : 'bg-white/[0.05] border-white/10 text-white/75 hover:bg-white/[0.10]'
                                }`}
                              >
                                {f}
                                <span className="block text-[10px] font-medium opacity-75 normal-case">
                                  {f === 'mp3' ? '320 kbps' : 'AAC High'}
                                </span>
                              </button>
                            )
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={handleDownloadSubmit}
                          disabled={isDlStarting}
                          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-[10px] bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-xs font-bold text-[#ffffff] transition-colors disabled:opacity-50"
                        >
                          {isDlStarting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          {isDlStarting ? 'Starting...' : `Download ${dlFormat.toUpperCase()}`}
                        </button>
                      </div>
                    </LiquidGlassSurface>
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
