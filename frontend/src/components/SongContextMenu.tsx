import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRightToLine,
  Check,
  ChevronRight,
  Download,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Plus,
} from 'lucide-react'
import { LiquidGlassSurface } from './LiquidGlassButton'
import { useSongContextMenuStore } from '@/stores/songContextMenuStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useDownloadStore } from '@/stores/downloadStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useToastStore } from '@/stores/toastStore'
import { useThemeStore } from '@/stores/themeStore'
import { favoritesApi } from '@/api/favorites'
import {
  addSongToPlaylist,
  createPlaylist,
  getPlaylists,
  removeSongFromPlaylist,
} from '@/api/playlists'
import type { DownloadFormat } from '@/types'
import { getProxyImageUrl } from '@/utils/image'

const MENU_WIDTH = 244
const MENU_HEIGHT = 290
const SUBMENU_WIDTH = 280

export function SongContextMenu() {
  const { isOpen, x, y, track, closeMenu } = useSongContextMenuStore()

  const insertNext = usePlayerStore((s) => s.insertNext)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const startDownload = useDownloadStore((s) => s.startDownload)
  const { defaultFormat, setDefaultFormat } = useLibraryStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const isLight = useThemeStore((s) => s.theme === 'light')
  const queryClient = useQueryClient()

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.getFavorites,
    staleTime: 30_000,
  })
  const { data: playlists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: getPlaylists,
    staleTime: 30_000,
  })

  const [activeSubmenu, setActiveSubmenu] = useState<'none' | 'download' | 'playlist'>('none')
  const [dlFormat, setDlFormat] = useState<DownloadFormat>(defaultFormat)
  const [isDlStarting, setIsDlStarting] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!isOpen) {
      setActiveSubmenu('none')
      setNewPlaylistName('')
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
      return
    }
    setDlFormat(defaultFormat)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, defaultFormat, closeMenu])

  const clearHoverTimeout = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
  }

  const openSubmenuHover = (type: 'download' | 'playlist') => {
    clearHoverTimeout()
    setActiveSubmenu(type)
  }

  const scheduleCloseSubmenu = () => {
    clearHoverTimeout()
    hoverTimeoutRef.current = setTimeout(() => {
      setActiveSubmenu('none')
    }, 240)
  }

  const isFavorite = Boolean(track && favorites.some((f) => f.video_id === track.video_id))

  const toggleFavoriteMut = useMutation({
    mutationFn: async (targetTrack: NonNullable<typeof track>) => {
      const currentlyFav = favorites.some((f) => f.video_id === targetTrack.video_id)
      if (currentlyFav) {
        await favoritesApi.removeFavorite(targetTrack.video_id)
      } else {
        await favoritesApi.addFavorite({
          video_id: targetTrack.video_id,
          title: targetTrack.title,
          channel: targetTrack.channel,
          thumbnail_url: targetTrack.thumbnail_url,
          duration: targetTrack.duration,
          view_count: null,
          published_date: null,
          url: `https://youtube.com/watch?v=${targetTrack.video_id}`,
        })
      }
    },
    onMutate: async (targetTrack) => {
      await queryClient.cancelQueries({ queryKey: ['favorites'] })
      const previous = queryClient.getQueryData<any[]>(['favorites'])
      const currentlyFav = favorites.some((f) => f.video_id === targetTrack.video_id)
      queryClient.setQueryData<any[]>(['favorites'], (old) => {
        if (!old) return []
        return currentlyFav
          ? old.filter((f) => f.video_id !== targetTrack.video_id)
          : [targetTrack, ...old]
      })
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(['favorites'], ctx.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] })
    },
  })

  const addToPlaylistMut = useMutation({
    mutationFn: ({ pId, song }: { pId: string; song: any }) => addSongToPlaylist(pId, song),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      pushToast('success', 'Added to playlist')
    },
  })

  const removeFromPlaylistMut = useMutation({
    mutationFn: ({ pId, sId }: { pId: string; sId: string }) => removeSongFromPlaylist(pId, sId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      pushToast('info', 'Removed from playlist')
    },
  })

  const createPlaylistMut = useMutation({
    mutationFn: (title: string) => createPlaylist(title),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      if (track) {
        addToPlaylistMut.mutate({ pId: created.id, song: track })
      }
      setNewPlaylistName('')
    },
  })

  // Clamp context menu position to viewport
  const winW = typeof window !== 'undefined' ? window.innerWidth : 1280
  const winH = typeof window !== 'undefined' ? window.innerHeight : 800

  const clampedLeft = Math.min(Math.max(12, x), winW - MENU_WIDTH - 12)
  const clampedTop = Math.min(Math.max(12, y), winH - MENU_HEIGHT - 12)

  // Position hover submenu to the right of the context menu, or left if near right edge
  const openRight = clampedLeft + MENU_WIDTH + SUBMENU_WIDTH + 16 <= winW
  const submenuLeft = openRight
    ? clampedLeft + MENU_WIDTH + 8
    : Math.max(12, clampedLeft - SUBMENU_WIDTH - 8)
  const submenuTop = Math.min(Math.max(12, clampedTop + 88), winH - 310)

  const handlePlayNext = () => {
    if (!track) return
    insertNext(track)
    pushToast('success', 'Playing next')
    closeMenu()
  }

  const handleAddToQueue = () => {
    if (!track) return
    addToQueue(track)
    pushToast('success', 'Added to queue')
    closeMenu()
  }

  const handleLike = () => {
    if (!track) return
    toggleFavoriteMut.mutate(track)
    pushToast(
      isFavorite ? 'info' : 'success',
      isFavorite ? 'Removed from liked songs' : 'Added to liked songs'
    )
    closeMenu()
  }

  const handleDownloadSubmit = async () => {
    if (!track || isDlStarting) return
    setIsDlStarting(true)
    try {
      setDefaultFormat(dlFormat)
      await startDownload({
        video_id: track.video_id,
        title: track.title,
        channel: track.channel,
        thumbnail_url: track.thumbnail_url,
        duration: track.duration ?? 0,
        format: dlFormat,
      })
      pushToast('success', `Started ${dlFormat.toUpperCase()} download.`)
      closeMenu()
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to start download.')
    } finally {
      setIsDlStarting(false)
    }
  }

  const handlePlaylistToggle = (playlistId: string) => {
    if (!track) return
    const pl = playlists.find((p) => p.id === playlistId)
    const existing = pl?.songs.find((s) => s.video_id === track.video_id)
    if (existing) {
      removeFromPlaylistMut.mutate({ pId: playlistId, sId: existing.id })
    } else {
      addToPlaylistMut.mutate({ pId: playlistId, song: track })
    }
  }

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newPlaylistName.trim()
    if (!trimmed) return
    createPlaylistMut.mutate(trimmed)
  }

  const glassStyle = {
    background: isLight
      ? 'linear-gradient(135deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.66) 100%)'
      : 'linear-gradient(135deg, rgba(24,24,28,0.76) 0%, rgba(12,12,15,0.68) 100%)',
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && track && (
        <>
          {/* Click-outside backdrop */}
          <div
            className="fixed inset-0 z-[105] bg-transparent"
            onClick={closeMenu}
            onContextMenu={(e) => {
              e.preventDefault()
              closeMenu()
            }}
          />

          {/* Main Liquid Glass Context Menu */}
          <motion.div
            key="song-context-menu"
            initial={{ opacity: 0, scale: 0.94, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -4 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="fixed z-[110]"
            style={{
              left: clampedLeft,
              top: clampedTop,
              width: MENU_WIDTH,
            }}
          >
            <LiquidGlassSurface radius={18} blur={20} className="p-2" style={glassStyle}>
              {/* Song Mini Header */}
              <div
                className={`flex items-center gap-2.5 px-2 py-2 mb-1.5 border-b ${
                  isLight ? 'border-neutral-200/70' : 'border-white/[0.10]'
                }`}
              >
                <img
                  src={getProxyImageUrl(track.thumbnail_url)}
                  alt={track.title}
                  className="w-9 h-9 rounded-lg object-cover flex-shrink-0 border border-white/15"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-bold truncate ${
                      isLight ? 'text-neutral-900' : 'text-[#ffffff]'
                    }`}
                  >
                    {track.title}
                  </p>
                  <p
                    className={`text-[11px] truncate ${
                      isLight ? 'text-neutral-500' : 'text-white/55'
                    }`}
                  >
                    {track.channel}
                  </p>
                </div>
              </div>

              {/* Menu Actions */}
              <div className="space-y-0.5">
                <button
                  type="button"
                  onMouseEnter={() => {
                    clearHoverTimeout()
                    setActiveSubmenu('none')
                  }}
                  onClick={handlePlayNext}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-xs font-semibold transition-colors ${
                    isLight
                      ? 'text-neutral-800 hover:bg-black/[0.06]'
                      : 'text-white/90 hover:bg-white/[0.12] hover:text-[#ffffff]'
                  }`}
                >
                  <ArrowRightToLine className="w-4 h-4 opacity-75" />
                  Play next
                </button>

                <button
                  type="button"
                  onMouseEnter={() => {
                    clearHoverTimeout()
                    setActiveSubmenu('none')
                  }}
                  onClick={handleAddToQueue}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-xs font-semibold transition-colors ${
                    isLight
                      ? 'text-neutral-800 hover:bg-black/[0.06]'
                      : 'text-white/90 hover:bg-white/[0.12] hover:text-[#ffffff]'
                  }`}
                >
                  <ListPlus className="w-4 h-4 opacity-75" />
                  Add to queue
                </button>

                <button
                  type="button"
                  onMouseEnter={() => {
                    clearHoverTimeout()
                    setActiveSubmenu('none')
                  }}
                  onClick={handleLike}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-xs font-semibold transition-colors ${
                    isLight
                      ? 'text-neutral-800 hover:bg-black/[0.06]'
                      : 'text-white/90 hover:bg-white/[0.12] hover:text-[#ffffff]'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${isFavorite ? 'text-[#FF2D55]' : 'opacity-75'}`}
                    fill={isFavorite ? 'currentColor' : 'none'}
                  />
                  {isFavorite ? 'Unlike' : 'Like'}
                </button>

                {/* Download (hover opens Liquid Glass flyout) */}
                <button
                  type="button"
                  onMouseEnter={() => openSubmenuHover('download')}
                  onMouseLeave={scheduleCloseSubmenu}
                  onClick={() => openSubmenuHover('download')}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[10px] text-xs font-semibold transition-colors ${
                    activeSubmenu === 'download'
                      ? isLight
                        ? 'bg-black/[0.08] text-neutral-950'
                        : 'bg-white/[0.14] text-[#ffffff]'
                      : isLight
                        ? 'text-neutral-800 hover:bg-black/[0.06]'
                        : 'text-white/90 hover:bg-white/[0.12] hover:text-[#ffffff]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Download className="w-4 h-4 opacity-75" />
                    Download
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-55" />
                </button>

                {/* Add to Playlist (hover opens Liquid Glass flyout) */}
                <button
                  type="button"
                  onMouseEnter={() => openSubmenuHover('playlist')}
                  onMouseLeave={scheduleCloseSubmenu}
                  onClick={() => openSubmenuHover('playlist')}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[10px] text-xs font-semibold transition-colors ${
                    activeSubmenu === 'playlist'
                      ? isLight
                        ? 'bg-black/[0.08] text-neutral-950'
                        : 'bg-white/[0.14] text-[#ffffff]'
                      : isLight
                        ? 'text-neutral-800 hover:bg-black/[0.06]'
                        : 'text-white/90 hover:bg-white/[0.12] hover:text-[#ffffff]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <ListMusic className="w-4 h-4 opacity-75" />
                    Add to playlist
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-55" />
                </button>
              </div>
            </LiquidGlassSurface>
          </motion.div>

          {/* Hover Flyout Sub-Modal: Download or Playlist */}
          <AnimatePresence>
            {activeSubmenu !== 'none' && (
              <motion.div
                key={`submenu-${activeSubmenu}`}
                initial={{ opacity: 0, scale: 0.95, x: openRight ? -6 : 6 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95, x: openRight ? -6 : 6 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                onMouseEnter={clearHoverTimeout}
                onMouseLeave={scheduleCloseSubmenu}
                className="fixed z-[115]"
                style={{
                  left: submenuLeft,
                  top: submenuTop,
                  width: SUBMENU_WIDTH,
                }}
              >
                <LiquidGlassSurface radius={18} blur={22} className="p-3.5" style={glassStyle}>
                  {activeSubmenu === 'download' ? (
                    <div className="space-y-3">
                      <p
                        className={`text-xs font-bold ${
                          isLight ? 'text-neutral-900' : 'text-[#ffffff]'
                        }`}
                      >
                        Download Format
                      </p>

                      <div className="grid grid-cols-2 gap-2">
                        {(['mp3', 'm4a'] as DownloadFormat[]).map((fmt) => {
                          const selected = dlFormat === fmt
                          return (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => setDlFormat(fmt)}
                              className={`py-2 px-3 rounded-[10px] text-xs font-bold uppercase border transition-all ${
                                selected
                                  ? 'bg-[#FF2D55] border-[#FF2D55] text-[#ffffff] shadow-sm'
                                  : isLight
                                    ? 'bg-black/[0.04] border-neutral-200 text-neutral-700 hover:bg-black/[0.08]'
                                    : 'bg-white/[0.05] border-white/10 text-white/75 hover:bg-white/[0.10]'
                              }`}
                            >
                              {fmt}
                              <span className="block text-[10px] font-medium opacity-75 normal-case">
                                {fmt === 'mp3' ? '320 kbps' : 'AAC High'}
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
                  ) : (
                    <div className="space-y-2.5">
                      <p
                        className={`text-xs font-bold ${
                          isLight ? 'text-neutral-900' : 'text-[#ffffff]'
                        }`}
                      >
                        Add to Playlist
                      </p>

                      <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
                        {playlists.length === 0 ? (
                          <p
                            className={`text-[11px] py-3 text-center ${
                              isLight ? 'text-neutral-500' : 'text-white/45'
                            }`}
                          >
                            No playlists yet
                          </p>
                        ) : (
                          playlists.map((pl) => {
                            const isInPlaylist = pl.songs.some(
                              (s) => s.video_id === track.video_id
                            )
                            return (
                              <button
                                key={pl.id}
                                type="button"
                                onClick={() => handlePlaylistToggle(pl.id)}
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
                                  <p className="text-xs font-semibold truncate">{pl.title}</p>
                                  <p
                                    className={`text-[10px] ${
                                      isLight ? 'text-neutral-500' : 'text-white/45'
                                    }`}
                                  >
                                    {pl.songs.length} {pl.songs.length === 1 ? 'song' : 'songs'}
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

                      <form onSubmit={handleCreatePlaylist} className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={newPlaylistName}
                          onChange={(e) => setNewPlaylistName(e.target.value)}
                          placeholder="New playlist..."
                          className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-[8px] text-xs outline-none border ${
                            isLight
                              ? 'bg-[#ffffff] border-neutral-200 text-neutral-900 placeholder:text-neutral-400'
                              : 'bg-white/[0.06] border-white/10 text-[#ffffff] placeholder:text-white/35'
                          }`}
                        />
                        <button
                          type="submit"
                          disabled={!newPlaylistName.trim() || createPlaylistMut.isPending}
                          className="p-1.5 rounded-[8px] bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-[#ffffff] disabled:opacity-40"
                          title="Create playlist"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    </div>
                  )}
                </LiquidGlassSurface>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>,
    document.body
  )
}
