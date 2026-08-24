import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getSearchHistory, clearSearchHistory } from '@/api/history'
import { useSearchStore } from '@/stores/searchStore'
import { Clock, X } from 'lucide-react'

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
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-extrabold uppercase tracking-wider text-text-tertiary">
          Recent searches
        </p>
        <button
          type="button"
          onClick={() => clearMutation.mutate()}
          className="flex items-center gap-1.5 rounded-full border border-glass-border px-3 py-1 text-xs font-semibold text-text-tertiary transition-all hover:bg-white/10 hover:text-text-primary focus:outline-none"
        >
          <X className="h-3 w-3" />
          Clear
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {searches.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQuery(q)
              onSelect(q)
            }}
            className="
              flex items-center gap-1.5 rounded-full bg-white/[0.04] border border-glass-border px-3.5 py-1.5 text-xs font-semibold
              text-text-secondary transition-all duration-200 shadow-subtle btn-press
              hover:bg-accent hover:text-accent-ink hover:border-accent
              focus:outline-none
            "
          >
            <Clock className="h-3 w-3 text-text-tertiary" />
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}

