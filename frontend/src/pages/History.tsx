import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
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
    <div className="flex flex-col h-full">
      <div className="flex-none px-6 py-4 border-b border-border-subtle flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Listening History</h2>
          <p className="text-xs text-text-tertiary mt-0.5">Your recently played tracks</p>
        </div>
        {data.length > 0 && (
          <button
            onClick={() => clearMut.mutate()}
            disabled={clearMut.isPending}
            className="text-xs text-text-tertiary hover:text-danger transition-colors disabled:opacity-50"
          >
            {clearMut.isPending ? 'Clearing...' : 'Clear history'}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-text-tertiary" />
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
          <div className="divide-y divide-border-subtle">
            {data.map((track, index) => (
              <SongCard key={track.id} result={{ ...track, url: '' } as any} index={index} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
