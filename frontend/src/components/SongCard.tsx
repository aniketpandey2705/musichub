import React from 'react'
import { motion } from 'framer-motion'
import type { SearchResult } from '@/types'
import { formatDuration, formatViews, formatPublishedDate } from '@/utils/format'
import { usePlayerStore } from '@/stores/playerStore'
import { SongActions } from './SongActions'
import { getProxyImageUrl } from '@/utils/image'

interface SongCardProps {
  result: SearchResult
  index: number
  variant?: 'default' | 'row'
}

/**
 * Matches mobile SongRow exactly:
 * - 48×48 thumbnail, borderRadius 10, shadow-subtle
 * - Title + channel in flex-1
 * - Duration right-aligned
 * - Equalizer bars overlay when currently playing
 * - Lime accent tint for active track
 */
export const SongCard = React.memo(function SongCard({ result, index, variant = 'default' }: SongCardProps) {
  const isCurrent      = usePlayerStore(s => s.activeTrack?.video_id === result.video_id)
  const isPlaying      = usePlayerStore(s => s.isPlaying)
  const playTrack      = usePlayerStore(s => s.playTrack)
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
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, delay: Math.min(index, 8) * 0.02, ease: 'easeOut' }}
      role="button"
      tabIndex={0}
      onClick={() => isCurrent ? togglePlayPause() : playTrack(songMeta)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          isCurrent ? togglePlayPause() : playTrack(songMeta)
        }
      }}
      className={`group relative flex items-center gap-3 px-4 py-3 cursor-pointer transition-all duration-150 btn-press song-row
        ${isCurrent ? 'song-row-active' : ''}
      `}
    >
      {/* Thumbnail — 48×48, radius 10, matches mobile exactly */}
      <div
        className="relative flex-shrink-0 overflow-hidden"
        style={{
          width: 48,
          height: 48,
          borderRadius: 10,
          background: 'rgba(255,255,255,0.04)',
          boxShadow: '0 2px 6px rgba(0,0,0,0.20)',
        }}
      >
        <img
          src={getProxyImageUrl(result.thumbnail_url)}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (!target.dataset.fallbackTried && result.video_id) {
              target.dataset.fallbackTried = 'true';
              target.src = `https://i.ytimg.com/vi/${result.video_id}/hqdefault.jpg`;
            } else {
              target.style.display = 'none';
            }
          }}
        />

        {/* Playing indicator — equalizer bars, matches mobile */}
        {isCurrent && isPlaying && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.55)' }}
          >
            <div className="flex items-end gap-0.5">
              <div className="eq-bar animate-equalizer"   style={{ height: 4  }} />
              <div className="eq-bar animate-equalizer-2" style={{ height: 10 }} />
              <div className="eq-bar animate-equalizer-3" style={{ height: 7  }} />
            </div>
          </div>
        )}

        {/* Paused indicator */}
        {isCurrent && !isPlaying && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.45)' }}
          >
            <div className="flex items-end gap-0.5">
              <div className="eq-bar" style={{ height: 6, opacity: 0.6  }} />
              <div className="eq-bar" style={{ height: 10, opacity: 0.6 }} />
              <div className="eq-bar" style={{ height: 4, opacity: 0.6  }} />
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className={`truncate text-sm font-bold leading-tight transition-colors
          ${isCurrent ? 'text-accent' : 'text-text-primary group-hover:text-accent'}
        `}>
          {result.title}
        </p>
        <p className="mt-0.5 truncate text-xs font-medium text-text-secondary">{result.channel}</p>
        {/* Optional view count / date — secondary info */}
        {(result.view_count !== undefined || result.published_date) && (
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-tertiary">
            {result.view_count !== undefined && result.view_count !== null && (
              <span>{formatViews(result.view_count)} views</span>
            )}
            {result.published_date && (
              <span className="truncate">· {formatPublishedDate(result.published_date)}</span>
            )}
          </div>
        )}
      </div>

      {/* Duration */}
      <span className="flex-shrink-0 text-xs font-semibold tabular-nums text-text-tertiary">
        {formatDuration(result.duration)}
      </span>

      {/* Song actions — visible on hover */}
      <div className="flex flex-shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <SongActions
          track={songMeta}
          showPlay={true}
          isCurrent={isCurrent}
        />
      </div>
    </motion.div>
  )
})
