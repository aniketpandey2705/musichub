import { AnimatePresence, motion } from 'framer-motion'
import type { SearchResult } from '@/types'
import { SongCard } from './SongCard'
import { EmptyState } from './EmptyState'
import { SearchX, AlertCircle } from 'lucide-react'

interface SearchResultsProps {
  results: SearchResult[]
  query: string
  isLoading: boolean
  error: Error | null
}

export function SearchResults({ results, query, isLoading, error }: SearchResultsProps) {
  if (error) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-10 w-10 text-nb-black" />}
        title="Search failed"
        description={error.message}
      />
    )
  }

  if (!query) return null

  if (isLoading) {
    return (
      <div className="divide-y-3 divide-nb-black">
        {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <div className="pt-12">
        <EmptyState
          icon={<SearchX className="h-10 w-10" />}
          title={`No results for "${query}"`}
          description="Try a different search term."
        />
      </div>
    )
  }

  return (
    <div>
      <div className="border-b-4 border-nb-black px-5 py-2.5">
        <p className="text-xs font-bold text-nb-black">
          {results.length} results for{' '}
          <span className="text-nb-black font-extrabold">"{query}"</span>
        </p>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={query} className="divide-y-3 divide-nb-black border-b-4 border-nb-black">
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
    <div className="flex items-center gap-3 px-4 py-3 border-b-3 border-nb-black">
      <div className="h-11 w-11 flex-shrink-0 rounded-nb border-3 border-nb-black bg-nb-white animate-pulse" />
      <div className="flex-1 space-y-2">
        <div className="h-3 rounded bg-nb-white animate-pulse w-2/3 border-2 border-nb-black" />
        <div className="h-2.5 rounded bg-nb-white animate-pulse w-1/3 border-2 border-nb-black" />
      </div>
      <div className="h-2.5 rounded bg-nb-white animate-pulse w-10 border-2 border-nb-black" />
    </div>
  )
}
