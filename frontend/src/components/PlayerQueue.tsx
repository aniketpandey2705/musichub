import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2, X, ListMusic, Trash2 } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { ConfirmDialog } from './ConfirmDialog'
import type { Track } from '@/stores/playerStore'
import { getProxyImageUrl } from '@/utils/image'
import { getRecommendations } from '@/api/search'

export function PlayerQueue() {
  const { 
    context, 
    userQueue, 
    activeTrack, 
    removeUserQueueItem, 
    removeContextTrack, 
    clearUserQueue, 
    clearQueue, 
    toggleQueue,
    addTracksToQueue,
    jumpTo
  } = usePlayerStore()
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isLoadingRadio, setIsLoadingRadio] = useState(false)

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
      {/* Modal overlay for mobile only. On desktop, queue is non-modal side panel */}
      <div 
        className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm md:hidden" 
        onClick={toggleQueue}
      />
      <motion.div
        initial={{ opacity: 0, x: '100%' }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: '100%' }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        className="fixed z-[61] top-0 right-0 flex flex-col overflow-hidden border-l border-glass-border bg-bg-sheet shadow-queue pt-8"
        style={{
          width: '100%',
          maxWidth: '380px',
          height: '100vh',
          paddingBottom: '72px', // Space for the mini-player
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-glass-border px-5 py-4 flex-none bg-bg-sheet">
          <div className="flex items-center gap-2.5">
            <ListMusic className="h-5 w-5 text-text-primary" />
            <p className="text-base font-bold text-text-primary tracking-tight">Next Up</p>
            <span className="ml-1 rounded-none bg-white/[0.08] px-2 py-0.5 text-[10px] font-bold text-text-secondary">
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
            {activeTrack && (
              <button
                onClick={async () => {
                  try {
                    setIsLoadingRadio(true)
                    const res = await getRecommendations(activeTrack.video_id, 11) // fetch enough to get 10 valid ones
                    if (res && res.tracks) {
                      // YTMusic watch playlist usually includes the current song itself, filter it out
                      const nextTracks = res.tracks.filter((t: any) => (t.id ?? t.video_id) !== activeTrack.video_id).slice(0, 10)
                      if (nextTracks.length > 0) {
                        addTracksToQueue(nextTracks.map((t: any) => ({
                          video_id: t.id ?? t.video_id,
                          title: t.title,
                          channel: t.channel ?? t.artist_name,
                          thumbnail_url: t.thumbnail_url,
                          duration: t.duration,
                        })))
                      }
                    }
                  } catch(e) {
                    console.error("Failed radio", e)
                  } finally {
                    setIsLoadingRadio(false)
                  }
                }}
                disabled={isLoadingRadio}
                className="rounded-full bg-accent/10 px-3 py-1.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors btn-press flex items-center gap-1.5"
              >
                {isLoadingRadio ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ListMusic className="h-3.5 w-3.5" />}
                Similar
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

        <div className="overflow-y-auto flex-1 py-2 sm:py-3 space-y-6 pb-8 no-scrollbar mask-image-vertical-fade-slight">
          {!hasItems ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6 opacity-60">
              <ListMusic className="h-12 w-12 text-text-tertiary mb-4 opacity-50" />
              <p className="text-sm font-bold text-white/80">Your queue is empty</p>
              <p className="text-xs text-white/40 mt-1.5">Add songs to see them here</p>
            </div>
          ) : (
            <>
              {/* Section 1: Now Playing */}
              {activeTrack && (
                <div className="space-y-2">
                  <h3 className="px-4 sm:px-5 py-1 text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">Now Playing</h3>
                  <QueueItem
                    track={activeTrack}
                    index={0}
                    isCurrent={true}
                  />
                </div>
              )}

              {/* Section 2: Next in Queue (User Queue) */}
              {userQueue.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-4 sm:px-5 py-1">
                    <h3 className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">Next in Queue</h3>
                    <button 
                      onClick={() => clearUserQueue()}
                      className="text-[10px] font-bold text-white/40 hover:text-white uppercase tracking-wider transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-0.5">
                    {userQueue.map((track, i) => (
                      <QueueItem
                        key={track.tempId}
                        track={track}
                        index={i}
                        isCurrent={false}
                        onRemove={() => removeUserQueueItem(i)}
                        onClick={() => jumpTo('userQueue', i)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Section 3: Next from Context */}
              {context.type !== 'none' && unplayedContext.length > 0 && (
                <div className="space-y-2">
                  <h3 className="px-4 sm:px-5 py-1 text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">
                    Next from {getContextLabel()}
                  </h3>
                  <div className="space-y-0.5">
                    {unplayedContext.map((track, i) => (
                      <QueueItem
                        key={track.tempId}
                        track={track}
                        index={i + (userQueue.length)}
                        isCurrent={false}
                        onRemove={() => removeContextTrack(track.tempId)}
                        onClick={() => jumpTo('context', i)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </>
  )
}

function QueueItem({ track, index, isCurrent, onRemove, onClick }: {
  track: Track; index: number; isCurrent: boolean; onRemove?: () => void; onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`
        group relative flex w-full items-center gap-3 sm:gap-4 px-4 sm:px-5 py-2 text-left rounded-none
        transition-all duration-300 btn-press cursor-pointer
        ${isCurrent ? 'bg-white/[0.08] shadow-lg border-y border-white/[0.05]' : 'hover:bg-white/[0.05] border-y border-transparent'}
      `}
    >
      {isCurrent && (
        <div className="absolute inset-0 bg-accent/5 rounded-none pointer-events-none" />
      )}
      
      {/* Playing indicator or index */}
      <div className="w-5 sm:w-6 flex-shrink-0 text-center flex justify-center z-10">
        {track.status === 'loading' ? (
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
        ) : isCurrent ? (
          <div className="flex items-end gap-[2.5px] h-3.5">
            <div className="eq-bar bg-accent animate-equalizer !w-[2.5px] rounded-t-sm" style={{ height: '14px' }} />
            <div className="eq-bar bg-accent animate-equalizer-2 !w-[2.5px] rounded-t-sm" style={{ height: '14px' }} />
            <div className="eq-bar bg-accent animate-equalizer-3 !w-[2.5px] rounded-t-sm" style={{ height: '14px' }} />
          </div>
        ) : (
          <span className="text-[11px] font-bold text-white/30 group-hover:text-white/60 transition-colors">
            {index + 1}
          </span>
        )}
      </div>
      
      {/* Thumbnail */}
      <div className="flex-shrink-0 h-10 w-10 sm:h-12 sm:w-12 rounded-none overflow-hidden bg-black/40 shadow-subtle border border-white/10 z-10">
        <img src={getProxyImageUrl(track.thumbnail_url)} alt="" className="w-full h-full object-cover"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (!target.dataset.fallbackTried && track.video_id) {
              target.dataset.fallbackTried = 'true';
              target.src = `https://i.ytimg.com/vi/${track.video_id}/hqdefault.jpg`;
            } else {
              target.style.display = 'none';
            }
          }} />
      </div>
      
      {/* Track info */}
      <div className="flex-1 min-w-0 py-1 z-10">
        <p className={`text-sm sm:text-[15px] font-bold truncate leading-tight ${isCurrent ? 'text-accent drop-shadow-sm' : 'text-white'}`}>
          {track.title}
        </p>
        <p className={`text-xs font-medium truncate mt-1 ${isCurrent ? 'text-white/70' : 'text-white/50'}`}>
          {track.status === 'loading' ? 'Preparing…' : track.status === 'error' ? 'Failed' : track.channel.replace(/([a-z])([A-Z])/g, '$1, $2')}
        </p>
      </div>

      {/* Duration & Actions */}
      <div className="flex items-center gap-2 pr-1 z-10">
        <span className={`text-[11px] font-semibold tabular-nums sm:group-hover:hidden ${isCurrent ? 'text-accent/80' : 'text-white/30'}`}>
          {formatDuration(track.duration)}
        </span>
        {onRemove && (
          <div className="hidden sm:flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={(e) => { e.stopPropagation(); onRemove() }}
              aria-label={`Remove ${track.title} from queue`}
              title="Remove from queue"
              className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-none bg-black/40 border border-white/10 text-white/50 hover:bg-danger hover:text-white hover:border-danger/50 transition-all btn-press shadow-sm"
            >
              <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
