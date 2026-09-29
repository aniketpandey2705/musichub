import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { clearDownloadHistory } from '@/api/history'
import { authApi } from '@/api/auth'
import { getAudioCacheStats, clearAudioCache } from '@/utils/audioCache'
import type { DownloadFormat } from '@/types'
import { useLibraryStore } from '@/stores/libraryStore'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'
import { getQuotaStatus, checkYtdlpHealth } from '@/api/system'
import { useThemeStore } from '@/stores/themeStore'

const APP_VERSION = '0.1.0'

export function Settings() {
  const qc = useQueryClient()
  const { defaultFormat, density, setDefaultFormat, setDensity } = useLibraryStore()
  const { user, logout } = useAuthStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const { theme, setTheme } = useThemeStore()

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
  const [cacheStats, setCacheStats] = useState({ count: 0, sizeBytes: 0 })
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
      pushToast('success', 'Device audio cache cleared.')
      refreshCacheStats()
    } catch (e) {
      pushToast('error', 'Failed to clear audio cache.')
    } finally {
      setIsClearingCache(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto bg-bg-base pb-[100px]">
      <div className="flex items-center justify-start px-8 pt-8 pb-6">
        <h1 className="text-3xl font-black tracking-tight text-white drop-shadow-sm">Settings</h1>
      </div>

      <div className="mx-auto max-w-4xl px-8 pb-12">
        {user && (
          <Section title="Account">
            <SettingRow title="Logged in as" description={user.email}>
              <button
                onClick={() => {
                  logout()
                  pushToast('info', 'Logged out successfully')
                }}
                className="flex h-8 items-center rounded-full bg-white/10 px-4 text-xs font-bold text-white transition-all hover:bg-white/20"
              >
                Log out
              </button>
            </SettingRow>
          </Section>
        )}

        <Section title="Appearance">
          <SettingRow title="Theme" description="Choose your preferred color theme">
            <div className="flex rounded-full bg-white/10 p-0.5">
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTheme(t)}
                  className={`rounded-full px-4 py-1.5 text-[11px] font-bold capitalize transition-all ${
                    theme === t
                      ? 'bg-accent text-white shadow-md'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </SettingRow>
        </Section>

        <Section title="Playback & Display">
          <SettingRow title="Download Format" description="Format used when saving tracks offline">
            <select
              value={defaultFormat}
              onChange={(e) => setDefaultFormat(e.target.value as DownloadFormat)}
              className="h-8 appearance-none rounded-full bg-white/10 pl-4 pr-8 text-xs font-bold text-white outline-none cursor-pointer hover:bg-white/20 transition-colors"
            >
              <option value="mp3" className="bg-bg-sheet">MP3</option>
              <option value="m4a" className="bg-bg-sheet">M4A</option>
            </select>
          </SettingRow>
          <SettingRow title="List Density" description="Controls row spacing">
            <div className="flex rounded-full bg-white/10 p-0.5">
              {(['compact', 'comfortable'] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => setDensity(option)}
                  className={`rounded-full px-4 py-1.5 text-[11px] font-bold capitalize transition-all ${
                    density === option
                      ? 'bg-accent text-white shadow-md'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </SettingRow>
        </Section>

        <Section title="Data & Storage">
          <SettingRow title="Download History" description="Clear list of completed logs">
            <button
              onClick={() => clearMutation.mutate()}
              disabled={clearMutation.isPending}
              className="flex h-8 items-center rounded-full bg-white/10 px-4 text-xs font-bold text-white transition-all hover:bg-white/20 disabled:opacity-50"
            >
              {clearMutation.isPending ? 'Clearing...' : 'Clear'}
            </button>
          </SettingRow>
          <SettingRow title="Audio Cache" description={`${cacheStats.count} tracks, ${(cacheStats.sizeBytes / 1024 / 1024).toFixed(1)} MB`}>
            <button
              onClick={handleClearCache}
              disabled={isClearingCache || cacheStats.count === 0}
              className="flex h-8 items-center rounded-full bg-white/10 px-4 text-xs font-bold text-white transition-all hover:bg-white/20 disabled:opacity-50"
            >
              {isClearingCache ? 'Clearing...' : 'Clear'}
            </button>
          </SettingRow>
        </Section>

        <Section title="System Health">
          <SettingRow title="API Endpoint" description="FastAPI server">
            <span className="text-xs font-mono font-bold text-white/50 bg-white/5 px-2 py-1 rounded-md">/api/v1</span>
          </SettingRow>
          <SettingRow title="Connection Status" description="yt-dlp bot protection">
            <div className="flex items-center gap-3">
              <span className={`text-xs font-bold ${isCheckingHealth ? 'text-white/50' : isConnected ? 'text-green-400' : 'text-accent'}`}>
                {isCheckingHealth ? 'Checking...' : isConnected ? 'Operational' : 'Degraded'}
              </span>
              <button
                onClick={() => retestConnection()}
                disabled={isCheckingHealth}
                className="text-[10px] font-black uppercase tracking-wider text-white/40 hover:text-white transition-colors bg-white/5 px-2 py-1 rounded-md"
              >
                Retest
              </button>
            </div>
          </SettingRow>
          <SettingRow title="YouTube Quota" description="Daily allocation usage">
            <div className="flex flex-col items-end">
              {isCheckingQuota ? (
                <span className="text-xs font-bold text-white/50">Checking...</span>
              ) : quota ? (
                <div className="text-xs font-bold text-white/80">
                  {quota.used} / {quota.limit} units
                </div>
              ) : (
                <span className="text-xs font-bold text-white/30">Unavailable</span>
              )}
            </div>
          </SettingRow>
        </Section>

        <Section title="Danger Zone">
          <SettingRow title="Factory Reset" description="Wipes all local data and resets settings">
            <button
              onClick={async () => {
                if (!window.confirm("Clear all data?")) return;
                try {
                  if (window.electronAPI) await window.electronAPI.clearAllLocalData();
                  await authApi.resetData();
                  await clearAudioCache();
                  clearMutation.mutate();
                  localStorage.clear();
                  window.location.reload();
                } catch (e) {
                  pushToast('error', 'Failed.');
                }
              }}
              className="flex h-8 items-center rounded-full bg-accent/20 px-4 text-[11px] font-black uppercase tracking-wider text-accent transition-all hover:bg-accent hover:text-white"
            >
              Reset Data
            </button>
          </SettingRow>
          <SettingRow title="Delete Account" description="Permanently delete account">
            <button
              onClick={async () => {
                if (!window.confirm("Delete account permanently?")) return;
                try {
                  await authApi.deleteAccount();
                  if (window.electronAPI) await window.electronAPI.clearAllLocalData();
                  await clearAudioCache();
                  localStorage.clear();
                  window.location.href = '/login';
                } catch (e) {
                  pushToast('error', 'Failed.');
                }
              }}
              className="flex h-8 items-center rounded-full bg-accent/20 px-4 text-[11px] font-black uppercase tracking-wider text-accent transition-all hover:bg-accent hover:text-white"
            >
              Delete Account
            </button>
          </SettingRow>
        </Section>
        
        <div className="mt-16 text-center pb-8">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/20 mb-3">MusicHub {APP_VERSION}</p>
          <div className="flex flex-wrap justify-center gap-1.5 opacity-50">
            {['FastAPI', 'React', 'Zustand', 'yt-dlp'].map((tech) => (
              <span key={tech} className="rounded-full bg-white/5 px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-white/70">
                {tech}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h3 className="mb-2 px-2 text-[11px] font-black tracking-widest uppercase text-white/40">{title}</h3>
      <div className="overflow-hidden rounded-[20px] bg-white/[0.03] border border-white/5 shadow-sm backdrop-blur-md">
        <div className="divide-y divide-white/[0.04]">{children}</div>
      </div>
    </div>
  )
}

function SettingRow({ title, description, children }: { title: string, description: string, children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-6 py-4 min-h-[64px] transition-colors hover:bg-white/[0.01]">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold text-white/90 tracking-tight">{title}</p>
        {description && <p className="mt-0.5 text-[12px] font-medium text-white/50">{description}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}

