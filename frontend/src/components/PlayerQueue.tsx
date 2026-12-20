import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ChevronUp, ChevronDown } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { ConfirmDialog } from './ConfirmDialog'
import type { Track } from '@/stores/playerStore'
import { getProxyImageUrl } from '@/utils/image'
import { getRecommendations } from '@/api/search'
import { playUiSound } from '@/utils/soundEffects'

export function PlayerQueue() {
  const {
    context,
    userQueue,
    history,
    activeTrack,
    isFullPlayerOpen,
    shuffle,
    repeat,
    autoplay,
    isLoadingAutoplay,
    removeUserQueueItem,
    moveUserQueueItem,
    removeContextTrack,
    moveContextTrack,
    playFromHistory,
    clearUserQueue,
    clearQueue,
    toggleQueue,
    toggleShuffle,
    cycleRepeat,
    toggleAutoplay,
    addTracksToQueue,
    jumpTo,
  } = usePlayerStore()

  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isLoadingRadio, setIsLoadingRadio] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  const unplayedContext = context.tracks.slice(context.index + 1)
  const hasItems = !!activeTrack || userQueue.length > 0 || unplayedContext.length > 0
  const totalUpcoming = userQueue.length + unplayedContext.length

  const getContextLabel = () => {
    switch (context.type) {
      case 'playlist':
        return 'Playlist'
      case 'liked':
        return 'Liked Songs'
      case 'album':
        return 'Album'
      case 'artist':
        return 'Artist'
      case 'search':
        return 'Search'
      default:
        return 'Queue'
    }
  }

  const handleAddSimilar = async () => {
    if (!activeTrack || isLoadingRadio) return
    try {
      setIsLoadingRadio(true)
      const res = await getRecommendations(activeTrack.video_id, 11)
      if (res?.tracks) {
        const nextTracks = res.tracks
          .filter((t: any) => (t.id ?? t.video_id) !== activeTrack.video_id)
          .slice(0, 10)
        if (nextTracks.length > 0) {
          addTracksToQueue(
            nextTracks.map((t: any) => ({
              video_id: t.id ?? t.video_id,
              title: t.title,
              channel: t.channel ?? t.artist_name,
              thumbnail_url: t.thumbnail_url,
              duration: t.duration,
            }))
          )
        }
      }
    } catch (e) {
      console.error('Failed radio', e)
    } finally {
      setIsLoadingRadio(false)
    }
  }

  return (
    <>
      {/* Transparent Click-Outside Backdrop */}
      <div className="fixed inset-0 z-[60] bg-transparent" onClick={toggleQueue} />

      {/* Clean Minimal Queue Drawer */}
      <motion.aside
        initial={{ opacity: 0, x: 24, scale: 0.985 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 24, scale: 0.985 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed z-[61] right-0 md:right-4 top-0 md:top-10 flex flex-col overflow-hidden md:rounded-2xl bg-[#0B0B0E]/92 backdrop-blur-2xl border border-white/[0.08] shadow-[0_24px_80px_rgba(0,0,0,0.75)] ${
          isFullPlayerOpen ? 'bottom-0 md:bottom-4' : 'bottom-0 md:bottom-[86px]'
        }`}
        style={{ width: '100%', maxWidth: '380px' }}
        aria-label="Playback queue"
      >
        {/* Top Header */}
        <div className="flex-none px-5 pt-5 pb-4 border-b border-white/[0.07]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">Up Next</h2>
              <span className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[11px] font-semibold text-white/55 tabular-nums">
                {totalUpcoming}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {activeTrack && (
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={handleAddSimilar}
                  disabled={isLoadingRadio}
                  className="h-7 px-2.5 rounded-lg text-xs font-medium text-white/65 hover:text-white hover:bg-white/[0.07] transition-colors disabled:opacity-45"
                  title="Add 10 similar tracks"
                >
                  {isLoadingRadio ? 'Adding...' : 'Add Similar'}
                </motion.button>
              )}

              {hasItems && (
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setIsConfirmOpen(true)}
                  className="h-7 px-2.5 rounded-lg text-xs font-medium text-white/45 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  aria-label="Clear queue"
                  title="Clear queue"
                >
                  Clear
                </motion.button>
              )}

              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  playUiSound('close')
                  toggleQueue()
                }}
                className="flex items-center justify-center h-7 w-7 rounded-lg text-white/55 hover:text-white hover:bg-white/[0.08] transition-colors"
                aria-label="Close queue"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>
          </div>

          {/* Minimal Segmented Playback Controls */}
          <div className="grid grid-cols-3 gap-1 p-1 mt-3.5 rounded-xl bg-white/[0.04] border border-white/[0.07]">
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playUiSound(shuffle ? 'toggleOff' : 'toggleOn')
                toggleShuffle()
              }}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                shuffle
                  ? 'bg-white text-accent shadow-sm'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              Shuffle
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playUiSound(repeat === 'all' ? 'toggleOff' : 'toggleOn')
                cycleRepeat()
              }}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                repeat !== 'none'
                  ? 'bg-white text-accent shadow-sm'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              {repeat === 'none' ? 'Repeat' : repeat === 'all' ? 'Repeat All' : 'Repeat One'}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playUiSound(autoplay ? 'toggleOff' : 'toggleOn')
                toggleAutoplay()
              }}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                autoplay
                  ? 'bg-white text-accent shadow-sm'
                  : 'text-white/55 hover:text-white'
              }`}
              title="Autoplay similar songs when queue ends"
            >
              {isLoadingAutoplay ? 'Loading...' : 'Autoplay'}
            </motion.button>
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

        {/* Scrollable Queue Body */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5 no-scrollbar">
          {!hasItems ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
              <p className="text-sm font-semibold text-white/80">Nothing in queue</p>
              <p className="text-xs text-white/40 mt-1">
                Play a track or add similar songs to start listening.
              </p>
            </div>
          ) : (
            <>
              {/* Now Playing Card */}
              {activeTrack && (
                <div>
                  <div className="px-1.5 mb-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
                      Now Playing
                    </span>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.07]">
                    <div className="relative h-11 w-11 flex-shrink-0 rounded-lg overflow-hidden bg-black border border-white/10">
                      <img
                        src={getProxyImageUrl(activeTrack.thumbnail_url)}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{activeTrack.title}</p>
                      <p className="text-xs text-white/50 truncate mt-0.5">
                        {activeTrack.channel}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-white/45 tabular-nums pr-1">
                      {formatDuration(activeTrack.duration)}
                    </span>
                  </div>
                </div>
              )}

              {/* Empty Upcoming Hint */}
              {totalUpcoming === 0 && activeTrack && (
                <div className="px-2 py-6 text-center space-y-2.5">
                  <p className="text-xs text-white/40">No upcoming tracks queued</p>
                  <button
                    onClick={handleAddSimilar}
                    disabled={isLoadingRadio}
                    className="px-3.5 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition-colors disabled:opacity-45"
                  >
                    {isLoadingRadio ? 'Finding tracks...' : 'Add Similar Tracks'}
                  </button>
                </div>
              )}

              {/* User Queue */}
              {userQueue.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                      Next in Queue
                    </span>
                    <button
                      onClick={() => clearUserQueue()}
                      className="text-[10px] font-semibold text-white/40 hover:text-white uppercase tracking-wider transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-0.5">
                    <AnimatePresence initial={false}>
                      {userQueue.map((track, i) => (
                        <QueueItem
                          key={track.tempId}
                          track={track}
                          index={i}
                          canMoveUp={i > 0}
                          canMoveDown={i < userQueue.length - 1}
                          onMoveUp={() => moveUserQueueItem(i, i - 1)}
                          onMoveDown={() => moveUserQueueItem(i, i + 1)}
                          onRemove={() => removeUserQueueItem(i)}
                          onClick={() => jumpTo('userQueue', i)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* Context Queue */}
              {context.type !== 'none' && unplayedContext.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                      Next from {getContextLabel()}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <AnimatePresence initial={false}>
                      {unplayedContext.map((track, i) => (
                        <QueueItem
                          key={track.tempId}
                          track={track}
                          index={i + userQueue.length}
                          canMoveUp={i > 0}
                          canMoveDown={i < unplayedContext.length - 1}
                          onMoveUp={() => moveContextTrack(i, i - 1)}
                          onMoveDown={() => moveContextTrack(i, i + 1)}
                          onRemove={() => removeContextTrack(track.tempId)}
                          onClick={() => jumpTo('context', i)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Session History */}
          {history.length > 0 && (
            <div className="pt-3 border-t border-white/[0.07]">
              <button
                onClick={() => setShowHistory((v) => !v)}
                className="flex items-center justify-between w-full px-1.5 py-1 text-[10px] font-semibold text-white/45 hover:text-white/80 uppercase tracking-[0.14em] transition-colors"
              >
                <span>Played Earlier ({history.length})</span>
                <span>{showHistory ? 'Hide' : 'Show'}</span>
              </button>
              <AnimatePresence initial={false}>
                {showHistory && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-0.5 mt-1.5 overflow-hidden"
                  >
                    {[...history]
                      .reverse()
                      .slice(0, 15)
                      .map((track, revIdx) => {
                        const originalIdx = history.length - 1 - revIdx
                        return (
                          <QueueItem
                            key={`hist-${track.tempId}-${originalIdx}`}
                            track={track}
                            index={revIdx}
                            onClick={() => playFromHistory(originalIdx)}
                          />
                        )
                      })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </motion.aside>
    </>
  )
}

function QueueItem({
  track,
  index,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onRemove,
  onClick,
}: {
  track: Track
  index: number
  canMoveUp?: boolean
  canMoveDown?: boolean
  onMoveUp?: () => void
  onMoveDown?: () => void
  onRemove?: () => void
  onClick?: () => void
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      onClick={onClick}
      className="group flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/[0.05] transition-colors cursor-pointer"
    >
      <span className="w-5 text-center text-[11px] font-medium text-white/30 group-hover:text-white/60 tabular-nums">
        {index + 1}
      </span>

      <div className="flex-shrink-0 h-10 w-10 rounded-lg overflow-hidden bg-black border border-white/10">
        <img
          src={getProxyImageUrl(track.thumbnail_url)}
          alt=""
          className="w-full h-full object-cover"
          onError={(e) => {
            const target = e.target as HTMLImageElement
            if (!target.dataset.fallbackTried && track.video_id) {
              target.dataset.fallbackTried = 'true'
              target.src = `https://i.ytimg.com/vi/${track.video_id}/hqdefault.jpg`
            } else {
              target.style.display = 'none'
            }
          }}
        />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white truncate leading-tight">
          {track.title}
        </p>
        <p className="text-xs text-white/45 truncate mt-0.5">{track.channel}</p>
      </div>

      <div className="flex items-center gap-1 flex-shrink-0">
        <span className="text-[11px] font-medium text-white/35 tabular-nums group-hover:hidden">
          {formatDuration(track.duration)}
        </span>

        {(onRemove || onMoveUp || onMoveDown) && (
          <div
            className="flex sm:hidden sm:group-hover:flex items-center gap-0.5"
            onClick={(e) => e.stopPropagation()}
          >
            {canMoveUp && onMoveUp && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onMoveUp()
                }}
                aria-label={`Move ${track.title} up`}
                title="Move up"
                className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
            )}
            {canMoveDown && onMoveDown && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onMoveDown()
                }}
                aria-label={`Move ${track.title} down`}
                title="Move down"
                className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            )}
            {onRemove && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onRemove()
                }}
                aria-label={`Remove ${track.title} from queue`}
                title="Remove from queue"
                className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-red-500/15 text-white/50 hover:text-red-400 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  )
}
