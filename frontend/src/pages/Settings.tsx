import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  CheckCircle2,
  Disc3,
  Loader2,
  Palette,
  RefreshCw,
  Server,
  Sliders,
  Trash2,
} from 'lucide-react'
import { clearDownloadHistory } from '@/api/history'
import { authApi } from '@/api/auth'
import { getAudioCacheStats, clearAudioCache } from '@/utils/audioCache'
import type { DownloadFormat } from '@/types'
import { useLibraryStore } from '@/stores/libraryStore'
import { useToastStore } from '@/stores/toastStore'
import { getQuotaStatus, checkYtdlpHealth } from '@/api/system'

const APP_VERSION = '0.1.0'

const ACCENT_OPTIONS = [
  { name: 'Apple Red', value: '#FA243C' },
  { name: 'Neon Cyan',     value: '#00E5FF' },
  { name: 'Magenta',       value: '#FF2E93' },
  { name: 'Violet',        value: '#A855F7' },
  { name: 'Gold',          value: '#FBBF24' },
  { name: 'Sunset Orange', value: '#FF6B00' },
]

export function Settings() {
  const qc = useQueryClient()
  const { defaultFormat, density, setDefaultFormat, setDensity } = useLibraryStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const [activeAccent, setActiveAccent] = useState('#FA243C')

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

  const handleAccentChange = (color: string) => {
    setActiveAccent(color)
    document.documentElement.style.setProperty('--accent-primary', color)
    pushToast('info', 'Accent color updated!')
  }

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
    <div className="h-full overflow-y-auto bg-bg-base">
      {/* Mobile-style header */}
      <div className="flex items-center justify-center px-4 pt-5 pb-4">
        <h1 className="text-xl font-bold text-text-primary">Settings</h1>
      </div>

      <div className="mx-auto max-w-3xl px-4 pb-8">
      

      <div className="space-y-6">
        {/* ── Theme & Accent Color ────────────────────────────────────────── */}
        <Section title="Appearance & Theme" icon={<Palette className="h-4 w-4" />}>
          <SettingRow title="Accent Color" description="Personalize the primary highlight color across the app">
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_OPTIONS.map((acc) => (
                <button
                  key={acc.value}
                  onClick={() => handleAccentChange(acc.value)}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    activeAccent === acc.value
                      ? 'scale-110 border-white shadow-accent-glow'
                      : 'border-transparent hover:scale-105 opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: acc.value }}
                  title={acc.name}
                />
              ))}
            </div>
          </SettingRow>
        </Section>

        {/* ── Playback & Display ───────────────────────────────────────── */}
        <Section title="Playback & Display" icon={<Sliders className="h-4 w-4" />}>
          <SettingRow title="Default download format" description="Format used when saving tracks offline">
            <div className="relative">
              <select
                value={defaultFormat}
                onChange={(e) => setDefaultFormat(e.target.value as DownloadFormat)}
                className="h-9 appearance-none rounded-xl border border-glass-border bg-black/60 pl-3 pr-8 text-xs font-semibold text-text-primary outline-none focus:border-accent"
                aria-label="Default download format"
              >
                <option value="mp3" className="bg-bg-sheet">MP3 — Universal</option>
                <option value="m4a" className="bg-bg-sheet">M4A — Best quality</option>
              </select>
            </div>
          </SettingRow>
          <SettingRow title="Density" description="Controls list and card layout spacing">
            <div className="flex rounded-xl border border-glass-border bg-white/[0.04] p-1">
              {(['compact', 'comfortable'] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => setDensity(option)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-all ${
                    density === option
                      ? 'bg-accent text-accent-ink shadow-accent-glow'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </SettingRow>
        </Section>

        {/* ── Data & Storage ───────────────────────────────────────────── */}
        <Section title="Data & Storage" icon={<Trash2 className="h-4 w-4" />}>
          <SettingRow
            title="Download history"
            description="Clears the list of completed download logs"
          >
            <button
              onClick={() => clearMutation.mutate()}
              disabled={clearMutation.isPending}
              className="flex h-9 items-center gap-2 rounded-xl border border-glass-border bg-white/[0.04] px-3.5 text-xs font-semibold text-text-secondary transition-all hover:border-danger/40 hover:text-danger focus:outline-none disabled:opacity-60"
            >
              {clearMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Clearing…
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear history
                </>
              )}
            </button>
          </SettingRow>
          <SettingRow
            title="Device audio cache"
            description={`Local stream cache (${cacheStats.count} tracks, ${(cacheStats.sizeBytes / 1024 / 1024).toFixed(1)} MB)`}
          >
            <button
              onClick={handleClearCache}
              disabled={isClearingCache || cacheStats.count === 0}
              className="flex h-9 items-center gap-2 rounded-xl border border-glass-border bg-white/[0.04] px-3.5 text-xs font-semibold text-text-secondary transition-all hover:border-danger/40 hover:text-danger focus:outline-none disabled:opacity-60"
            >
              {isClearingCache ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Clearing…
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear cache
                </>
              )}
            </button>
          </SettingRow>
        </Section>

        {/* ── Danger Zone ──────────────────────────────────────────────── */}
        <Section title="Danger Zone" icon={<AlertCircle className="h-4 w-4" />}>
          <SettingRow
            title="Clear all local data"
            description="Wipes cache, history, offline tracks, and resets all settings"
          >
            <button
              onClick={async () => {
                if (!window.confirm("Are you sure you want to clear all data? This cannot be undone.")) return;
                try {
                  await clearAudioCache();
                  clearMutation.mutate();
                  localStorage.clear();
                  window.location.reload();
                } catch (e) {
                  pushToast('error', 'Failed to clear data.');
                }
              }}
              className="flex h-9 items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3.5 text-xs font-semibold text-danger transition-all hover:bg-danger hover:text-white focus:outline-none"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all data
            </button>
          </SettingRow>
          <SettingRow
            title="Delete Account"
            description="Permanently delete your account and all associated cloud data"
          >
            <button
              onClick={async () => {
                if (!window.confirm("Are you absolutely sure you want to delete your account? This action is permanent and cannot be undone.")) return;
                try {
                  await authApi.deleteAccount();
                  localStorage.clear();
                  window.location.href = '/login';
                } catch (e) {
                  pushToast('error', 'Failed to delete account.');
                }
              }}
              className="flex h-9 items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3.5 text-xs font-semibold text-danger transition-all hover:bg-danger hover:text-white focus:outline-none"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete account
            </button>
          </SettingRow>
        </Section>

        {/* ── Backend Connection ───────────────────────────────────────── */}
        <Section title="Backend & Scraper Health" icon={<Server className="h-4 w-4" />}>
          <SettingRow
            title="API endpoint"
            description="Active FastAPI server base URL"
          >
            <code className="rounded-lg bg-white/[0.06] border border-glass-border px-2.5 py-1 text-xs text-text-secondary font-mono">
              /api/v1
            </code>
          </SettingRow>
          <SettingRow
            title="System status"
            description="yt-dlp bot protection & connectivity"
          >
            <div className="flex items-center gap-2">
              {isCheckingHealth ? (
                <span className="flex items-center gap-1.5 text-xs text-text-tertiary">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Checking…
                </span>
              ) : isConnected ? (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Operational
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-danger">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Service Degraded
                </span>
              )}
              <button
                onClick={() => retestConnection()}
                disabled={isCheckingHealth}
                aria-label="Re-test connection"
                title="Re-test connection"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-glass-border bg-white/[0.04] text-text-tertiary transition-colors hover:text-text-primary focus:outline-none disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isCheckingHealth ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </SettingRow>
        </Section>

        {/* ── Quota & Limits ────────────────────────────────────────────── */}
        <Section title="YouTube API Quota" icon={<Server className="h-4 w-4" />}>
          <SettingRow title="Search Quota Meter" description="Daily 10,000 unit allocation usage">
            <div className="flex flex-col items-end text-xs font-semibold">
              {isCheckingQuota ? (
                <Loader2 className="h-4 w-4 animate-spin text-text-tertiary" />
              ) : quota ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className={quota.configured ? "text-success" : "text-danger"}>
                      {quota.configured ? "API Key Configured" : "No API Key"}
                    </span>
                    <span className="text-text-tertiary">|</span>
                    <span className="text-text-primary">
                      {quota.used} / {quota.limit} units
                    </span>
                  </div>
                  {quota.fallback_active && (
                    <span className="mt-1.5 rounded-full bg-danger/15 border border-danger/30 px-2 py-0.5 text-[10px] text-danger">
                      Scraper Fallback Active
                    </span>
                  )}
                </>
              ) : (
                <span className="text-text-tertiary">Unavailable</span>
              )}
            </div>
          </SettingRow>
        </Section>

        {/* ── About ────────────────────────────────────────────────────── */}
        <Section title="About" icon={<Disc3 className="h-4 w-4" />}>
          <SettingRow title="Version" description="MusicHub Client App">
            <span className="text-xs font-mono font-medium text-text-tertiary">{APP_VERSION}</span>
          </SettingRow>
          <SettingRow title="Built with" description="">
            <div className="flex flex-wrap gap-1.5">
              {['FastAPI', 'React', 'TypeScript', 'Tailwind', 'Zustand', 'yt-dlp'].map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-glass-border bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-text-secondary"
                >
                  {tech}
                </span>
              ))}
            </div>
          </SettingRow>
        </Section>
      </div>
      </div>
    </div>
  )
}

function Section({
  title,
  icon,
  children,
}: {
  title: string
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-glass-border bg-white/[0.04] backdrop-blur-xl">
      <div className="flex items-center gap-2.5 border-b border-glass-border px-5 py-3.5">
        <span className="text-accent">{icon}</span>
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-tertiary">{title}</h3>
      </div>
      <div className="divide-y divide-glass-border">{children}</div>
    </div>
  )
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-text-primary">{title}</p>
        {description && <p className="mt-0.5 text-xs text-text-tertiary">{description}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}

