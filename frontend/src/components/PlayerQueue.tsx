import { motion } from 'framer-motion'
import { Loader2, X } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import type { Track } from '@/stores/playerStore'

export function PlayerQueue() {
  const { queue, currentIndex, jumpToIndex, removeFromQueue, clearQueue, moveQueueItem } =
    usePlayerStore()

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.18 }}
      className="fixed bottom-[132px] right-3 z-[60] flex w-[calc(100vw-24px)] max-w-80 flex-col overflow-hidden rounded-lg border border-border-default bg-bg-elevated shadow-2xl md:bottom-[88px] md:right-4 md:w-72"
      style={{ maxHeight: 'calc(100vh - 180px)' }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle flex-none">
        <p className="text-sm font-semibold">Queue</p>
        <div className="flex items-center gap-3">
          <span className="text-2xs text-text-tertiary">{queue.length} track{queue.length !== 1 ? 's' : ''}</span>
          {queue.length > 0 && (
            <button onClick={clearQueue} className="rounded text-2xs text-text-tertiary transition-colors hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60">Clear</button>
          )}
        </div>
      </div>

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
      <button
        onClick={(e) => { e.stopPropagation(); onRemove() }}
        aria-label={`Remove ${track.title} from queue`}
        className="flex-shrink-0 rounded p-1 text-text-tertiary opacity-100 transition-all hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
        title="Remove from queue"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  )
}
