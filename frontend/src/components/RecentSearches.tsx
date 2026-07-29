import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getSearchHistory, clearSearchHistory } from '@/api/history'
import { useSearchStore } from '@/stores/searchStore'

interface RecentSearchesProps {
  onSelect: (query: string) => void
}

export function RecentSearches({ onSelect }: RecentSearchesProps) {
  const qc = useQueryClient()
  const { data: searches = [] } = useQuery({
    queryKey: ['search-history'],
    queryFn: () => getSearchHistory(8),
  })

  const clearMutation = useMutation({
    mutationFn: clearSearchHistory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['search-history'] }),
  })

  const { setQuery } = useSearchStore()

  if (searches.length === 0) return null

  return (
    <div>
      <div className="flex items-center justify-between px-5 py-2">
        <p className="text-xs font-medium text-text-tertiary uppercase tracking-wider">
          Recent searches
        </p>
        <button
          type="button"
          onClick={() => clearMutation.mutate()}
          className="rounded text-2xs text-text-tertiary transition-colors hover:text-text-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          Clear
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5 px-5 pb-4">
        {searches.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQuery(q)
              onSelect(q)
            }}
            className="
              px-2.5 py-1 rounded-full text-xs
              bg-bg-elevated border border-border-default
              text-text-secondary hover:text-text-primary hover:border-border-strong
              transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60
            "
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}
