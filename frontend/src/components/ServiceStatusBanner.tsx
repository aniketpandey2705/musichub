import { useQuery } from '@tanstack/react-query'
import { checkYtdlpHealth } from '@/api/system'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'

export function ServiceStatusBanner() {
  const { data, isError } = useQuery({
    queryKey: ['systemHealth'],
    queryFn: checkYtdlpHealth,
    refetchInterval: 120_000, // every 2 minutes
    staleTime: 60_000,
    retry: 1,
  })

  if (!data && !isError) return null
  if (data?.status === 'ok' && !data.bot_detection) return null

  const isDegraded = data?.bot_detection || isError || data?.status === 'error'

  return (
    <div className={`flex items-center justify-between px-4 py-2 text-xs font-semibold backdrop-blur-md ${
      isDegraded
        ? 'bg-danger/15 border-b border-danger/30 text-danger'
        : 'bg-success/15 border-b border-success/30 text-success'
    }`}>
      <div className="flex items-center gap-2">
        {isDegraded ? (
          <AlertTriangle className="h-4 w-4 flex-shrink-0 animate-pulse" />
        ) : (
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
        )}
        <span>
          {isDegraded
            ? 'Service Degraded: YouTube bot protection detected. Stream fallback in effect.'
            : 'All Systems Operational'}
        </span>
      </div>
      <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] uppercase tracking-wider">
        {isDegraded ? 'Warning' : 'Online'}
      </span>
    </div>
  )
}
