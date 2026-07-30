import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getSearchHistory, clearSearchHistory } from '@/api/history'
import { useSearchStore } from '@/stores/searchStore'
import { X } from 'lucide-react'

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
        <p className="text-xs font-extrabold uppercase tracking-wider text-nb-black">
          Recent searches
        </p>
        <button
          type="button"
          onClick={() => clearMutation.mutate()}
          className="flex items-center gap-1 rounded-nb border-3 border-nb-black px-2 py-1 text-xs font-bold text-nb-black transition-all btn-press hover:bg-nb-black hover:text-nb-white focus:outline-none"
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
              rounded-nb border-3 border-nb-black bg-nb-white px-3 py-1.5 text-xs font-bold
              text-nb-black shadow-nb btn-press
              transition-all duration-150
              hover:shadow-nb hover:bg-nb-white hover:text-nb-black
              focus:outline-none focus-visible:ring-2 focus-visible:ring-accent
            "
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}
