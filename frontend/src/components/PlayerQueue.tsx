import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Loader2,
  X,
  ListMusic,
  Trash2,
  Infinity as InfinityIcon,
  Shuffle,
  Repeat,
  Repeat1,
  ChevronUp,
  ChevronDown,
  History,
  Sparkles,
} from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { ConfirmDialog } from './ConfirmDialog'
import type { Track } from '@/stores/playerStore'
import { getProxyImageUrl } from '@/utils/image'
import { getRecommendations } from '@/api/search'
import { getLensDisplacementMap } from './LiquidGlassButton'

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
  const lensMap = getLensDisplacementMap(390, 600, 16)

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
      {/* Transparent Click-Outside Backdrop (no full-screen blur) */}
      <div
        className="fixed inset-0 z-[60] bg-transparent"
        onClick={toggleQueue}
      />

      {/* Floating Liquid Glass Queue Drawer */}
      <motion.aside
        initial={{ opacity: 0, filter: 'blur(16px)', x: 24, scale: 0.98 }}
        animate={{ opacity: 1, filter: 'blur(0px)', x: 0, scale: 1 }}
        exit={{ opacity: 0, filter: 'blur(16px)', x: 24, scale: 0.98 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed z-[61] right-0 md:right-4 top-0 md:top-10 flex flex-col overflow-hidden md:rounded-2xl ${
          isFullPlayerOpen ? 'bottom-0 md:bottom-4' : 'bottom-0 md:bottom-[86px]'
        }`}
        style={{
          width: '100%',
          maxWidth: '390px',
          backdropFilter: 'blur(22px) saturate(200%) brightness(1.12)',
          WebkitBackdropFilter: 'blur(22px) saturate(200%) brightness(1.12)',
          background: 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 55%, rgba(255,255,255,0.08) 100%)',
          border: '1px solid rgba(255,255,255,0.22)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.55), inset 0 1.5px 1px rgba(255,255,255,0.36)',
        }}
        aria-label="Playback queue"
      >
        {/* Top Header */}
        <div className="flex-none px-5 pt-5 pb-3.5 border-b border-white/[0.08]">
          <div className="flex items-center justify-between">
            <div>
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-accent">
                QUEUE
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <h2 className="text-lg font-extrabold text-white tracking-tight">Up Next</h2>
                <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-[11px] font-bold text-white/65 tabular-nums">
                  {totalUpcoming}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {activeTrack && (
                <button
                  onClick={handleAddSimilar}
                  disabled={isLoadingRadio}
                  className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-transparent hover:bg-white/[0.08] text-xs font-semibold text-white/75 hover:text-white transition-all btn-press disabled:opacity-50"
                  title="Add 10 similar tracks"
                >
                  {isLoadingRadio ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-accent" />
                  )}
                  Similar
                </button>
              )}

              {hasItems && (
                <button
                  onClick={() => setIsConfirmOpen(true)}
                  className="flex items-center justify-center h-8 w-8 rounded-lg bg-transparent hover:bg-danger/15 text-white/50 hover:text-danger transition-all btn-press"
                  aria-label="Clear queue"
                  title="Clear queue"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                onClick={toggleQueue}
                className="flex items-center justify-center h-8 w-8 rounded-lg bg-transparent hover:bg-white/[0.08] text-white/60 hover:text-white transition-all btn-press"
                aria-label="Close queue"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Playback Mode Strip */}
          <div className="grid grid-cols-3 gap-1.5 mt-3.5">
            <button
              onClick={toggleShuffle}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all btn-press ${
                shuffle
                  ? 'bg-accent text-accent-ink shadow-sm'
                  : 'bg-transparent text-white/55 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <Shuffle className="h-3 w-3" />
              Shuffle
            </button>

            <button
              onClick={cycleRepeat}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all btn-press ${
                repeat !== 'none'
                  ? 'bg-accent text-accent-ink shadow-sm'
                  : 'bg-transparent text-white/55 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="h-3 w-3" />
              ) : (
                <Repeat className="h-3 w-3" />
              )}
              {repeat === 'none' ? 'Repeat' : repeat === 'all' ? 'All' : 'One'}
            </button>

            <button
              onClick={toggleAutoplay}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all btn-press ${
                autoplay
                  ? 'bg-accent text-accent-ink shadow-sm'
                  : 'bg-transparent text-white/55 hover:text-white hover:bg-white/[0.08]'
              }`}
              title="Autoplay similar songs when queue ends"
            >
              {isLoadingAutoplay ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <InfinityIcon className="h-3.5 w-3.5" />
              )}
              Autoplay
            </button>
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
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5 no-scrollbar">
          {!hasItems ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-3">
                <ListMusic className="h-5 w-5 text-white/35" />
              </div>
              <p className="text-sm font-bold text-white/80">Your queue is empty</p>
              <p className="text-xs text-white/40 mt-1">
                Play a track or add songs to build your queue
              </p>
            </div>
          ) : (
            <>
              {/* Now Playing Card */}
              {activeTrack && (
                <div className="px-1">
                  <div className="flex items-center justify-between px-1 mb-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/40">
                      Now Playing
                    </span>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.05] border border-white/[0.08]">
                    <div className="relative h-12 w-12 flex-shrink-0 rounded-lg overflow-hidden bg-black border border-white/10">
                      <img
                        src={getProxyImageUrl(activeTrack.thumbnail_url)}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-white truncate">{activeTrack.title}</p>
                      <p className="text-xs text-white/55 truncate mt-0.5">
                        {activeTrack.channel}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-accent tabular-nums pr-1">
                      {formatDuration(activeTrack.duration)}
                    </span>
                  </div>
                </div>
              )}

              {/* User Queue */}
              {userQueue.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/40">
                      Next in Queue
                    </span>
                    <button
                      onClick={() => clearUserQueue()}
                      className="text-[10px] font-bold text-white/40 hover:text-accent uppercase tracking-wider transition-colors"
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
                        canMoveUp={i > 0}
                        canMoveDown={i < userQueue.length - 1}
                        onMoveUp={() => moveUserQueueItem(i, i - 1)}
                        onMoveDown={() => moveUserQueueItem(i, i + 1)}
                        onRemove={() => removeUserQueueItem(i)}
                        onClick={() => jumpTo('userQueue', i)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Context Queue */}
              {context.type !== 'none' && unplayedContext.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/40">
                      Next from {getContextLabel()}
                    </span>
                  </div>
                  <div className="space-y-0.5">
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
                className="flex items-center justify-between w-full px-2 py-1 text-[10px] font-extrabold text-white/40 hover:text-white/75 uppercase tracking-[0.16em] transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <History className="h-3 w-3" />
                  Played Earlier ({history.length})
                </span>
                <span>{showHistory ? 'Hide' : 'Show'}</span>
              </button>
              {showHistory && (
                <div className="space-y-0.5 mt-1.5">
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
                </div>
              )}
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
    <div
      onClick={onClick}
      className="group flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-white/[0.06] transition-colors cursor-pointer"
    >
      <span className="w-5 text-center text-[11px] font-bold text-white/30 group-hover:text-white/60 tabular-nums">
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
        <p className="text-sm font-semibold text-white truncate leading-tight">
          {track.title}
        </p>
        <p className="text-xs text-white/50 truncate mt-0.5">{track.channel}</p>
      </div>

      <div className="flex items-center gap-1 flex-shrink-0">
        <span className="text-[11px] font-medium text-white/35 tabular-nums group-hover:hidden">
          {formatDuration(track.duration)}
        </span>

        {(onRemove || onMoveUp || onMoveDown) && (
          <div
            className="flex sm:hidden sm:group-hover:flex items-center gap-1"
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
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-transparent hover:bg-white/15 text-white/65 hover:text-white transition-colors"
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
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-transparent hover:bg-white/15 text-white/65 hover:text-white transition-colors"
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
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-transparent hover:bg-danger/20 text-white/55 hover:text-danger transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
