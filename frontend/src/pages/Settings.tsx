import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  CheckCircle2,
  Disc3,
  Loader2,
  RefreshCw,
  Server,
  Sliders,
  Trash2,
} from 'lucide-react'
import { clearDownloadHistory } from '@/api/history'
import { getAudioCacheStats, clearAudioCache } from '@/utils/audioCache'
import type { DownloadFormat } from '@/types'
import { useLibraryStore } from '@/stores/libraryStore'
import { useToastStore } from '@/stores/toastStore'

const APP_VERSION = '0.1.0'

async function checkHealth(): Promise<{ status: string }> {
  // Health endpoint lives at /health, outside the /api/v1 prefix
  const resp = await fetch('/health')
  if (!resp.ok) throw new Error('Unreachable')
  return resp.json() as Promise<{ status: string }>
}

async function getQuotaStats(): Promise<{ configured: boolean, used: number, limit: number, cost_per_search: number, fallback_active: boolean }> {
  const resp = await fetch('/api/v1/system/quota')
  if (!resp.ok) throw new Error('Failed to fetch quota')
  return resp.json()
}

export function Settings() {
  const qc = useQueryClient()
  const { defaultFormat, density, setDefaultFormat, setDensity } = useLibraryStore()
  const pushToast = useToastStore((s) => s.pushToast)

  const clearMutation = useMutation({
    mutationFn: clearDownloadHistory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['download-history'] })
      pushToast('success', 'Download history cleared.')
    },
    onError: () => pushToast('error', 'Failed to clear history.'),
  })

  const { data: health, isLoading: isCheckingHealth, refetch: retestConnection, isError: healthError } = useQuery({
    queryKey: ['health'],
    queryFn: checkHealth,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  const { data: quota, isLoading: isCheckingQuota } = useQuery({
    queryKey: ['quota'],
    queryFn: getQuotaStats,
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
    <div className="mx-auto max-w-2xl px-5 py-6">
      <div className="mb-6">
        <h2 className="text-base font-semibold text-text-primary">Settings</h2>
        <p className="mt-0.5 text-xs text-text-tertiary">Playback, downloads, and app preferences</p>
      </div>

      <div className="space-y-6">
        {/* ── Playback & Display ───────────────────────────────────────── */}
        <Section title="Playback & Display" icon={<Sliders className="h-4 w-4" />}>
          <SettingRow title="Default download format" description="Format used when saving tracks">
            <div className="relative">
              <select
                value={defaultFormat}
                onChange={(e) => setDefaultFormat(e.target.value as DownloadFormat)}
                className="h-9 appearance-none rounded border border-border-default bg-bg-surface pl-3 pr-8 text-xs text-text-primary outline-none transition-colors focus:border-accent"
                aria-label="Default download format"
              >
                <option value="mp3">MP3 — Universal</option>
                <option value="m4a">M4A — Best quality</option>
              </select>
              <svg
                className="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-text-tertiary"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </SettingRow>
          <SettingRow title="Density" description="Controls list and card spacing">
            <div className="flex rounded-md border border-border-default bg-bg-surface p-0.5">
              {(['compact', 'comfortable'] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => setDensity(option)}
                  className={`rounded px-3 py-1.5 text-xs capitalize transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                    density === option
                      ? 'bg-accent text-accent-ink'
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
            description="Clears the list of completed downloads from the database"
          >
            <button
              onClick={() => clearMutation.mutate()}
              disabled={clearMutation.isPending}
              className="flex h-9 items-center gap-1.5 rounded border border-border-default px-3 text-xs text-text-secondary transition-colors hover:border-danger hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-danger/50 disabled:opacity-60"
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
            description={`Fast playback cache (${cacheStats.count} tracks, ${(cacheStats.sizeBytes / 1024 / 1024).toFixed(1)} MB)`}
          >
            <button
              onClick={handleClearCache}
              disabled={isClearingCache || cacheStats.count === 0}
              className="flex h-9 items-center gap-1.5 rounded border border-border-default px-3 text-xs text-text-secondary transition-colors hover:border-danger hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-danger/50 disabled:opacity-60"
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

        {/* ── Backend Connection ───────────────────────────────────────── */}
        <Section title="Backend Connection" icon={<Server className="h-4 w-4" />}>
          <SettingRow
            title="API server"
            description="The FastAPI backend this app is talking to"
          >
            <code className="rounded bg-bg-surface px-2 py-1 text-2xs text-text-secondary">
              {window.location.origin}/api/v1
            </code>
          </SettingRow>
          <SettingRow
            title="Connection status"
            description="Last health check result"
          >
            <div className="flex items-center gap-2">
              {isCheckingHealth ? (
                <span className="flex items-center gap-1.5 text-xs text-text-tertiary">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Checking…
                </span>
              ) : isConnected ? (
                <span className="flex items-center gap-1.5 text-xs text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connected
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-xs text-danger">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Unreachable
                </span>
              )}
              <button
                onClick={() => retestConnection()}
                disabled={isCheckingHealth}
                aria-label="Re-test connection"
                title="Re-test connection"
                className="flex h-7 w-7 items-center justify-center rounded border border-border-default text-text-tertiary transition-colors hover:text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isCheckingHealth ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </SettingRow>
        </Section>

        {/* ── About ────────────────────────────────────────────────────── */}
        <Section title="About" icon={<Disc3 className="h-4 w-4" />}>
          <SettingRow title="Version" description="">
            <span className="text-xs tabular-nums text-text-tertiary">{APP_VERSION}</span>
          </SettingRow>
          <SettingRow title="Built with" description="">
            <div className="flex flex-wrap gap-1.5">
              {['FastAPI', 'React', 'TypeScript', 'Tailwind', 'Zustand', 'yt-dlp'].map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-border-subtle bg-bg-surface px-2 py-0.5 text-2xs text-text-tertiary"
                >
                  {tech}
                </span>
              ))}
            </div>
          </SettingRow>
          <SettingRow title="Keyboard shortcuts" description="">
            <div className="flex flex-col items-end gap-1">
              <Shortcut keys={['Space']} label="Play / Pause" />
              <Shortcut keys={['←', '→']} label="Seek 5s" />
              <Shortcut keys={['N']} label="Next track" />
              <Shortcut keys={['P']} label="Previous track" />
            </div>
          </SettingRow>
        </Section>

        {/* ── Developer ────────────────────────────────────────────────── */}
        <Section title="Developer" icon={<Server className="h-4 w-4" />}>
          <SettingRow title="YouTube API v3" description="Daily Search Quota">
            <div className="flex flex-col items-end text-xs">
              {isCheckingQuota ? (
                <Loader2 className="h-4 w-4 animate-spin text-text-tertiary" />
              ) : quota ? (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className={quota.configured ? "text-success" : "text-danger"}>
                      {quota.configured ? "Configured" : "Not configured"}
                    </span>
                    <span className="text-text-tertiary">|</span>
                    <span className={quota.fallback_active ? "text-danger" : "text-text-primary"}>
                      {quota.used} / {quota.limit} used
                    </span>
                  </div>
                  {quota.fallback_active && (
                    <span className="mt-1 rounded bg-danger/10 px-1.5 py-0.5 text-2xs text-danger">Fallback active</span>
                  )}
                </>
              ) : (
                <span className="text-text-tertiary">Unavailable</span>
              )}
            </div>
          </SettingRow>
        </Section>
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
    <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
      <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-3">
        <span className="text-accent">{icon}</span>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-tertiary">{title}</h3>
      </div>
      <div className="divide-y divide-border-subtle">{children}</div>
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
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text-primary">{title}</p>
        {description && <p className="mt-0.5 text-xs text-text-tertiary">{description}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}

function Shortcut({ keys, label }: { keys: string[]; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-2xs text-text-tertiary">{label}</span>
      <div className="flex items-center gap-0.5">
        {keys.map((k) => (
          <kbd
            key={k}
            className="rounded border border-border-default bg-bg-elevated px-1.5 py-0.5 text-2xs font-medium text-text-secondary"
          >
            {k}
          </kbd>
        ))}
      </div>
    </div>
  )
}
