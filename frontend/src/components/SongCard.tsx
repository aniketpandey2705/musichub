import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Download, Heart, ListMusic, ListPlus, Play } from 'lucide-react'
import type { SearchResult } from '@/types'
import { formatDuration, formatPublishedDate, formatViews } from '@/utils/format'
import { useDownloadStore } from '@/stores/downloadStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

interface SongCardProps {
  result: SearchResult
  index: number
}

export function SongCard({ result, index }: SongCardProps) {
  const { openModal } = useDownloadStore()
  const { playTrack, addToQueue } = usePlayerStore()
  const { toggleFavorite, isFavorite, playlists, addToPlaylist } = useLibraryStore()
  const liked = isFavorite(result.video_id)
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const playlistRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!playlistOpen) return
    const handler = (e: MouseEvent) => {
      if (playlistRef.current && !playlistRef.current.contains(e.target as Node)) {
        setPlaylistOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [playlistOpen])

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
      className="group flex items-center gap-3 border-b border-border-subtle px-4 py-2.5 transition-colors last:border-b-0 hover:bg-bg-surface focus-within:bg-bg-surface"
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
        <p className="truncate text-sm font-medium leading-tight text-text-primary">{result.title}</p>
        <p className="mt-0.5 truncate text-xs text-text-secondary">{result.channel}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-2">
          {result.view_count !== null && <span className="text-2xs text-text-tertiary">{formatViews(result.view_count)} views</span>}
          {result.published_date && <span className="truncate text-2xs text-text-tertiary">&middot; {formatPublishedDate(result.published_date)}</span>}
        </div>
      </div>

      <span className="hidden flex-shrink-0 text-xs tabular-nums text-text-tertiary sm:inline">
        {formatDuration(result.duration)}
      </span>

      <div className="flex flex-shrink-0 items-center gap-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <button
          id={`play-${result.video_id}`}
          onClick={() => playTrack(songMeta)}
          aria-label={`Play ${result.title}`}
          title="Play"
          className="flex min-h-8 items-center gap-1 rounded border border-border-default bg-bg-overlay px-2 py-1.5 text-xs font-medium text-text-secondary transition-all hover:border-text-primary hover:bg-bg-elevated hover:text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span className="hidden sm:inline">Play</span>
        </button>
        <button
          type="button"
          onClick={() => addToQueue(songMeta)}
          aria-label={`Add ${result.title} to queue`}
          title="Add to queue"
          className="flex min-h-8 min-w-8 items-center justify-center rounded border border-border-default bg-bg-overlay text-text-secondary transition-all hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <ListPlus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => toggleFavorite(result)}
          aria-label={liked ? `Unlike ${result.title}` : `Like ${result.title}`}
          title={liked ? 'Unlike' : 'Like'}
          className={`flex min-h-8 min-w-8 items-center justify-center rounded border border-border-default bg-bg-overlay transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
            liked ? 'text-accent' : 'text-text-secondary hover:text-accent'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
        </button>
        {playlists.length > 0 && (
          <div ref={playlistRef} className="relative">
            <button
              type="button"
              onClick={() => setPlaylistOpen((v) => !v)}
              aria-label={`Add ${result.title} to playlist`}
              title="Add to playlist"
              className={`flex min-h-8 min-w-8 items-center justify-center rounded border border-border-default bg-bg-overlay text-text-secondary transition-all hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${playlistOpen ? 'border-accent bg-accent-muted text-accent' : ''}`}
            >
              <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {playlistOpen && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.13 }}
                className="absolute right-0 top-full z-50 mt-1 min-w-[140px] overflow-hidden rounded-md border border-border-default bg-bg-elevated shadow-elevated"
                role="listbox"
                aria-label="Select playlist"
              >
                <p className="border-b border-border-subtle px-3 py-1.5 text-2xs font-semibold uppercase tracking-wider text-text-tertiary">
                  Add to playlist
                </p>
                {playlists.map((playlist) => (
                  <button
                    key={playlist.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => {
                      addToPlaylist(playlist.id, result)
                      setPlaylistOpen(false)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-text-secondary transition-colors hover:bg-bg-surface hover:text-text-primary focus:outline-none"
                  >
                    <span className="truncate">{playlist.name}</span>
                    <span className="ml-auto flex-shrink-0 text-2xs text-text-tertiary">{playlist.tracks.length}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </div>
        )}
        <button
          id={`download-${result.video_id}`}
          onClick={() => openModal(songMeta)}
          aria-label={`Download ${result.title}`}
          title="Download"
          className="flex min-h-8 items-center gap-1 rounded border border-border-default bg-bg-overlay px-2 py-1.5 text-xs font-medium text-text-secondary transition-all hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Save</span>
        </button>
      </div>
    </motion.div>
  )
}
