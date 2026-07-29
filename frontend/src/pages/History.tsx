import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { getDownloadHistory } from '@/api/history'
import { HistoryList } from '@/components/HistoryList'
import { EmptyState } from '@/components/EmptyState'

export function History() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['download-history'],
    queryFn: () => getDownloadHistory(50),
    refetchInterval: 15_000, // only refetch every 15s — history rarely changes mid-browse
  })

  return (
    <div className="flex flex-col h-full">
      <div className="flex-none px-6 py-4 border-b border-border-subtle">
        <h2 className="text-base font-semibold">History</h2>
        <p className="text-xs text-text-tertiary mt-0.5">Downloaded files</p>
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

        {!isLoading && !error && (
          <HistoryList items={data ?? []} />
        )}
      </div>
    </div>
  )
}
