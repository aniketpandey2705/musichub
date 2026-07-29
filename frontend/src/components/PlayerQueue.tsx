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

  const defaultWidth = Math.min(windowSize.w * 0.9, 384)
  const defaultHeight = Math.min(windowSize.h - 180, 400)
  // Position it near bottom right initially
  const defaultX = windowSize.w - defaultWidth - (windowSize.w < 768 ? 12 : 16)
  const defaultY = windowSize.h - defaultHeight - (windowSize.w < 768 ? 132 : 88)

  return (
    <Rnd
      default={{
        x: defaultX,
        y: defaultY,
        width: defaultWidth,
        height: defaultHeight,
      }}
      minWidth={280}
      minHeight={200}
      bounds="window"
      dragHandleClassName="queue-drag-handle"
      className="z-[60]"
      style={{ position: 'fixed' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.18 }}
        className="flex h-full w-full flex-col overflow-hidden rounded-lg border border-border-default bg-bg-elevated shadow-2xl"
      >
        <div 
          className="queue-drag-handle flex items-center justify-between px-4 py-3 border-b border-border-subtle flex-none cursor-grab active:cursor-grabbing bg-bg-surface/50 hover:bg-bg-surface transition-colors"
        >
        <div className="flex items-center gap-2">
          <GripHorizontal className="h-4 w-4 text-text-tertiary" />
          <p className="text-sm font-semibold select-none">Queue</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-2xs text-text-tertiary">{queue.length} track{queue.length !== 1 ? 's' : ''}</span>
          {queue.length > 0 && (
            <button onClick={() => setIsConfirmOpen(true)} className="rounded text-2xs text-text-tertiary transition-colors hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60">Clear</button>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Clear queue"
        description="Are you sure you want to clear your current playback queue?"
        confirmText="Clear Queue"
        onConfirm={() => {
          clearQueue()
          setIsConfirmOpen(false)
        }}
        onCancel={() => setIsConfirmOpen(false)}
      />

      <div className="overflow-y-auto flex-1">
        {queue.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-xs text-text-tertiary">Queue is empty</p>
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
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
  const statusColor =
    track.status === 'error' ? 'text-danger' :
    track.status === 'loading' ? 'text-text-tertiary' :
    isCurrent ? 'text-accent' : 'text-text-tertiary'

  return (
    <div
      role="button"
      tabIndex={0}
      className={`group flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
        isCurrent ? 'bg-bg-surface' : 'hover:bg-bg-surface'
      }`}
      onClick={onPlay}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', String(index))}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => onMove(Number(e.dataTransfer.getData('text/plain')))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onPlay()
        }
      }}
      aria-label={`Play ${track.title}`}
    >
      <div className="w-5 flex-shrink-0 text-center">
        {track.status === 'loading' ? (
          <Loader2 className="mx-auto h-3 w-3 animate-spin text-text-tertiary" />
        ) : (
          <span className={`text-2xs tabular-nums ${statusColor}`}>{isCurrent ? 'Playing' : index + 1}</span>
        )}
      </div>
      <div className="flex-shrink-0 w-8 h-8 rounded overflow-hidden bg-bg-overlay">
        <img src={track.thumbnail_url} alt="" className="w-full h-full object-cover"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-xs font-medium truncate ${isCurrent ? 'text-accent' : 'text-text-primary'}`}>{track.title}</p>
        <p className="text-2xs text-text-tertiary truncate">
          {track.status === 'loading' ? 'Preparing…' :
           track.status === 'error' ? 'Failed' :
           formatDuration(track.duration)}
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
          className="flex min-h-8 min-w-8 items-center justify-center rounded p-1 text-text-tertiary transition-all hover:bg-bg-overlay hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          title="Remove from queue"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
