import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  User as UserIcon, Camera, Upload, Trash2, Check, Copy, Sparkles, 
  ShieldCheck, RefreshCw, Palette, Sliders, HardDrive, AlertTriangle, 
  LogOut, Mail
} from 'lucide-react'
import { clearDownloadHistory } from '@/api/history'
import { authApi } from '@/api/auth'
import { getAudioCacheStats, clearAudioCache } from '@/utils/audioCache'
import type { DownloadFormat } from '@/types'
import { useLibraryStore } from '@/stores/libraryStore'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'
import { getQuotaStatus, checkYtdlpHealth } from '@/api/system'
import { useThemeStore } from '@/stores/themeStore'
import { YouTubeIframeTester } from '@/components/YouTubeIframeTester'

const APP_VERSION = '0.1.0'

// 6 presets matching user's exact design
const AVATAR_PRESETS = [
  { name: 'Vintage Mic', url: 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=200&auto=format&fit=crop&q=80' },
  { name: 'Cosmic Pulse', url: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=200&auto=format&fit=crop&q=80' },
  { name: 'Vinyl Groove', url: 'https://images.unsplash.com/photo-1539375665275-f9de415ef9ac?w=200&auto=format&fit=crop&q=80' },
  { name: 'Ocean Waves', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=200&auto=format&fit=crop&q=80' },
  { name: 'Sound Waves', url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&auto=format&fit=crop&q=80' },
  { name: 'Concert Crowd', url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=200&auto=format&fit=crop&q=80' },
]

export function Settings() {
  const qc = useQueryClient()
  const { defaultFormat, density, setDefaultFormat, setDensity } = useLibraryStore()
  const { user, logout, updateProfile } = useAuthStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const { theme, setTheme } = useThemeStore()
  const isLight = theme === 'light'

  // Profile editable fields
  const [name, setName] = useState(user?.name || '')
  const [username, setUsername] = useState(user?.username || '')
  const [bio, setBio] = useState(user?.bio || '')
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || AVATAR_PRESETS[1].url)
  const [isCopied, setIsCopied] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isIframeLabOpen, setIsIframeLabOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Sync state with user store
  useEffect(() => {
    if (user) {
      if (user.name !== undefined) setName(user.name)
      if (user.username !== undefined) setUsername(user.username)
      if (user.bio !== undefined) setBio(user.bio)
      if (user.avatar_url !== undefined) setAvatarUrl(user.avatar_url || AVATAR_PRESETS[1].url)
    }
  }, [user])

  const handleSaveProfile = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setIsSavingProfile(true)
    const cleanUsername = username.trim().replace(/^@/, '')
    updateProfile({
      name: name.trim(),
      username: cleanUsername,
      bio: bio.trim(),
      avatar_url: avatarUrl,
    })
    setTimeout(() => {
      setIsSavingProfile(false)
      pushToast('success', 'Profile updated successfully!')
    }, 200)
  }

  const handleCancelProfile = () => {
    setName(user?.name || '')
    setUsername(user?.username || '')
    setBio(user?.bio || '')
    setAvatarUrl(user?.avatar_url || AVATAR_PRESETS[1].url)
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

  const handleSelectPreset = (url: string) => {
    setAvatarUrl(url)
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

  const { data: health, isLoading: isCheckingHealth, refetch: retestConnection, isError: healthError } = useQuery({
    queryKey: ['systemHealth'],
    queryFn: checkYtdlpHealth,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  const { data: quota, isLoading: isCheckingQuota } = useQuery({
    queryKey: ['systemQuota'],
    queryFn: getQuotaStatus,
    refetchInterval: 30000,
  })

  const isConnected = !healthError && health?.status === 'ok'
  const [cacheStats, setCacheStats] = useState({ count: 0, audioCount: 0, imageCount: 0, sizeBytes: 0 })
  const [isClearingCache, setIsClearingCache] = useState(false)

  const refreshCacheStats = () => {
    getAudioCacheStats().then(setCacheStats).catch(console.error)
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

  const userInitial = name?.charAt(0) || username?.charAt(0) || user?.email?.charAt(0)?.toUpperCase() || 'U'

  return (
    <div className={`h-full overflow-y-auto pb-[120px] transition-colors ${isLight ? 'bg-[#F2F2F7]' : 'bg-bg-base'}`}>
      <div className="mx-auto max-w-4xl px-6 md:px-8 pt-10 pb-6 space-y-8">
        
        {/* ── Profile Section (Exact Match to User UI Reference) ───────── */}
        <section className={`rounded-[16px] p-6 md:p-8 transition-all ${
          isLight 
            ? 'bg-[#ffffff] border border-neutral-200/80 shadow-[0_4px_24px_rgba(0,0,0,0.04)]' 
            : 'bg-[#121214] border border-white/[0.08] shadow-2xl'
        }`}>
          {/* Header */}
          <div className="mb-6">
            <h2 className={`text-2xl font-bold tracking-tight ${isLight ? 'text-neutral-900' : 'text-[#ffffff]'}`}>Profile</h2>
            <p className={`text-xs mt-1 ${isLight ? 'text-neutral-500' : 'text-white/50'}`}>Manage your public profile and avatar.</p>
          </div>

          <div className="flex flex-col md:flex-row gap-8 items-start">
            {/* Left Column: Avatar + Change photo + Remove */}
            <div className="flex flex-col items-center gap-2.5 w-full md:w-32 flex-shrink-0">
              <div className={`relative w-28 h-28 rounded-full overflow-hidden flex items-center justify-center shadow-md border ${
                isLight ? 'border-neutral-200 bg-neutral-100' : 'border-white/10 bg-black'
              }`}>
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className={`text-3xl font-bold uppercase select-none ${isLight ? 'text-neutral-700' : 'text-[#ffffff]'}`}>{userInitial}</span>
                )}
              </div>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`w-full py-2 px-3 rounded-[8px] text-xs font-semibold transition-all btn-press text-center mt-1 border ${
                  isLight
                    ? 'bg-[#ffffff] hover:bg-neutral-50 border-neutral-200 text-neutral-800 shadow-sm'
                    : 'bg-white/[0.06] hover:bg-white/[0.10] border-white/10 text-[#ffffff]'
                }`}
              >
                Change photo
              </button>

              <button
                type="button"
                onClick={handleRemovePhoto}
                className={`w-full py-2 px-3 rounded-[8px] text-xs font-semibold transition-all btn-press text-center border ${
                  isLight
                    ? 'bg-[#ffffff] hover:bg-red-50/60 border-neutral-200 text-[#FF2D55] shadow-sm'
                    : 'bg-transparent hover:bg-red-500/10 border-red-500/25 text-[#FF2D55]'
                }`}
              >
                Remove
              </button>
            </div>

            {/* Vertical Divider Line */}
            <div className={`hidden md:block w-px self-stretch ${isLight ? 'bg-neutral-200/80' : 'bg-white/[0.08]'}`} />

            {/* Right Column: Form Inputs & Preset Selection */}
            <div className="flex-1 w-full space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Display name */}
                <div className="space-y-1.5">
                  <label className={`text-xs font-semibold ${isLight ? 'text-neutral-700' : 'text-white/70'}`}>Display name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aniket Pandey"
                    className={`w-full px-3.5 py-2 rounded-[8px] text-sm transition-colors outline-none border ${
                      isLight
                        ? 'bg-[#ffffff] border-neutral-200 focus:border-neutral-400 text-neutral-900 placeholder:text-neutral-400'
                        : 'bg-[#161618] border-white/10 focus:border-white/30 text-[#ffffff] placeholder-white/30'
                    }`}
                  />
                </div>

                {/* Username */}
                <div className="space-y-1.5">
                  <label className={`text-xs font-semibold ${isLight ? 'text-neutral-700' : 'text-white/70'}`}>Username</label>
                  <input
                    type="text"
                    value={username.startsWith('@') ? username : username ? `@${username}` : ''}
                    onChange={(e) => setUsername(e.target.value.replace(/^@/, ''))}
                    placeholder="@idontknow"
                    className={`w-full px-3.5 py-2 rounded-[8px] text-sm transition-colors outline-none border ${
                      isLight
                        ? 'bg-[#ffffff] border-neutral-200 focus:border-neutral-400 text-neutral-900 placeholder:text-neutral-400'
                        : 'bg-[#161618] border-white/10 focus:border-white/30 text-[#ffffff] placeholder-white/30'
                    }`}
                  />
                </div>
              </div>

              {/* Bio */}
              <div className="space-y-1.5">
                <label className={`text-xs font-semibold ${isLight ? 'text-neutral-700' : 'text-white/70'}`}>Bio</label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="original"
                  className={`w-full px-3.5 py-2 rounded-[8px] text-sm transition-colors outline-none border ${
                    isLight
                      ? 'bg-[#ffffff] border-neutral-200 focus:border-neutral-400 text-neutral-900 placeholder:text-neutral-400'
                      : 'bg-[#161618] border-white/10 focus:border-white/30 text-[#ffffff] placeholder-white/30'
                  }`}
                />
              </div>

              {/* Avatar style */}
              <div className="pt-2">
                <label className={`text-xs font-semibold block ${isLight ? 'text-neutral-800' : 'text-white/80'}`}>Avatar style</label>
                <p className={`text-xs mb-3 ${isLight ? 'text-neutral-400' : 'text-white/40'}`}>Choose a preset or upload your own photo.</p>
                
                <div className="flex items-center gap-3.5 overflow-x-auto pb-1 no-scrollbar">
                  {AVATAR_PRESETS.map((preset) => {
                    const isSelected = avatarUrl === preset.url
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => handleSelectPreset(preset.url)}
                        className={`relative w-12 h-12 rounded-full overflow-hidden transition-all flex-shrink-0 btn-press ${
                          isSelected
                            ? `ring-2 ring-[#FF2D55] ring-offset-2 ${isLight ? 'ring-offset-white' : 'ring-offset-[#121214]'} scale-105 shadow-sm`
                            : isLight
                              ? 'opacity-80 hover:opacity-100 hover:scale-105 border border-neutral-200'
                              : 'opacity-70 hover:opacity-100 hover:scale-105 border border-white/10'
                        }`}
                        title={preset.name}
                      >
                        <img src={preset.url} alt={preset.name} className="w-full h-full object-cover" />
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions (Cancel & Save changes with slight round edge) */}
          <div className={`mt-8 pt-6 border-t flex justify-end items-center gap-3 ${
            isLight ? 'border-neutral-100' : 'border-white/[0.08]'
          }`}>
            <button
              type="button"
              onClick={handleCancelProfile}
              className={`px-5 py-2 rounded-[8px] text-xs font-semibold transition-all btn-press border ${
                isLight
                  ? 'bg-[#ffffff] hover:bg-neutral-50 border-neutral-200 text-neutral-700 shadow-sm'
                  : 'bg-transparent hover:bg-white/5 border-white/10 text-white/80'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSaveProfile()}
              disabled={isSavingProfile}
              className="px-6 py-2 rounded-[8px] bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-xs font-bold text-[#ffffff] transition-all shadow-sm btn-press disabled:opacity-50"
            >
              {isSavingProfile ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </section>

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

          <SettingRow title="Extractor Engine" description="yt-dlp stream pipeline & bypass">
            <div className="flex items-center gap-3">
              <span className={`flex items-center gap-1.5 text-xs font-bold ${
                isCheckingHealth 
                  ? isLight ? 'text-neutral-400' : 'text-white/50' 
                  : isConnected ? 'text-green-500' : 'text-accent'
              }`}>
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-accent'}`} />
                {isCheckingHealth ? 'Checking...' : isConnected ? 'Operational' : 'Degraded'}
              </span>
              <button
                onClick={() => retestConnection()}
                disabled={isCheckingHealth}
                className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-[8px] border transition-colors btn-press ${
                  isLight 
                    ? 'text-neutral-600 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200 border-neutral-200/60' 
                    : 'text-white/40 hover:text-white bg-white/5 border-white/5'
                }`}
              >
                Retest
              </button>
            </div>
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
        </Section>

        {/* ── Experimental Labs / IFrame Player ─────────────────── */}
        <Section title="Experimental Labs" icon={<Sparkles className="w-4 h-4 text-accent" />}>
          <SettingRow
            title="YouTube IFrame Player Lab"
            description="Test client-side edge streaming via hidden 1px IFrame"
          >
            <button
              onClick={() => setIsIframeLabOpen(!isIframeLabOpen)}
              className={`flex h-8 items-center rounded-[8px] px-4 text-xs font-bold transition-all btn-press ${
                isIframeLabOpen
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                  : isLight
                  ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'
                  : 'bg-white/10 hover:bg-white/20 text-[#ffffff]'
              }`}
            >
              {isIframeLabOpen ? 'Close Lab' : 'Open Lab'}
            </button>
          </SettingRow>
          {isIframeLabOpen && (
            <div className="p-4 bg-black/40 border-t border-white/5">
              <YouTubeIframeTester />
            </div>
          )}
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
          <div className="flex items-center justify-center gap-3 mb-4 text-xs font-semibold">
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
