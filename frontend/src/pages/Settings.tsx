import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  Check, Copy, ShieldCheck, RefreshCw, Palette, Sliders, HardDrive, AlertTriangle, 
  LogOut, Mail, Play, Pause, Search, X
} from 'lucide-react'
import { clearDownloadHistory, getTopListening, getTopArtists } from '@/api/history'
import { authApi, type ProfileSong } from '@/api/auth'
import { favoritesApi } from '@/api/favorites'
import { getPlaylists } from '@/api/playlists'
import { searchYouTube } from '@/api/search'
import { getAudioCacheStats, clearAudioCache, deleteCachedAudio } from '@/utils/audioCache'
import { getProxyImageUrl } from '@/utils/image'
import { useSongColor } from '@/utils/useSongColor'
import type { DownloadFormat } from '@/types'
import { useLibraryStore } from '@/stores/libraryStore'
import { useAuthStore } from '@/stores/authStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toastStore'
import { getQuotaStatus } from '@/api/system'
import { useThemeStore } from '@/stores/themeStore'
import { ShareProfileCardModal } from '@/components/ShareProfileCardModal'
import { getSoundEffectsEnabled, setSoundEffectsEnabled, playUiSound } from '@/utils/soundEffects'

const APP_VERSION = '0.1.3'

export function Settings() {
  const qc = useQueryClient()
  const { defaultFormat, density, setDefaultFormat, setDensity } = useLibraryStore()
  const { user, logout, updateProfile } = useAuthStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const { theme, setTheme } = useThemeStore()
  const isLight = theme === 'light'
  const [uiSoundsEnabled, setUiSoundsEnabled] = useState(() => getSoundEffectsEnabled())

  // Profile editable fields
  const [name, setName] = useState(user?.name || '')
  const [username, setUsername] = useState(user?.username || '')
  const [bio, setBio] = useState(user?.bio || '')
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '')
  const [profileSong, setProfileSong] = useState<ProfileSong | null>(user?.profile_song ?? null)
  const [isSongPickerOpen, setIsSongPickerOpen] = useState(false)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [songQuery, setSongQuery] = useState('')
  const [songSearchResults, setSongSearchResults] = useState<ProfileSong[]>([])
  const [isSearchingSongs, setIsSearchingSongs] = useState(false)
  const [isCopied, setIsCopied] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const activeTrack = usePlayerStore((s) => s.activeTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause)

  // Song Profile queries (favorites, top tracks, top artists, playlists)
  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.getFavorites,
    staleTime: 60_000,
  })
  const { data: topTracks = [] } = useQuery({
    queryKey: ['top-listening', 100],
    queryFn: () => getTopListening(100),
    staleTime: 60_000,
  })
  const { data: topArtists = [] } = useQuery({
    queryKey: ['top-artists', 4],
    queryFn: () => getTopArtists(4),
    staleTime: 60_000,
  })
  const { data: playlists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: getPlaylists,
    staleTime: 60_000,
  })

  // Sync state with user store
  useEffect(() => {
    if (user) {
      if (user.name !== undefined) setName(user.name ?? '')
      if (user.username !== undefined) setUsername(user.username ?? '')
      if (user.bio !== undefined) setBio(user.bio ?? '')
      if (user.avatar_url !== undefined) setAvatarUrl(user.avatar_url || '')
      if (user.profile_song !== undefined) setProfileSong(user.profile_song ?? null)
    }
  }, [user])

  // Search songs for Profile Song picker
  useEffect(() => {
    if (!isSongPickerOpen) return
    const q = songQuery.trim()
    if (!q) {
      setSongSearchResults([])
      return
    }
    const t = setTimeout(async () => {
      setIsSearchingSongs(true)
      try {
        const res = await searchYouTube(q, 8)
        setSongSearchResults(
          (res?.results || []).map((r) => ({
            video_id: r.video_id,
            title: r.title,
            channel: r.channel,
            thumbnail_url: r.thumbnail_url,
            duration: r.duration,
          }))
        )
      } catch {
        setSongSearchResults([])
      } finally {
        setIsSearchingSongs(false)
      }
    }, 320)
    return () => clearTimeout(t)
  }, [songQuery, isSongPickerOpen])

  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setIsSavingProfile(true)
    try {
      const cleanUsername = username.trim().replace(/^@/, '')
      await updateProfile({
        name: name.trim(),
        username: cleanUsername,
        bio: bio.trim(),
        avatar_url: avatarUrl,
        profile_song: profileSong,
      })
      pushToast('success', 'Profile updated successfully!')
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || 'Failed to update profile.'
      pushToast('error', msg)
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleCancelProfile = () => {
    setName(user?.name || '')
    setUsername(user?.username || '')
    setBio(user?.bio || '')
    setAvatarUrl(user?.avatar_url || '')
    setProfileSong(user?.profile_song ?? null)
    setIsSongPickerOpen(false)
    pushToast('info', 'Changes reverted.')
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 4 * 1024 * 1024) {
      pushToast('error', 'Image size must be under 4MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      setAvatarUrl(dataUrl)
      updateProfile({ avatar_url: dataUrl })
      pushToast('success', 'Profile picture updated!')
    }
    reader.onerror = () => {
      pushToast('error', 'Failed to read image file.')
    }
    reader.readAsDataURL(file)
  }

  const handleSelectProfileSong = (song: ProfileSong) => {
    setProfileSong(song)
    updateProfile({ profile_song: song })
    setIsSongPickerOpen(false)
    setSongQuery('')
    pushToast('success', `Profile song set to "${song.title}"`)
  }

  const handleClearProfileSong = () => {
    setProfileSong(null)
    updateProfile({ profile_song: null })
    pushToast('info', 'Profile song cleared.')
  }

  const handleRemovePhoto = () => {
    setAvatarUrl('')
    updateProfile({ avatar_url: '' })
    pushToast('info', 'Profile picture removed.')
  }

  const handleCopyId = () => {
    const idToCopy = String(user?.id || 'local_user')
    navigator.clipboard.writeText(idToCopy)
    setIsCopied(true)
    pushToast('success', 'User ID copied to clipboard!')
    setTimeout(() => setIsCopied(false), 2000)
  }

  const clearMutation = useMutation({
    mutationFn: clearDownloadHistory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['download-history'] })
      pushToast('success', 'Download history cleared.')
    },
    onError: () => pushToast('error', 'Failed to clear history.'),
  })

  const streamStatus = usePlayerStore((s) => s.streamStatus)
  const retryStream = usePlayerStore((s) => s.retryStream)
  const hasElectronYtdlp = typeof window !== 'undefined' && Boolean((window as unknown as { electronAPI?: { getStreamUrl?: unknown } }).electronAPI?.getStreamUrl)

  const [ytConnected, setYtConnected] = useState(false)
  const [ytAuthBusy, setYtAuthBusy] = useState(false)

  useEffect(() => {
    window.electronAPI?.getYoutubeAuthStatus?.().then((res) => {
      setYtConnected(Boolean(res?.connected))
    }).catch(() => {})
  }, [])

  const handleConnectYoutube = async () => {
    if (!window.electronAPI?.connectYoutubeAccount || ytAuthBusy) return
    setYtAuthBusy(true)
    try {
      const res = await window.electronAPI.connectYoutubeAccount()
      setYtConnected(Boolean(res?.connected))
      if (res?.connected) {
        pushToast('success', 'YouTube account connected for age-restricted tracks.')
      }
    } catch {
      pushToast('error', 'Failed to connect YouTube account.')
    } finally {
      setYtAuthBusy(false)
    }
  }

  const handleDisconnectYoutube = async () => {
    if (!window.electronAPI?.disconnectYoutubeAccount || ytAuthBusy) return
    setYtAuthBusy(true)
    try {
      await window.electronAPI.disconnectYoutubeAccount()
      setYtConnected(false)
      pushToast('info', 'YouTube cookies cleared.')
    } finally {
      setYtAuthBusy(false)
    }
  }

  const { data: quota, isLoading: isCheckingQuota } = useQuery({
    queryKey: ['systemQuota'],
    queryFn: getQuotaStatus,
    refetchInterval: 30000,
  })

  const isConnected = hasElectronYtdlp && streamStatus !== 'error'
  const [cacheStats, setCacheStats] = useState({ count: 0, audioCount: 0, imageCount: 0, sizeBytes: 0 })
  const [cachedSongs, setCachedSongs] = useState<Array<{ fileName: string; videoId: string; sizeBytes: number; updatedAt: number }>>([])
  const [showCachedSongs, setShowCachedSongs] = useState(false)
  const [removingCacheId, setRemovingCacheId] = useState<string | null>(null)
  const [isClearingCache, setIsClearingCache] = useState(false)

  const refreshCacheStats = () => {
    getAudioCacheStats().then(setCacheStats).catch(console.error)
    if (window.electronAPI?.listCachedSongs) {
      window.electronAPI.listCachedSongs().then(setCachedSongs).catch(console.error)
    }
  }

  const handleRemoveCachedSong = async (videoId: string) => {
    setRemovingCacheId(videoId)
    try {
      await deleteCachedAudio(videoId)
      if (window.electronAPI?.removeCachedSong) {
        await window.electronAPI.removeCachedSong(videoId)
      }
      setCachedSongs((prev) => prev.filter((item) => item.videoId !== videoId))
      pushToast('success', 'Removed song from cache.')
      refreshCacheStats()
    } catch {
      pushToast('error', 'Failed to remove song from cache.')
    } finally {
      setRemovingCacheId(null)
    }
  }

  useEffect(() => {
    refreshCacheStats()
  }, [])

  const handleClearCache = async () => {
    setIsClearingCache(true)
    try {
      await clearAudioCache()
      pushToast('success', 'Device stream cache cleared.')
      refreshCacheStats()
    } catch (e) {
      pushToast('error', 'Failed to clear audio cache.')
    } finally {
      setIsClearingCache(false)
    }
  }

  const userInitial = (name || user?.name || username || user?.username || user?.email || 'U').charAt(0).toUpperCase()
  const displayPreviewName = name?.trim() || user?.name?.trim() || user?.email?.split('@')[0] || 'User'
  const displayPreviewUsername = username?.replace(/^@/, '').trim() || user?.username?.replace(/^@/, '').trim() || user?.email?.split('@')[0] || 'user'

  const fallbackTopSong: ProfileSong | null = topTracks[0]
    ? {
        video_id: topTracks[0].video_id,
        title: topTracks[0].title,
        channel: topTracks[0].channel,
        thumbnail_url: topTracks[0].thumbnail_url,
        duration: topTracks[0].duration,
      }
    : null
  const activeProfileSong = profileSong || fallbackTopSong
  const songTheme = useSongColor(activeProfileSong?.thumbnail_url, activeProfileSong?.video_id)
  const isProfileSongPlaying = Boolean(activeProfileSong && activeTrack?.video_id === activeProfileSong.video_id && isPlaying)

  const totalPlays = topTracks.reduce((sum, item) => {
    const plays = (item as { play_count?: number }).play_count ?? 1
    return sum + plays
  }, 0)
  const totalListenSeconds = topTracks.reduce((sum, item) => {
    const plays = (item as { play_count?: number }).play_count ?? 1
    return sum + (item.duration || 0) * plays
  }, 0)
  const totalMinutes = Math.floor(totalListenSeconds / 60)
  const listenTimeLabel = `${totalMinutes.toLocaleString()} min`

  const handleToggleProfileSongPlay = () => {
    if (!activeProfileSong) return
    if (activeTrack?.video_id === activeProfileSong.video_id) {
      togglePlayPause()
    } else {
      playTrack({
        video_id: activeProfileSong.video_id,
        title: activeProfileSong.title,
        channel: activeProfileSong.channel,
        thumbnail_url: activeProfileSong.thumbnail_url,
        duration: activeProfileSong.duration ?? 0,
      })
    }
  }

  const quickSongChoices: ProfileSong[] = (() => {
    const seen = new Set<string>()
    const combined: ProfileSong[] = []
    for (const item of [...favorites, ...topTracks]) {
      const vid = item.video_id
      if (!vid || seen.has(vid)) continue
      seen.add(vid)
      combined.push({
        video_id: vid,
        title: item.title,
        channel: item.channel,
        thumbnail_url: item.thumbnail_url,
        duration: item.duration,
      })
      if (combined.length >= 12) break
    }
    return combined
  })()

  return (
    <div className={`h-full overflow-y-auto pb-[120px] transition-colors ${isLight ? 'bg-[#F2F2F7]' : 'bg-bg-base'}`}>
      <div className="mx-auto max-w-4xl px-6 md:px-8 pt-10 pb-6 space-y-8">
        
        {/* ── Premium Editorial Profile Card ───────── */}
        <section
          className={`relative overflow-hidden rounded-[20px] transition-colors ${
            isLight
              ? 'bg-[#ffffff] border border-neutral-200/90 shadow-[0_8px_30px_rgba(0,0,0,0.04)]'
              : 'bg-[#000000] border border-white/[0.08] shadow-2xl'
          }`}
        >

          <div className="relative z-10 p-6 md:p-8 space-y-7">
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />

            {/* 1. Identity Hero + Song Profile Summary */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-center gap-5 min-w-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`group relative w-20 h-20 md:w-24 md:h-24 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 border transition-transform duration-200 hover:scale-[1.02] ${
                    isLight
                      ? 'bg-neutral-100 border-neutral-200 shadow-sm'
                      : 'bg-[#1a1a1e] border-white/15 shadow-lg'
                  }`}
                  title="Change profile photo"
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className={`text-2xl md:text-3xl font-bold uppercase select-none ${isLight ? 'text-neutral-700' : 'text-[#ffffff]'}`}>
                      {userInitial}
                    </span>
                  )}
                  <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[11px] font-semibold tracking-wide uppercase text-[#ffffff]">
                    Edit
                  </span>
                </button>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className={`text-xl md:text-2xl font-bold tracking-tight truncate ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                      {displayPreviewName}
                    </h2>
                    <span className={`text-xs font-medium ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                      @{displayPreviewUsername}
                    </span>
                  </div>
                  {bio?.trim() && (
                    <p className={`text-xs md:text-[13px] line-clamp-1 ${isLight ? 'text-neutral-600' : 'text-white/60'}`}>
                      {bio.trim()}
                    </p>
                  )}
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`text-xs font-semibold transition-colors ${
                        isLight ? 'text-neutral-700 hover:text-neutral-950' : 'text-white/75 hover:text-[#ffffff]'
                      }`}
                    >
                      Change photo
                    </button>
                    {avatarUrl && (
                      <>
                        <span className={isLight ? 'text-neutral-300' : 'text-white/20'}>·</span>
                        <button
                          type="button"
                          onClick={handleRemovePhoto}
                          className="text-xs font-semibold text-[#FF2D55] hover:opacity-80 transition-opacity"
                        >
                          Remove
                        </button>
                      </>
                    )}
                    <span className={isLight ? 'text-neutral-300' : 'text-white/20'}>·</span>
                    <button
                      type="button"
                      onClick={() => setIsShareModalOpen(true)}
                      className={`text-xs font-semibold transition-colors ${
                        isLight ? 'text-neutral-700 hover:text-neutral-950' : 'text-white/80 hover:text-[#ffffff]'
                      }`}
                    >
                      Share
                    </button>
                  </div>
                </div>
              </div>

              {/* Song Profile Metrics (Pure Typography) */}
              <div className={`flex items-center gap-5 md:gap-7 flex-shrink-0 pt-2 md:pt-0 border-t md:border-t-0 flex-wrap ${
                isLight ? 'border-neutral-200/70' : 'border-white/[0.06]'
              }`}>
                <div>
                  <p className={`text-lg font-bold tabular-nums leading-none ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                    {listenTimeLabel}
                  </p>
                  <p className={`text-[11px] font-medium mt-1 ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                    Listen time
                  </p>
                </div>
                <div>
                  <p className={`text-lg font-bold tabular-nums leading-none ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                    {favorites.length}
                  </p>
                  <p className={`text-[11px] font-medium mt-1 ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                    Liked songs
                  </p>
                </div>
                <div>
                  <p className={`text-lg font-bold tabular-nums leading-none ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                    {playlists.length}
                  </p>
                  <p className={`text-[11px] font-medium mt-1 ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                    Playlists
                  </p>
                </div>
                <div>
                  <p className={`text-lg font-bold tabular-nums leading-none ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                    {totalPlays.toLocaleString()}
                  </p>
                  <p className={`text-[11px] font-medium mt-1 ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                    Songs played
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Chosen Profile Song (flush, no highlighted box or anthem label) */}
            <div className="py-1">
              <div className="flex items-center justify-between gap-4">
                {activeProfileSong ? (
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={handleToggleProfileSongPlay}
                      className="group relative w-12 h-12 rounded-[10px] overflow-hidden flex-shrink-0 border border-white/10 shadow-sm"
                      title={isProfileSongPlaying ? 'Pause' : 'Play profile song'}
                    >
                      <img
                        src={getProxyImageUrl(activeProfileSong.thumbnail_url)}
                        alt={activeProfileSong.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[#ffffff]">
                        {isProfileSongPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold truncate ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                        {activeProfileSong.title}
                      </p>
                      <p className={`text-xs truncate mt-0.5 ${isLight ? 'text-neutral-500' : 'text-white/50'}`}>
                        {activeProfileSong.channel}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs font-medium ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                      No song selected
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-2 flex-shrink-0">
                  {profileSong && (
                    <button
                      type="button"
                      onClick={handleClearProfileSong}
                      className={`px-2.5 py-1.5 rounded-[8px] text-xs font-medium transition-colors ${
                        isLight ? 'text-neutral-500 hover:text-neutral-800 hover:bg-neutral-200/60' : 'text-white/45 hover:text-[#ffffff] hover:bg-white/[0.06]'
                      }`}
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsSongPickerOpen((v) => !v)}
                    className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-all btn-press border ${
                      isLight
                        ? 'bg-[#ffffff] hover:bg-neutral-50 border-neutral-200 text-neutral-800 shadow-sm'
                        : 'bg-white/[0.06] hover:bg-white/[0.10] border-white/10 text-[#ffffff]'
                    }`}
                  >
                    {isSongPickerOpen ? 'Close' : activeProfileSong ? 'Change song' : 'Choose song'}
                  </button>
                </div>
              </div>

              {/* Inline Song Picker */}
              {isSongPickerOpen && (
                <div className={`mt-4 pt-3.5 border-t space-y-2.5 ${
                  isLight ? 'border-neutral-200/70' : 'border-white/[0.07]'
                }`}>
                  <div className="relative flex items-center">
                    <Search className={`absolute left-3 w-3.5 h-3.5 ${isLight ? 'text-neutral-400' : 'text-white/40'}`} />
                    <input
                      type="text"
                      value={songQuery}
                      onChange={(e) => setSongQuery(e.target.value)}
                      placeholder="Search any song for your profile..."
                      className={`w-full pl-8 pr-8 py-2 rounded-[8px] text-xs outline-none border ${
                        isLight
                          ? 'bg-[#ffffff] border-neutral-200 text-neutral-900 placeholder:text-neutral-400'
                          : 'bg-black/35 border-white/10 text-[#ffffff] placeholder:text-white/35'
                      }`}
                    />
                    {songQuery && (
                      <button
                        type="button"
                        onClick={() => setSongQuery('')}
                        className={`absolute right-2.5 ${isLight ? 'text-neutral-400 hover:text-neutral-700' : 'text-white/40 hover:text-[#ffffff]'}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                    {isSearchingSongs ? (
                      <p className={`text-xs py-3 text-center ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                        Searching...
                      </p>
                    ) : (
                      (songQuery.trim() ? songSearchResults : quickSongChoices).map((song) => {
                        const isChosen = activeProfileSong?.video_id === song.video_id
                        return (
                          <button
                            key={song.video_id}
                            type="button"
                            onClick={() => handleSelectProfileSong(song)}
                            className={`w-full flex items-center gap-3 p-2 rounded-[8px] text-left transition-colors ${
                              isChosen
                                ? isLight
                                  ? 'bg-neutral-200/70'
                                  : 'bg-white/10'
                                : isLight
                                  ? 'hover:bg-neutral-200/50'
                                  : 'hover:bg-white/[0.06]'
                            }`}
                          >
                            <img
                              src={getProxyImageUrl(song.thumbnail_url)}
                              alt={song.title}
                              className="w-9 h-9 rounded-[6px] object-cover flex-shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className={`text-xs font-semibold truncate ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>
                                {song.title}
                              </p>
                              <p className={`text-[11px] truncate ${isLight ? 'text-neutral-500' : 'text-white/50'}`}>
                                {song.channel}
                              </p>
                            </div>
                            {isChosen && <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: songTheme.primary }} />}
                          </button>
                        )
                      })
                    )}
                    {!isSearchingSongs && songQuery.trim() && songSearchResults.length === 0 && (
                      <p className={`text-xs py-3 text-center ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                        No songs found.
                      </p>
                    )}
                    {!songQuery.trim() && quickSongChoices.length === 0 && (
                      <p className={`text-xs py-3 text-center ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                        Type above to search for a song.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Top Artists Strip (Song Profile) */}
            {topArtists.length > 0 && (
              <div className="space-y-2.5">
                <p className={`text-[11px] font-bold uppercase tracking-wider ${
                  isLight ? 'text-neutral-500' : 'text-white/45'
                }`}>
                  Top Artists
                </p>
                <div className="flex items-center gap-5 overflow-x-auto pb-1 no-scrollbar">
                  {topArtists.slice(0, 4).map((artist) => (
                    <div key={artist.artist} className="flex items-center gap-2.5 flex-shrink-0">
                      {artist.thumbnail_url ? (
                        <img
                          src={getProxyImageUrl(artist.thumbnail_url)}
                          alt={artist.artist}
                          className="w-8 h-8 rounded-full object-cover border border-white/10"
                        />
                      ) : (
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                          isLight ? 'bg-neutral-200 text-neutral-700' : 'bg-white/10 text-[#ffffff]'
                        }`}>
                          {artist.artist.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className={`text-xs font-semibold truncate max-w-[120px] ${
                        isLight ? 'text-neutral-800' : 'text-white/85'
                      }`}>
                        {artist.artist}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Editable Profile Fields */}
            <div className={`pt-6 border-t space-y-4 ${
              isLight ? 'border-neutral-200/80' : 'border-white/[0.07]'
            }`}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className={`text-xs font-semibold ${isLight ? 'text-neutral-700' : 'text-white/70'}`}>
                    Display name
                  </label>
                  <input
                    type="text"
                    value={name || ''}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className={`w-full px-3.5 py-2.5 rounded-[10px] text-sm transition-colors outline-none border ${
                      isLight
                        ? 'bg-[#ffffff] border-neutral-200 focus:border-neutral-400 text-neutral-900 placeholder:text-neutral-400'
                        : 'bg-[#161618] border-white/10 focus:border-white/25 text-[#ffffff] placeholder:text-white/30'
                    }`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={`text-xs font-semibold ${isLight ? 'text-neutral-700' : 'text-white/70'}`}>
                    Username
                  </label>
                  <div className="relative flex items-center">
                    <span className={`absolute left-3.5 text-sm font-medium select-none ${isLight ? 'text-neutral-400' : 'text-white/35'}`}>
                      @
                    </span>
                    <input
                      type="text"
                      value={(username || '').replace(/^@/, '')}
                      onChange={(e) => setUsername(e.target.value.replace(/^@/, ''))}
                      placeholder="username"
                      className={`w-full pl-8 pr-3.5 py-2.5 rounded-[10px] text-sm transition-colors outline-none border ${
                        isLight
                          ? 'bg-[#ffffff] border-neutral-200 focus:border-neutral-400 text-neutral-900 placeholder:text-neutral-400'
                          : 'bg-[#161618] border-white/10 focus:border-white/25 text-[#ffffff] placeholder:text-white/30'
                      }`}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className={`text-xs font-semibold ${isLight ? 'text-neutral-700' : 'text-white/70'}`}>
                    Bio
                  </label>
                  <span className={`text-[11px] tabular-nums ${isLight ? 'text-neutral-400' : 'text-white/35'}`}>
                    {(bio || '').length}/160
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={160}
                  value={bio || ''}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Write a short bio..."
                  className={`w-full px-3.5 py-2.5 rounded-[10px] text-sm transition-colors outline-none border ${
                    isLight
                      ? 'bg-[#ffffff] border-neutral-200 focus:border-neutral-400 text-neutral-900 placeholder:text-neutral-400'
                      : 'bg-[#161618] border-white/10 focus:border-white/25 text-[#ffffff] placeholder:text-white/30'
                  }`}
                />
              </div>

              <div className="pt-2 flex justify-end items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCancelProfile}
                  className={`px-4 py-2 rounded-[10px] text-xs font-semibold transition-all btn-press border ${
                    isLight
                      ? 'bg-[#ffffff] hover:bg-neutral-50 border-neutral-200 text-neutral-700'
                      : 'bg-transparent hover:bg-white/[0.06] border-white/10 text-white/75 hover:text-[#ffffff]'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveProfile()}
                  disabled={isSavingProfile}
                  className="px-5 py-2 rounded-[10px] bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-xs font-bold text-[#ffffff] transition-all btn-press disabled:opacity-50"
                >
                  {isSavingProfile ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </div>
          </div>
        </section>

        <ShareProfileCardModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          name={displayPreviewName}
          username={displayPreviewUsername}
          bio={bio || ''}
          avatarUrl={avatarUrl}
          userInitial={userInitial}
          profileSong={activeProfileSong}
          songTheme={songTheme}
          stats={{
            listenTimeLabel,
            likedCount: favorites.length,
            playlistsCount: playlists.length,
            songsPlayedCount: totalPlays,
          }}
          topArtists={topArtists}
        />

        {/* ── Account Details ─────────────────────────────────────── */}
        <Section title="Account & Identity" icon={<ShieldCheck className="w-4 h-4 text-accent" />}>
          <SettingRow 
            title="Linked Email" 
            description={user?.email || 'Guest User'}
          >
            <span className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-[8px] border ${
              isLight 
                ? 'text-neutral-700 bg-neutral-100/80 border-neutral-200/60' 
                : 'text-white/60 bg-white/5 border-white/5'
            }`}>
              <Mail className="w-3.5 h-3.5 text-accent" />
              Verified
            </span>
          </SettingRow>

          <SettingRow 
            title="Public Handle" 
            description={username ? `@${username.replace(/^@/, '')}` : `@${user?.email?.split('@')[0] || 'musician'}`}
          >
            <span className={`text-xs font-bold px-2.5 py-1 rounded-[8px] ${
              isLight ? 'text-neutral-700 bg-neutral-100' : 'text-white/70 bg-white/5'
            }`}>
              Handle
            </span>
          </SettingRow>

          <SettingRow 
            title="Account ID" 
            description={String(user?.id || 'local_user')}
          >
            <button
              onClick={handleCopyId}
              className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-[8px] border transition-colors btn-press ${
                isLight 
                  ? 'text-neutral-700 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200/70 border-neutral-200/60' 
                  : 'text-white/60 hover:text-white bg-white/5 hover:bg-white/10 border-white/5'
              }`}
              title="Copy ID"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
              {isCopied ? 'Copied' : 'Copy ID'}
            </button>
          </SettingRow>

          <SettingRow 
            title="Session" 
            description="Active session on this device"
          >
            <button
              onClick={() => {
                logout()
                pushToast('info', 'Logged out successfully')
              }}
              className={`flex items-center gap-2 h-8 px-4 rounded-[8px] text-xs font-bold transition-all btn-press ${
                isLight 
                  ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800' 
                  : 'bg-white/10 hover:bg-white/20 text-[#ffffff]'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
          </SettingRow>
        </Section>

        {/* ── Appearance ─────────────────────────────────────────── */}
        <Section title="Appearance" icon={<Palette className="w-4 h-4 text-accent" />}>
          <SettingRow title="Color Theme" description="Choose interface lighting">
            <div className={`flex rounded-[8px] p-0.5 ${isLight ? 'bg-neutral-100 border border-neutral-200/60' : 'bg-white/10'}`}>
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTheme(t)}
                  className={`rounded-[6px] px-4 py-1.5 text-[11px] font-bold capitalize transition-all ${
                    theme === t
                      ? 'bg-accent text-[#ffffff] shadow-sm'
                      : isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </SettingRow>
        </Section>

        {/* ── Playback & Display ─────────────────────────────────── */}
        <Section title="Playback & Display" icon={<Sliders className="w-4 h-4 text-accent" />}>
          <SettingRow title="Download Audio Format" description="Default file container for offline playback">
            <select
              value={defaultFormat}
              onChange={(e) => setDefaultFormat(e.target.value as DownloadFormat)}
              className={`h-8 appearance-none rounded-[8px] pl-4 pr-8 text-xs font-bold outline-none cursor-pointer transition-colors border ${
                isLight 
                  ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-900 border-neutral-200/60' 
                  : 'bg-white/10 hover:bg-white/20 text-[#ffffff] border-white/5'
              }`}
            >
              <option value="mp3" className={isLight ? "bg-[#ffffff] text-neutral-900" : "bg-bg-sheet text-[#ffffff]"}>MP3 (Universal 320kbps)</option>
              <option value="m4a" className={isLight ? "bg-[#ffffff] text-neutral-900" : "bg-bg-sheet text-[#ffffff]"}>M4A (AAC High Fidelity)</option>
            </select>
          </SettingRow>

          <SettingRow title="Track List Density" description="Adjust spacing in playlists and library">
            <div className={`flex rounded-[8px] p-0.5 ${isLight ? 'bg-neutral-100 border border-neutral-200/60' : 'bg-white/10'}`}>
              {(['compact', 'comfortable'] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => setDensity(option)}
                  className={`rounded-[6px] px-4 py-1.5 text-[11px] font-bold capitalize transition-all ${
                    density === option
                      ? 'bg-accent text-[#ffffff] shadow-sm'
                      : isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </SettingRow>
        </Section>

        {/* ── Data & Storage ─────────────────────────────────────── */}
        <Section title="Data & Storage" icon={<HardDrive className="w-4 h-4 text-accent" />}>
          <SettingRow 
            title="Temporary Stream Cache" 
            description={`${cacheStats.audioCount || cacheStats.count} stream songs${cacheStats.imageCount ? `, ${cacheStats.imageCount} images` : ''} · ${(cacheStats.sizeBytes / 1024 / 1024).toFixed(1)} MB (Auto-deletes after 24 hrs)`}
          >
            <button
              onClick={handleClearCache}
              disabled={isClearingCache || cacheStats.sizeBytes === 0}
              className={`flex h-8 items-center rounded-[8px] px-4 text-xs font-bold transition-all disabled:opacity-50 btn-press ${
                isLight 
                  ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800' 
                  : 'bg-white/10 hover:bg-white/20 text-[#ffffff]'
              }`}
            >
              {isClearingCache ? 'Clearing...' : 'Clear Cache'}
            </button>
          </SettingRow>

          {hasElectronYtdlp && (
            <div className={`border-t ${isLight ? 'border-neutral-200/70' : 'border-white/[0.06]'}`}>
              <SettingRow
                title="Manage Cached Songs"
                description={`${cachedSongs.length} cached ${cachedSongs.length === 1 ? 'song' : 'songs'} on disk — remove individual tracks if a song glitches`}
              >
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap')
                    const next = !showCachedSongs
                    setShowCachedSongs(next)
                    if (next) refreshCacheStats()
                  }}
                  className={`flex h-8 items-center rounded-[8px] px-4 text-xs font-bold transition-all btn-press ${
                    isLight
                      ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'
                      : 'bg-white/10 hover:bg-white/20 text-[#ffffff]'
                  }`}
                >
                  {showCachedSongs ? 'Hide' : 'Manage'}
                </button>
              </SettingRow>

              {showCachedSongs && (
                <div className="px-5 pb-4">
                  {cachedSongs.length === 0 ? (
                    <p className={`text-xs py-3 ${isLight ? 'text-neutral-500' : 'text-white/40'}`}>
                      No songs currently cached.
                    </p>
                  ) : (
                    <div
                      className={`max-h-60 overflow-y-auto rounded-xl border divide-y ${
                        isLight
                          ? 'bg-neutral-50 border-neutral-200 divide-neutral-200/70'
                          : 'bg-black/40 border-white/[0.07] divide-white/[0.06]'
                      }`}
                    >
                      {cachedSongs.map((item) => {
                        const meta =
                          topTracks.find((t) => t.video_id === item.videoId)
                        const sizeMb = (item.sizeBytes / (1024 * 1024)).toFixed(2)
                        return (
                          <div
                            key={item.videoId}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p className={`text-xs font-semibold truncate ${isLight ? 'text-neutral-900' : 'text-white'}`}>
                                {meta?.title || item.videoId}
                              </p>
                              <p className={`text-[11px] truncate ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                                {meta?.channel ? `${meta.channel} · ` : ''}{sizeMb} MB
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={removingCacheId === item.videoId}
                              onClick={() => handleRemoveCachedSong(item.videoId)}
                              className={`shrink-0 px-2.5 py-1 rounded-[7px] text-[11px] font-bold transition-colors disabled:opacity-45 ${
                                isLight
                                  ? 'bg-red-50 text-red-600 hover:bg-red-100'
                                  : 'bg-red-500/15 text-red-400 hover:bg-red-500/25'
                              }`}
                            >
                              {removingCacheId === item.videoId ? 'Removing...' : 'Remove'}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <SettingRow 
            title="Permanent Downloads" 
            description="Songs you save for offline playback in your Library are permanently kept on your PC"
          >
            <span className={`text-xs font-bold px-3 py-1.5 rounded-[8px] border ${
              isLight 
                ? 'text-neutral-600 bg-neutral-100/80 border-neutral-200/60' 
                : 'text-white/50 bg-white/5 border-white/5'
            }`}>
              Preserved
            </span>
          </SettingRow>

          <SettingRow title="Download History Logs" description="Clear database records of completed downloads">
            <button
              onClick={() => clearMutation.mutate()}
              disabled={clearMutation.isPending}
              className={`flex h-8 items-center rounded-[8px] px-4 text-xs font-bold transition-all disabled:opacity-50 btn-press ${
                isLight 
                  ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800' 
                  : 'bg-white/10 hover:bg-white/20 text-[#ffffff]'
              }`}
            >
              {clearMutation.isPending ? 'Clearing...' : 'Clear Logs'}
            </button>
          </SettingRow>
        </Section>

        {/* ── System Health ─────────────────────────────────────── */}
        <Section title="System Health" icon={<RefreshCw className="w-4 h-4 text-accent" />}>
          <SettingRow title="API Backend Endpoint" description="Local FastAPI core engine">
            <span className={`text-xs font-mono font-bold px-2.5 py-1 rounded-[8px] border ${
              isLight ? 'text-neutral-600 bg-neutral-100 border-neutral-200/60' : 'text-white/50 bg-white/5 border-white/5'
            }`}>
              /api/v1
            </span>
          </SettingRow>

          <SettingRow title="Extractor Engine" description="Frontend Electron yt-dlp stream pipeline">
            <div className="flex items-center gap-3">
              <span className={`flex items-center gap-1.5 text-xs font-bold ${
                isConnected ? 'text-green-500' : 'text-accent'
              }`}>
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-accent'}`} />
                {!hasElectronYtdlp ? 'Desktop Required' : isConnected ? 'Operational' : 'Error'}
              </span>
              {streamStatus === 'error' && (
                <button
                  onClick={() => retryStream()}
                  className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-[8px] border transition-colors btn-press ${
                    isLight 
                      ? 'text-neutral-600 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200 border-neutral-200/60' 
                      : 'text-white/40 hover:text-white bg-white/5 border-white/5'
                  }`}
                >
                  Retry
                </button>
              )}
            </div>
          </SettingRow>

          <SettingRow
            title="YouTube Account Cookies"
            description="Sign in once so yt-dlp can stream age-restricted tracks"
          >
            {!hasElectronYtdlp ? (
              <span className={`text-xs font-bold ${isLight ? 'text-neutral-400' : 'text-white/40'}`}>
                Desktop Required
              </span>
            ) : (
              <div className="flex items-center gap-3">
                <span className={`flex items-center gap-1.5 text-xs font-bold ${
                  ytConnected ? 'text-green-500' : isLight ? 'text-neutral-500' : 'text-white/45'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${ytConnected ? 'bg-green-500' : 'bg-white/25'}`} />
                  {ytConnected ? 'Connected' : 'Not connected'}
                </span>
                {ytConnected ? (
                  <button
                    onClick={handleDisconnectYoutube}
                    disabled={ytAuthBusy}
                    className={`flex h-8 items-center rounded-[8px] px-3.5 text-xs font-bold transition-all btn-press disabled:opacity-50 ${
                      isLight
                        ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                        : 'bg-white/5 hover:bg-white/10 text-white/70 border border-white/10'
                    }`}
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    onClick={handleConnectYoutube}
                    disabled={ytAuthBusy}
                    className="flex h-8 items-center rounded-[8px] px-3.5 text-xs font-bold bg-accent text-white hover:brightness-110 transition-all btn-press disabled:opacity-50"
                  >
                    {ytAuthBusy ? 'Signing in...' : 'Connect YouTube'}
                  </button>
                )}
              </div>
            )}
          </SettingRow>

          <SettingRow title="YouTube Daily Quota" description="API search request allocation">
            <div className="flex flex-col items-end">
              {isCheckingQuota ? (
                <span className={`text-xs font-bold ${isLight ? 'text-neutral-400' : 'text-white/50'}`}>Checking...</span>
              ) : quota ? (
                <div className={`text-xs font-bold ${isLight ? 'text-neutral-800' : 'text-white/80'}`}>
                  {quota.used} / {quota.limit} units
                </div>
              ) : (
                <span className={`text-xs font-bold ${isLight ? 'text-neutral-400' : 'text-white/30'}`}>Unavailable</span>
              )}
            </div>
          </SettingRow>

          <SettingRow
            title="Low RAM Mode"
            description="Disables heavy WebGL glass shaders & edge visualizers to save memory"
          >
            <button
              onClick={() => useThemeStore.getState().setLowRamMode(!useThemeStore.getState().lowRamMode)}
              className={`flex h-8 items-center rounded-[8px] px-4 text-xs font-bold transition-all btn-press ${
                useThemeStore((s) => s.lowRamMode)
                  ? 'bg-accent text-white shadow-sm'
                  : isLight
                  ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'
                  : 'bg-white/5 hover:bg-white/10 text-white/70 border border-white/10'
              }`}
            >
              {useThemeStore((s) => s.lowRamMode) ? 'On' : 'Off'}
            </button>
          </SettingRow>

          <SettingRow
            title="UI Sound Effects"
            description="Subtle tactile audio feedback on buttons, toggles, and player actions"
          >
            <button
              onClick={() => {
                const next = !uiSoundsEnabled
                setSoundEffectsEnabled(next)
                setUiSoundsEnabled(next)
                if (next) playUiSound('toggleOn')
              }}
              className={`flex h-8 items-center rounded-[8px] px-4 text-xs font-bold transition-all btn-press ${
                uiSoundsEnabled
                  ? 'bg-accent text-white shadow-sm'
                  : isLight
                  ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'
                  : 'bg-white/5 hover:bg-white/10 text-white/70 border border-white/10'
              }`}
            >
              {uiSoundsEnabled ? 'On' : 'Off'}
            </button>
          </SettingRow>
        </Section>

        {/* ── Danger Zone ────────────────────────────────────────── */}
        <Section title="Danger Zone" icon={<AlertTriangle className="w-4 h-4 text-accent" />}>
          <SettingRow title="Factory Reset" description="Wipes all local cache, history, and preferences">
            <button
              onClick={async () => {
                if (!window.confirm("Are you sure you want to reset all local data?")) return;
                try {
                  if (window.electronAPI) await window.electronAPI.clearAllLocalData();
                  await authApi.resetData();
                  await clearAudioCache();
                  clearMutation.mutate();
                  localStorage.clear();
                  window.location.reload();
                } catch (e) {
                  pushToast('error', 'Failed to reset.');
                }
              }}
              className="flex h-8 items-center rounded-[8px] bg-accent/15 px-4 text-[11px] font-black uppercase tracking-wider text-accent transition-all hover:bg-accent hover:text-[#ffffff] btn-press"
            >
              Reset Data
            </button>
          </SettingRow>

          <SettingRow title="Delete Account" description="Permanently delete account from database">
            <button
              onClick={async () => {
                if (!window.confirm("Permanently delete your account? This action cannot be undone.")) return;
                try {
                  await authApi.deleteAccount();
                  if (window.electronAPI) await window.electronAPI.clearAllLocalData();
                  await clearAudioCache();
                  localStorage.clear();
                  window.location.href = '/login';
                } catch (e) {
                  pushToast('error', 'Failed to delete account.');
                }
              }}
              className="flex h-8 items-center rounded-[8px] bg-accent/15 px-4 text-[11px] font-black uppercase tracking-wider text-accent transition-all hover:bg-accent hover:text-[#ffffff] btn-press"
            >
              Delete Account
            </button>
          </SettingRow>
        </Section>
        
        {/* Footer info */}
        <div className="mt-16 text-center pb-8">
          <p className={`text-[10px] font-black uppercase tracking-[0.2em] mb-3 ${isLight ? 'text-neutral-400' : 'text-white/20'}`}>Audixel Desktop · v{APP_VERSION}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 mb-4 text-xs font-semibold">
            <Link
              to="/legal?tab=terms"
              className={`hover:underline transition-colors ${isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'}`}
            >
              Terms &amp; Conditions
            </Link>
            <span className={isLight ? 'text-neutral-300' : 'text-white/20'}>•</span>
            <Link
              to="/legal?tab=privacy"
              className={`hover:underline transition-colors ${isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'}`}
            >
              Privacy &amp; Open-Source Policy
            </Link>
            <span className={isLight ? 'text-neutral-300' : 'text-white/20'}>•</span>
            <Link
              to="/legal?tab=safety"
              className={`hover:underline transition-colors ${isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'}`}
            >
              Data Safety
            </Link>
            <span className={isLight ? 'text-neutral-300' : 'text-white/20'}>•</span>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('audixel:open-whats-new'))}
              className={`hover:underline transition-colors ${isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'}`}
            >
              What&apos;s New
            </button>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5 opacity-70">
            {['FastAPI', 'React', 'Zustand', 'yt-dlp', 'Supabase'].map((tech) => (
              <span key={tech} className={`rounded-[6px] px-3 py-1 text-[9px] font-bold uppercase tracking-wider border ${
                isLight 
                  ? 'bg-neutral-100 text-neutral-600 border-neutral-200/60' 
                  : 'bg-white/5 text-white/70 border-white/5'
              }`}>
                {tech}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function Section({ title, icon, children }: { title: string, icon?: React.ReactNode, children: React.ReactNode }) {
  const isLight = useThemeStore((s) => s.theme) === 'light'
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-2.5 px-2">
        {icon}
        <h3 className={`text-[11px] font-black tracking-widest uppercase ${isLight ? 'text-neutral-500' : 'text-white/50'}`}>{title}</h3>
      </div>
      <div className={`overflow-hidden rounded-[16px] border shadow-sm transition-colors ${
        isLight 
          ? 'bg-[#ffffff] border-neutral-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]' 
          : 'bg-white/[0.03] border-white/5 backdrop-blur-md'
      }`}>
        <div className={`divide-y ${isLight ? 'divide-neutral-100' : 'divide-white/[0.04]'}`}>{children}</div>
      </div>
    </div>
  )
}

function SettingRow({ title, description, children }: { title: string, description: string, children: React.ReactNode }) {
  const isLight = useThemeStore((s) => s.theme) === 'light'
  return (
    <div className={`flex items-center justify-between gap-4 px-6 py-4 min-h-[64px] transition-colors ${
      isLight ? 'hover:bg-neutral-50/70' : 'hover:bg-white/[0.01]'
    }`}>
      <div className="min-w-0 flex-1">
        <p className={`text-[14px] font-bold tracking-tight ${isLight ? 'text-neutral-900' : 'text-white/90'}`}>{title}</p>
        {description && <p className={`mt-0.5 text-[12px] font-medium ${isLight ? 'text-neutral-500' : 'text-white/50'}`}>{description}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}
