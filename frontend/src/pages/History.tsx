import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { History as HistoryIcon, Loader2, Trash2 } from 'lucide-react'
import { getPlayHistory, clearPlayHistory } from '@/api/history'
import { SongCard } from '@/components/SongCard'
import { EmptyState } from '@/components/EmptyState'

export function History() {
  const qc = useQueryClient()
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['play-history'],
    queryFn: () => getPlayHistory(100),
  })

  const clearMut = useMutation({
    mutationFn: clearPlayHistory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['play-history'] }),
  })

  return (
    <div className="flex flex-col h-full bg-bg-base">
      <div className="flex-none px-8 py-5 border-b border-glass-border bg-black/40 backdrop-blur-md flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <HistoryIcon className="h-5 w-5 text-accent" />
            <h2 className="text-xl font-extrabold text-text-primary">Listening History</h2>
          </div>
          <p className="text-xs text-text-tertiary mt-1">Your recently played tracks</p>
        </div>
        {data.length > 0 && (
          <button
            onClick={() => clearMut.mutate()}
            disabled={clearMut.isPending}
            className="flex items-center gap-2 rounded-xl border border-glass-border bg-white/[0.04] px-4 py-2 text-xs font-semibold text-text-secondary hover:text-danger hover:border-danger/40 transition-all btn-press disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {clearMut.isPending ? 'Clearing...' : 'Clear history'}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-6 max-w-7xl mx-auto w-full">
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
          </div>
        )}

        {error && (
          <EmptyState
            title="Failed to load history"
            description={(error as Error).message}
          />
        )}

        {!isLoading && !error && data.length === 0 && (
          <EmptyState
            title="No listening history"
            description="Play some tracks and they will appear here."
          />
        )}

        {!isLoading && !error && data.length > 0 && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((track, index) => (
              <SongCard key={track.id} result={{ ...track, url: '' } as any} index={index} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

