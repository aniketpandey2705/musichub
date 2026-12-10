import React from 'react'
import { motion } from 'framer-motion'
import { Play } from 'lucide-react'
import type { SearchResult } from '@/types'
import { formatDuration, formatViews, formatPublishedDate } from '@/utils/format'
import { usePlayerStore } from '@/stores/playerStore'
import { useSongContextMenuStore } from '@/stores/songContextMenuStore'
import { SongActions } from './SongActions'
import { getProxyImageUrl, cacheImageToDisk, useCachedImage } from '@/utils/image'

interface SongCardProps {
  result: SearchResult
  index: number
  variant?: 'default' | 'row'
}

export const SongCard = React.memo(function SongCard({ result, index, variant = 'default' }: SongCardProps) {
  const isCurrent      = usePlayerStore(s => s.activeTrack?.video_id === result.video_id)
  const isPlaying      = usePlayerStore(s => s.isPlaying)
  const playTrack      = usePlayerStore(s => s.playTrack)
  const togglePlayPause = usePlayerStore(s => s.togglePlayPause)
  const openContextMenu = useSongContextMenuStore(s => s.openMenu)
  const cachedSrcUrl = useCachedImage(result.video_id, result.thumbnail_url)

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
      onContextMenu={(e) => openContextMenu(e, songMeta)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          isCurrent ? togglePlayPause() : playTrack(songMeta)
        }
      }}
      className="group flex items-center gap-4 p-3 rounded-[14px] transition-all duration-300 text-left w-full border bg-transparent border-transparent hover:border-white/5 hover:bg-gradient-to-r hover:from-transparent hover:via-[#FF2D55]/[0.02] hover:to-[#FF2D55]/10"
    >
      <div className="relative w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 shadow-md group-hover:shadow-lg transition-all duration-300 border border-white/10">
        <img
          src={cachedSrcUrl || result.thumbnail_url}
          alt={result.title}
          className="h-full w-full object-cover transform group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
          onLoad={() => {
            if (cachedSrcUrl && cachedSrcUrl.startsWith('http') && result.video_id) {
              cacheImageToDisk(result.video_id, cachedSrcUrl);
            }
          }}
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (!target.dataset.fallbackTried && result.video_id) {
              target.dataset.fallbackTried = 'true';
              target.src = `https://i.ytimg.com/vi/${result.video_id}/mqdefault.jpg`;
            } else {
              target.style.display = 'none';
            }
          }}
        />

        {/* Play overlay / EQ */}
        <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
          <div className="absolute inset-0 bg-black/40" />
          {isCurrent && isPlaying ? (
            <div className="relative flex items-end gap-[3px]">
              <div className="eq-bar animate-equalizer"   style={{ height: 6  }} />
              <div className="eq-bar animate-equalizer-2" style={{ height: 14 }} />
              <div className="eq-bar animate-equalizer-3" style={{ height: 10  }} />
            </div>
          ) : (
            <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-black/50 shadow-sm border border-white/10">
              <Play className="h-4 w-4 text-white ml-0.5" fill="currentColor" />
            </div>
          )}
        </div>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 pr-4">
        <p className={`truncate text-[15px] font-bold transition-colors duration-300
          ${isCurrent ? 'text-accent' : 'text-white group-hover:text-accent'}
        `}>
          {result.title}
        </p>
        <p className="mt-0.5 truncate text-[13px] font-semibold text-white/50 group-hover:text-white/70 transition-colors">
          {result.channel}
        </p>
        
        {(result.view_count !== undefined || result.published_date || (result as any).play_count) && (
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-white/30 group-hover:text-white/50 transition-colors">
            {(result as any).play_count !== undefined ? (
              <span className="text-accent">
                {(result as any).play_count} play{(result as any).play_count === 1 ? '' : 's'}
              </span>
            ) : (
              <>
                {result.view_count !== undefined && result.view_count !== null && (
                  <span>{formatViews(result.view_count)} views</span>
                )}
                {result.published_date && (
                  <span className="truncate">· {formatPublishedDate(result.published_date)}</span>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Duration */}
      <span className="flex-shrink-0 text-xs font-bold tabular-nums text-white/30 tracking-wider group-hover:text-white/60 transition-colors mr-2">
        {formatDuration(result.duration)}
      </span>

      {/* Song actions */}
      <div className="flex flex-shrink-0 items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
        <SongActions
          track={songMeta}
          showPlay={false} // Hidden since we have the play overlay now
          isCurrent={isCurrent}
        />
      </div>
    </motion.div>
  )
})
