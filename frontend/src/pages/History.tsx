import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { History as HistoryIcon, Loader2, Trash2, ChevronLeft } from 'lucide-react'
import { getPlayHistory, clearPlayHistory } from '@/api/history'
import { SongCard } from '@/components/SongCard'
import { useNavigate } from 'react-router-dom'

export function History() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['play-history'],
    queryFn: () => getPlayHistory(100),
  })

  const clearMut = useMutation({
    mutationFn: clearPlayHistory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['play-history'] })
      qc.invalidateQueries({ queryKey: ['recentPlays'] })
    },
  })

  return (
    <div className="h-full flex flex-col bg-black">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex-none flex items-end justify-between gap-4 px-4 md:px-8 pt-10 pb-5 border-b border-white/[0.08]">
        <div className="flex items-start gap-3">
          <button
            className="mt-1 p-2 rounded-lg bg-transparent border border-transparent text-white/55 hover:text-white hover:bg-white/[0.08] hover:border-white/15 transition-all btn-press"
            onClick={() => navigate(-1)}
            aria-label="Back"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="w-8 h-[3px] bg-accent rounded-full mb-3" />
            <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">Listening History</h1>
            <p className="text-xs md:text-sm font-medium text-white/45 mt-1">
              {data.length > 0
                ? `${data.length} recently played ${data.length === 1 ? 'track' : 'tracks'}`
                : 'Your recently played tracks'}
            </p>
          </div>
        </div>
        {data.length > 0 && (
          <button
            onClick={() => clearMut.mutate()}
            disabled={clearMut.isPending}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-transparent border border-transparent text-white/55 hover:text-danger hover:bg-white/[0.06] hover:border-danger/30 transition-all btn-press"
            title="Clear history"
            aria-label="Clear history"
          >
            {clearMut.isPending
              ? <Loader2 className="h-4 w-4 animate-spin" />
              : <Trash2 className="h-4 w-4" />
            }
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* ── Content ─────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-2 md:px-6 pt-4 pb-28">
        {isLoading && (
          <div className="flex flex-col gap-1 px-2 mt-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <div className="skeleton flex-shrink-0" style={{ width: 48, height: 48, borderRadius: 10 }} />
                <div className="flex-1 space-y-2">
                  <div className="skeleton" style={{ height: 13 }} />
                  <div className="skeleton" style={{ height: 11, width: '55%' }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && !isLoading && (
          <div className="flex flex-col items-center py-20 px-6 text-center">
            <HistoryIcon className="h-10 w-10 text-text-tertiary mb-3" />
            <p className="text-sm font-semibold text-text-secondary">Failed to load history</p>
            <p className="text-xs text-text-tertiary mt-1">{(error as Error).message}</p>
          </div>
        )}

        {!isLoading && !error && data.length === 0 && (
          <div className="flex flex-col items-center py-24 px-6 text-center">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl mb-4"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <HistoryIcon className="h-8 w-8 text-text-tertiary" />
            </div>
            <h3 className="text-base font-bold text-text-primary mb-2">No listening history</h3>
            <p className="text-sm text-text-secondary">Play some tracks and they will appear here.</p>
          </div>
        )}

        {!isLoading && !error && data.length > 0 && (
          <div className="flex flex-col">
            {data.map((track: any, index: number) => (
              <SongCard key={track.id} result={{ ...track, url: '' } as any} index={index} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
