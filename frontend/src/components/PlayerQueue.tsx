import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2, X, ListMusic, Trash2 } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { ConfirmDialog } from './ConfirmDialog'
import type { Track } from '@/stores/playerStore'
import { getProxyImageUrl } from '@/utils/image'

export function PlayerQueue() {
  const { 
    context, 
    userQueue, 
    activeTrack, 
    removeUserQueueItem, 
    removeContextTrack, 
    clearUserQueue, 
    clearQueue, 
    toggleQueue 
  } = usePlayerStore()
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const unplayedContext = context.tracks.slice(context.index + 1)
  const hasItems = !!activeTrack || userQueue.length > 0 || unplayedContext.length > 0

  const getContextLabel = () => {
    switch (context.type) {
      case 'playlist': return 'Playlist'
      case 'liked': return 'Liked Songs'
      case 'album': return 'Album'
      case 'artist': return 'Artist'
      case 'search': return 'Search'
      default: return 'Queue'
    }
  }

  return (
    <>
      <div 
        className="fixed inset-0 z-[60] bg-black/20 backdrop-blur-sm md:bg-transparent md:backdrop-blur-none" 
        onClick={toggleQueue}
      />
      <motion.div
        initial={{ opacity: 0, x: 20, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
        exit={{ opacity: 0, x: 20, y: 20, scale: 0.95 }}
        transition={{ duration: 0.2, type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed z-[61] bottom-[84px] right-2 md:bottom-[90px] md:right-6 flex flex-col overflow-hidden"
        style={{
          width: 'calc(100vw - 16px)',
          maxWidth: '380px',
          height: 'calc(100vh - 120px)',
          maxHeight: '560px',
          borderRadius: '24px',
          background: 'rgba(18, 18, 26, 0.85)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(30px)',
          WebkitBackdropFilter: 'blur(30px)'
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-glass-border px-5 py-4 flex-none bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <ListMusic className="h-5 w-5 text-text-primary" />
            <p className="text-base font-bold text-text-primary tracking-tight">Next Up</p>
            <span className="ml-1 rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-bold text-text-secondary">
              {(activeTrack ? 1 : 0) + userQueue.length + unplayedContext.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {hasItems && (
              <button
                onClick={() => setIsConfirmOpen(true)}
                className="circle-btn !w-8 !h-8 text-text-tertiary hover:text-danger hover:bg-danger/10"
                aria-label="Clear queue"
                title="Clear queue"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={toggleQueue}
              className="circle-btn !w-8 !h-8 text-text-tertiary hover:text-text-primary"
              aria-label="Close queue"
            >
              <X className="h-4 w-4" />
            </button>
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

        <div className="overflow-y-auto flex-1 p-2 space-y-4 pb-6">
          {!hasItems ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6 opacity-60">
              <ListMusic className="h-12 w-12 text-text-tertiary mb-3" />
              <p className="text-sm font-bold text-text-primary">Your queue is empty</p>
              <p className="text-xs text-text-tertiary mt-1">Add songs to see them here</p>
            </div>
          ) : (
            <>
              {/* Section 1: Now Playing */}
              {activeTrack && (
                <div className="space-y-1">
                  <h3 className="px-3 py-1 text-xs font-bold text-text-tertiary uppercase tracking-wider">Now Playing</h3>
                  <QueueItem
                    track={activeTrack}
                    index={0}
                    isCurrent={true}
                  />
                </div>
              )}

              {/* Section 2: Next in Queue (User Queue) */}
              {userQueue.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-3 py-1">
                    <h3 className="text-xs font-bold text-text-tertiary uppercase tracking-wider">Next in Queue</h3>
                    <button 
                      onClick={() => clearUserQueue()}
                      className="text-[10px] font-bold text-text-tertiary hover:text-text-primary uppercase"
                    >
                      Clear
                    </button>
                  </div>
                  {userQueue.map((track, i) => (
                    <QueueItem
                      key={track.tempId}
                      track={track}
                      index={i}
                      isCurrent={false}
                      onRemove={() => removeUserQueueItem(i)}
                    />
                  ))}
                </div>
              )}

              {/* Section 3: Next from Context */}
              {context.type !== 'none' && unplayedContext.length > 0 && (
                <div className="space-y-1">
                  <h3 className="px-3 py-1 text-xs font-bold text-text-tertiary uppercase tracking-wider">
                    Next from {getContextLabel()}
                  </h3>
                  {unplayedContext.map((track, i) => (
                    <QueueItem
                      key={track.tempId}
                      track={track}
                      index={i + (userQueue.length)}
                      isCurrent={false}
                      onRemove={() => removeContextTrack(track.tempId)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </>
  )
}

function QueueItem({ track, index, isCurrent, onRemove }: {
  track: Track; index: number; isCurrent: boolean; onRemove?: () => void;
}) {
  return (
    <div
      className={`
        group flex w-full items-center gap-3 px-3 py-2 text-left rounded-xl
        transition-all btn-press
        ${isCurrent ? 'bg-white/[0.08] shadow-subtle' : 'hover:bg-white/[0.04]'}
      `}
    >
      {/* Playing indicator or index */}
      <div className="w-5 flex-shrink-0 text-center flex justify-center">
        {track.status === 'loading' ? (
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
        ) : isCurrent ? (
          <div className="flex items-end gap-[2px] h-3">
            <div className="eq-bar animate-equalizer !w-[2px]" style={{ height: '4px' }} />
            <div className="eq-bar animate-equalizer-2 !w-[2px]" style={{ height: '8px' }} />
            <div className="eq-bar animate-equalizer-3 !w-[2px]" style={{ height: '6px' }} />
          </div>
        ) : (
          <span className="text-[10px] font-bold text-text-tertiary group-hover:text-text-primary">
            {index + 1}
          </span>
        )}
      </div>
      
      {/* Thumbnail */}
      <div className="flex-shrink-0 h-10 w-10 rounded-lg overflow-hidden border border-glass-border bg-black/40 shadow-subtle">
        <img src={getProxyImageUrl(track.thumbnail_url)} alt="" className="w-full h-full object-cover"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }} />
      </div>
      
      {/* Track info */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-bold truncate ${isCurrent ? 'text-accent' : 'text-text-primary'}`}>
          {track.title}
        </p>
        <p className="text-xs font-medium text-text-tertiary truncate mt-0.5">
          {track.status === 'loading' ? 'Preparing…' : track.status === 'error' ? 'Failed' : track.channel}
        </p>
      </div>

      {/* Duration & Actions */}
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-semibold text-text-tertiary tabular-nums sm:group-hover:hidden">
          {formatDuration(track.duration)}
        </span>
        {onRemove && (
          <div className="hidden sm:flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={(e) => { e.stopPropagation(); onRemove() }}
              aria-label={`Remove ${track.title} from queue`}
              title="Remove from queue"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/40 border border-glass-border text-text-secondary hover:bg-danger/20 hover:text-danger hover:border-danger/30 transition-all btn-press"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
