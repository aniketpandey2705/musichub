import React from 'react'
import { motion } from 'framer-motion'
import type { SearchResult } from '@/types'
import { formatDuration, formatPublishedDate, formatViews } from '@/utils/format'
import { usePlayerStore } from '@/stores/playerStore'
import { SongActions } from './SongActions'

interface SongCardProps {
  result: SearchResult
  index: number
  variant?: 'default' | 'row'
}

export const SongCard = React.memo(function SongCard({ result, index, variant = 'default' }: SongCardProps) {
  const isCurrent = usePlayerStore(s => s.currentIndex >= 0 && s.queue[s.currentIndex]?.video_id === result.video_id)
  const playTrack = usePlayerStore(s => s.playTrack)
  const togglePlayPause = usePlayerStore(s => s.togglePlayPause)

  const songMeta = {
    video_id: result.video_id,
    title: result.title,
    channel: result.channel,
    thumbnail_url: result.thumbnail_url,
    duration: result.duration,
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: Math.min(index, 8) * 0.025, ease: 'easeOut' }}
      role="button"
      tabIndex={0}
      onClick={() => isCurrent ? togglePlayPause() : playTrack(songMeta)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          isCurrent ? togglePlayPause() : playTrack(songMeta)
        }
      }}
      className={`group flex items-center gap-3 border-b border-border-subtle px-4 py-2.5 transition-colors last:border-b-0 hover:bg-bg-surface focus-within:bg-bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer ${
        isCurrent ? 'bg-bg-surface' : ''
      }`}
    >
      <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded bg-bg-overlay">
        <img
          src={result.thumbnail_url}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-medium leading-tight ${isCurrent ? 'text-accent' : 'text-text-primary'}`}>{result.title}</p>
        <p className="mt-0.5 truncate text-xs text-text-secondary">{result.channel}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-2">
          {result.view_count !== undefined && <span className="text-2xs text-text-tertiary">{formatViews(result.view_count)} views</span>}
          {result.published_date && <span className="truncate text-2xs text-text-tertiary">&middot; {formatPublishedDate(result.published_date)}</span>}
        </div>
      </div>

      <span className="hidden flex-shrink-0 text-xs tabular-nums text-text-tertiary sm:inline">
        {formatDuration(result.duration)}
      </span>

      <div className="flex flex-shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <SongActions 
          track={songMeta} 
          showPlay={true}
          isCurrent={isCurrent}
        />
      </div>
    </motion.div>
  )
})
