import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Rnd } from 'react-rnd'
import { Loader2, X, GripHorizontal } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { SongActions } from '@/components/SongActions'
import { ConfirmDialog } from './ConfirmDialog'
import type { Track } from '@/stores/playerStore'

export function PlayerQueue() {
  const { queue, currentIndex, jumpToIndex, removeFromQueue, clearQueue, moveQueueItem } =
    usePlayerStore()
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [windowSize, setWindowSize] = useState({ w: window.innerWidth, h: window.innerHeight })

  useEffect(() => {
    const handleResize = () => setWindowSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const defaultWidth  = Math.min(windowSize.w * 0.9, 400)
  const defaultHeight = Math.min(windowSize.h - 180, 420)
  const defaultX      = windowSize.w - defaultWidth - (windowSize.w < 768 ? 12 : 16)
  const defaultY      = windowSize.h - defaultHeight - (windowSize.w < 768 ? 140 : 96)

  return (
    <Rnd
      default={{ x: defaultX, y: defaultY, width: defaultWidth, height: defaultHeight }}
      minWidth={300}
      minHeight={220}
      bounds="window"
      dragHandleClassName="queue-drag-handle"
      className="z-[60]"
      style={{ position: 'fixed' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18 }}
        className="flex h-full w-full flex-col overflow-hidden rounded-nb-xl border-4 border-nb-black bg-nb-white shadow-nb-lg"
      >
        {/* Header */}
        <div className="queue-drag-handle flex items-center justify-between border-b-4 border-nb-black px-4 py-3 flex-none cursor-grab active:cursor-grabbing bg-nb-white">
          <div className="flex items-center gap-2">
            <GripHorizontal className="h-5 w-5 text-nb-black" />
            <p className="text-sm font-extrabold select-none text-nb-black">Queue</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-nb-black">{queue.length} track{queue.length !== 1 ? 's' : ''}</span>
            {queue.length > 0 && (
              <button
                onClick={() => setIsConfirmOpen(true)}
                className="rounded-nb border-3 border-nb-black px-2 py-0.5 text-xs font-bold text-nb-black transition-all hover:bg-nb-black hover:text-nb-white focus:outline-none btn-press"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <ConfirmDialog
          isOpen={isConfirmOpen}
          title="Clear queue"
          description="Are you sure you want to clear your current playback queue?"
          confirmText="Clear Queue"
          onConfirm={() => { clearQueue(); setIsConfirmOpen(false) }}
          onCancel={() => setIsConfirmOpen(false)}
        />

        <div className="overflow-y-auto flex-1">
          {queue.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-bold text-nb-black">Queue is empty</p>
            </div>
          ) : (
            <div className="divide-y-3 divide-nb-black">
              {queue.map((track, i) => (
                <QueueItem
                  key={track.tempId}
                  track={track}
                  index={i}
                  isCurrent={i === currentIndex}
                  onPlay={() => jumpToIndex(i)}
                  onRemove={() => removeFromQueue(i)}
                  onMove={(from) => moveQueueItem(from, i)}
                />
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </Rnd>
  )
}

function QueueItem({ track, index, isCurrent, onPlay, onRemove, onMove }: {
  track: Track; index: number; isCurrent: boolean; onPlay: () => void; onRemove: () => void; onMove: (to: number) => void
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      className={`
        group flex w-full items-center gap-2.5 px-3 py-2.5 text-left
        transition-colors cursor-pointer border-l-8 border-transparent
        focus:outline-none focus-visible:ring-2 focus-visible:ring-accent
        ${isCurrent ? 'bg-accent text-nb-white border-l-nb-black' : 'hover:border-l-nb-black text-nb-black hover:bg-nb-white'}
      `}
      onClick={onPlay}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', String(index))}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => onMove(Number(e.dataTransfer.getData('text/plain')))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPlay() }
      }}
      aria-label={`Play ${track.title}`}
    >
      <div className="w-6 flex-shrink-0 text-center">
        {track.status === 'loading' ? (
          <Loader2 className="mx-auto h-4 w-4 animate-spin" />
        ) : (
          <span className={`text-xs font-bold tabular-nums ${isCurrent ? 'text-nb-white' : 'text-nb-black'}`}>
            {isCurrent ? '▶' : index + 1}
          </span>
        )}
      </div>
      <div className="flex-shrink-0 h-10 w-10 rounded-nb overflow-hidden border-3 border-nb-black shadow-nb">
        <img src={track.thumbnail_url} alt="" className="w-full h-full object-cover"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-bold truncate ${isCurrent ? 'text-nb-white' : 'text-nb-black'}`}>{track.title}</p>
        <p className={`text-xs font-bold truncate ${isCurrent ? 'text-nb-white' : 'text-nb-black'}`}>
          {track.status === 'loading' ? 'Preparing…' : track.status === 'error' ? 'Failed' : formatDuration(track.duration)}
        </p>
      </div>
      <div className="flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100" onClick={(e) => e.stopPropagation()}>
        <SongActions
          track={track}
          showPlay={false}
          showQueue={false}
          showLike={true}
          showPlaylist={true}
          showDownload={true}
          isCurrent={isCurrent}
          iconOnly={true}
        />
        <button
          onClick={(e) => { e.stopPropagation(); onRemove() }}
          aria-label={`Remove ${track.title} from queue`}
          className={`flex h-8 w-8 items-center justify-center rounded-nb border-3 border-nb-black transition-all btn-press focus:outline-none ${isCurrent ? 'text-nb-white border-nb-white hover:bg-nb-white hover:text-nb-black' : 'text-nb-black hover:bg-nb-black hover:text-nb-white'}`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
