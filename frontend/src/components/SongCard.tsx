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
  const isCurrent    = usePlayerStore(s => s.currentIndex >= 0 && s.queue[s.currentIndex]?.video_id === result.video_id)
  const isPlaying    = usePlayerStore(s => s.isPlaying)
  const playTrack    = usePlayerStore(s => s.playTrack)
  const togglePlayPause = usePlayerStore(s => s.togglePlayPause)

  const songMeta = {
    video_id:      result.video_id,
    title:         result.title,
    channel:       result.channel,
    thumbnail_url: result.thumbnail_url,
    duration:      result.duration,
    palette:       result.palette,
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
      className={`
        group flex items-center gap-3.5 px-4 py-3 rounded-2xl border
        transition-all duration-200 cursor-pointer
        ${isCurrent
          ? 'bg-accent/15 border-accent/40 text-text-primary shadow-accent-glow'
          : 'bg-white/[0.03] border-glass-border text-text-primary hover:bg-white/[0.07] hover:border-glass-border-strong'
        }
      `}
    >
      {/* Thumbnail */}
      <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl border border-glass-border bg-black/40 shadow-subtle">
        <img
          src={result.thumbnail_url}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
        />
        {/* Playing indicator */}
        {isCurrent && isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs">
            <div className="flex items-end gap-0.5">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="w-0.5 rounded-full bg-accent"
                  animate={{ height: ['4px', '12px', '4px'] }}
                  transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-bold leading-tight ${isCurrent ? 'text-accent' : 'text-text-primary group-hover:text-accent'} transition-colors`}>
          {result.title}
        </p>
        <p className="mt-1 truncate text-xs font-medium text-text-secondary">{result.channel}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-2 text-xs text-text-tertiary">
          {result.view_count !== undefined && result.view_count !== null && (
            <span>{formatViews(result.view_count)} views</span>
          )}
          {result.published_date && (
            <span className="truncate">&middot; {formatPublishedDate(result.published_date)}</span>
          )}
        </div>
      </div>

      <span className="hidden flex-shrink-0 text-xs font-semibold tabular-nums text-text-tertiary sm:inline">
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

