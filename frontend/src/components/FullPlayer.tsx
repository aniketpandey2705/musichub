import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { WaveformScrubber } from './WaveformScrubber'
import { SongActions } from './SongActions'
import {
  ChevronDownIcon,
  IconButton,
  MuteIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  RangeSlider,
  RepeatIcon,
  ShuffleIcon,
  VolumeHighIcon,
  VolumeLowIcon,
} from './playerControls'

export function FullPlayer() {
  const {
    queue, currentIndex, isPlaying, currentTime, volume, isMuted,
    shuffle, repeat, isQueueOpen,
    closeFullPlayer, togglePlayPause, playNext, playPrev,
    seek, setVolume, toggleMute, toggleShuffle, cycleRepeat, toggleQueue,
  } = usePlayerStore()

  const track = currentIndex >= 0 ? queue[currentIndex] : null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFullPlayer()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeFullPlayer])

  if (!track) return null

  const isLoading = track.status === 'loading'
  const canPlay = track.status === 'ready'
  const hasQueue = queue.length > 0

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 280, mass: 0.8 }}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg-base text-text-primary"
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
    >
      <div
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: `url(${track.thumbnail_url})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: 'blur(80px) saturate(1.35)',
        }}
      />
      <div className="absolute inset-0 bg-bg-base/80" />

      <div className="relative flex flex-none items-center justify-between border-b border-border-subtle px-4 py-3 sm:px-6 sm:py-4">
        <IconButton
          id="full-player-close"
          label="Collapse player"
          title="Collapse player (Esc)"
          onClick={closeFullPlayer}
          className="-ml-1 text-text-tertiary hover:text-text-primary"
        >
          <ChevronDownIcon />
        </IconButton>
        <p className="text-xs font-semibold uppercase tracking-wider text-text-tertiary">Now Playing</p>
        <IconButton
          id="full-player-queue"
          label={isQueueOpen ? 'Close queue' : 'Open queue'}
          onClick={toggleQueue}
          className={isQueueOpen ? 'text-accent' : 'text-text-tertiary hover:text-text-primary'}
        >
          <QueueIcon />
        </IconButton>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-5 py-6 sm:gap-7 sm:px-8">
        <motion.div
          className={`relative aspect-square w-full max-w-[260px] flex-shrink-0 overflow-hidden rounded-lg bg-bg-elevated shadow-2xl sm:max-w-[300px] ${isLoading ? 'ring-2 ring-accent/30' : ''}`}
          animate={isLoading ? { scale: [1, 1.015, 1] } : { scale: 1 }}
          transition={isLoading ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : {}}
        >
          <img
            src={track.thumbnail_url}
            alt=""
            className={`h-full w-full object-cover transition-all duration-700 ${isLoading ? 'opacity-60' : 'opacity-100'}`}
            onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
          />
          {isLoading && (
            <div className="absolute inset-0 flex items-end justify-center pb-4">
              <div className="flex items-center gap-1" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <motion.div
                    key={i}
                    className="w-0.5 rounded-full bg-accent/70"
                    animate={{ height: ['6px', '18px', '6px'] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }}
                  />
                ))}
              </div>
            </div>
          )}
        </motion.div>

        <div className="w-full max-w-[460px] flex-shrink-0 text-center">
          <h1 className="line-clamp-2 text-xl font-semibold leading-snug text-text-primary sm:text-2xl">
            {track.title}
          </h1>
          <p className="mt-2 truncate text-sm text-text-secondary sm:text-base">
            {isLoading ? (
              <span className="inline-flex items-center gap-2">
                <span className="inline-block h-1.5 w-1.5 animate-pulse-warm rounded-full bg-accent/70" aria-hidden="true" />
                <span className="animate-pulse-warm text-text-tertiary">Preparing track</span>
                {track.loadProgress > 5 && (
                  <span className="text-text-tertiary/60 text-xs tabular-nums">
                    {track.loadProgress.toFixed(0)}%
                  </span>
                )}
              </span>
            ) : track.channel}
          </p>
          <div className="mt-5 flex justify-center">
            <SongActions 
              track={track} 
              showPlay={false} 
              showQueue={false} 
              className="!gap-4 [&>button]:h-10 [&>button]:w-10 [&>button>svg]:h-4 [&>button>svg]:w-4" 
            />
          </div>
        </div>

        <div className="w-full max-w-[460px] flex-shrink-0">
          <WaveformScrubber
            value={currentTime}
            max={track.duration || 100}
            onChange={seek}
            disabled={!canPlay}
          />
          <div className="mt-1 flex justify-between">
            <span className="text-xs tabular-nums text-text-tertiary">{formatDuration(Math.floor(currentTime))}</span>
            <span className="text-xs tabular-nums text-text-tertiary">{formatDuration(track.duration)}</span>
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-3 sm:gap-6">
          <IconButton
            label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
            onClick={toggleShuffle}
            disabled={!hasQueue}
            className={shuffle ? 'text-accent' : 'text-text-tertiary hover:text-text-primary disabled:text-text-tertiary/40'}
          >
            <ShuffleIcon active={shuffle} />
          </IconButton>
          <IconButton
            label="Previous track"
            onClick={playPrev}
            disabled={!hasQueue}
            className="text-text-secondary hover:text-text-primary disabled:text-text-tertiary/40"
          >
            <PrevIcon size={18} />
          </IconButton>
          <IconButton
            id="full-player-playpause"
            label={isPlaying ? 'Pause' : 'Play'}
            onClick={togglePlayPause}
            disabled={!canPlay}
            className={`h-16 w-16 rounded-full shadow-xl ${
              canPlay
                ? 'bg-accent text-accent-ink hover:bg-accent-hover hover:scale-105 active:scale-95'
                : 'bg-bg-overlay text-text-tertiary/40'
            }`}
          >
            {isLoading ? <Spinner /> : isPlaying ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
          </IconButton>
          <IconButton
            label="Next track"
            onClick={playNext}
            disabled={!hasQueue}
            className="text-text-secondary hover:text-text-primary disabled:text-text-tertiary/40"
          >
            <NextIcon size={18} />
          </IconButton>
          <IconButton
            label={`Repeat mode: ${repeat}`}
            onClick={cycleRepeat}
            disabled={!hasQueue}
            className={`relative ${repeat !== 'none' ? 'text-accent' : 'text-text-tertiary hover:text-text-primary disabled:text-text-tertiary/40'}`}
          >
            <RepeatIcon />
            {repeat === 'one' && <span className="absolute right-0 top-0 text-[9px] font-bold leading-none text-accent">1</span>}
          </IconButton>
        </div>

        <div className="flex w-full max-w-[360px] flex-shrink-0 items-center gap-3">
          <IconButton
            label={isMuted ? 'Unmute' : 'Mute'}
            onClick={toggleMute}
            className="text-text-tertiary hover:text-text-secondary"
          >
            {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
          </IconButton>
          <RangeSlider
            label="Volume"
            value={isMuted ? 0 : volume}
            max={1}
            onChange={setVolume}
          />
        </div>
      </div>
    </motion.div>
  )
}

function Spinner() {
  return <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
}
