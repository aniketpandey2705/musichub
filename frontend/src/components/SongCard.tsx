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
        group flex items-center gap-3 px-4 py-3
        transition-all duration-150 cursor-pointer
        hover:bg-nb-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent
        ${isCurrent ? 'bg-accent text-nb-white border-l-8 border-nb-black' : 'border-l-8 text-nb-black'}
      `}
      style={{
        backgroundColor: !isCurrent && result.palette ? `${result.palette.primary}1A` : undefined,
        borderLeftColor: !isCurrent && result.palette ? result.palette.primary : 'transparent',
      } as React.CSSProperties}
    >
      {/* Thumbnail */}
      <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-nb border-3 border-nb-black shadow-nb">
        <img
          src={result.thumbnail_url}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
        />
        {/* Playing indicator */}
        {isCurrent && isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center bg-nb-black/60">
            <div className="flex items-end gap-0.5">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="w-0.5 rounded-full bg-nb-white"
                  animate={{ height: ['4px', '10px', '4px'] }}
                  transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-bold leading-tight ${isCurrent ? 'text-nb-white' : 'text-nb-black'}`}>
          {result.title}
        </p>
        <p className={`mt-0.5 truncate text-xs font-bold ${isCurrent ? 'text-nb-white' : 'text-nb-black'}`}>{result.channel}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-2">
          {result.view_count !== undefined && result.view_count !== null && (
            <span className={`text-xs font-bold ${isCurrent ? 'text-nb-white' : 'text-nb-black'}`}>{formatViews(result.view_count)} views</span>
          )}
          {result.published_date && (
            <span className={`truncate text-xs font-bold ${isCurrent ? 'text-nb-white' : 'text-nb-black'}`}>&middot; {formatPublishedDate(result.published_date)}</span>
          )}
        </div>
      </div>

      <span className={`hidden flex-shrink-0 text-sm font-bold tabular-nums sm:inline ${isCurrent ? 'text-nb-white' : 'text-nb-black'}`}>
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
