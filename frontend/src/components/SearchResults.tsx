import { AnimatePresence, motion } from 'framer-motion'
import type { SearchResult } from '@/types'
import { SongCard } from './SongCard'
import { EmptyState } from './EmptyState'

interface SearchResultsProps {
  results: SearchResult[]
  query: string
  isLoading: boolean
  error: Error | null
}

export function SearchResults({
  results,
  query,
  isLoading,
  error,
}: SearchResultsProps) {
  if (error) {
    return (
      <EmptyState
        title="Search failed"
        description={error.message}
      />
    )
  }

  if (!query) return null

  if (isLoading) {
    return (
      <div className="divide-y divide-border-subtle">
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <EmptyState
        title={`No results for "${query}"`}
        description="Try a different search term."
      />
    )
  }

  return (
    <div>
      <div className="px-4 py-2 border-b border-border-subtle">
        <p className="text-xs text-text-tertiary">
          {results.length} results for{' '}
          <span className="text-text-secondary">"{query}"</span>
        </p>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={query} className="divide-y divide-border-subtle">
          {results.map((result, i) => (
            <SongCard key={result.video_id} result={result} index={i} />
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border-subtle">
      <div className="w-12 h-12 rounded bg-bg-overlay animate-pulse flex-shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3 bg-bg-overlay rounded animate-pulse w-2/3" />
        <div className="h-2.5 bg-bg-overlay rounded animate-pulse w-1/3" />
      </div>
      <div className="h-2.5 bg-bg-overlay rounded animate-pulse w-10" />
    </div>
  )
}
