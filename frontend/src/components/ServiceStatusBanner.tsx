import { usePlayerStore } from '@/stores/playerStore'
import { AlertTriangle } from 'lucide-react'

export function ServiceStatusBanner() {
  const streamStatus = usePlayerStore((s) => s.streamStatus)
  const downloadError = usePlayerStore((s) => s.downloadError)

  if (streamStatus !== 'error') return null

  return (
    <div className="mt-8 flex items-center justify-between px-4 py-2 text-xs font-semibold backdrop-blur-md bg-danger/15 border-b border-danger/30 text-danger">
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle className="h-4 w-4 flex-shrink-0 animate-pulse" />
        <span className="truncate">
          {downloadError
            ? `Stream Error: ${downloadError}`
            : 'Frontend yt-dlp failed to fetch stream.'}
        </span>
      </div>
      <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] uppercase tracking-wider flex-shrink-0">
        Warning
      </span>
    </div>
  )
}
