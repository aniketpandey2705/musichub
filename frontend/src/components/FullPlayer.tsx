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
  const canPlay   = track.status === 'ready'
  const hasQueue  = queue.length > 0

  const palette = track.palette
  const bg1     = palette?.primary   ?? '#111111'

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 28, stiffness: 260, mass: 0.9 }}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-nb-bg font-player"
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
    >
      {/* Base opaque background layer using the extracted color for a strong tint */}
      <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: bg1 }} />
      
      {/* Blurred artwork background on top of the solid color */}
      <div
        className="absolute inset-0 opacity-[0.4] pointer-events-none mix-blend-overlay"
        style={{
          backgroundImage: `url(${track.thumbnail_url})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: 'blur(70px) saturate(1.8)',
        }}
      />
      
      {/* A faint white overlay to guarantee text legibility against extreme dark or vibrant backgrounds */}
      <div className="absolute inset-0 bg-nb-white/60 pointer-events-none" />

      {/* Header */}
      <div className="relative flex flex-none items-center justify-between border-b-4 border-nb-black px-4 py-3 sm:px-6">
        <IconButton
          label="Collapse player"
          title="Collapse player (Esc)"
          onClick={closeFullPlayer}
          className="text-nb-black"
        >
          <ChevronDownIcon />
        </IconButton>
        <p className="text-xs font-extrabold uppercase tracking-widest text-text-tertiary">Now Playing</p>
        <IconButton
          label={isQueueOpen ? 'Close queue' : 'Open queue'}
          onClick={toggleQueue}
          className={isQueueOpen ? 'bg-accent text-nb-white border-nb-black shadow-nb' : 'text-nb-black'}
        >
          <QueueIcon />
        </IconButton>
      </div>

      {/* Body */}
      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row items-center justify-center gap-6 lg:gap-20 overflow-y-auto px-5 py-6 sm:px-8 max-w-7xl mx-auto w-full">
        {/* Artwork — Left on desktop */}
        <motion.div
          className="relative flex-shrink-0 overflow-hidden rounded-nb-xl border-4 border-nb-black bg-nb-white shadow-nb-lg lg:flex-1"
          style={{
            width: '100%',
            maxWidth: '600px',
            aspectRatio: '16/9',
          }}
          animate={isLoading ? { scale: [1, 1.01, 1] } : {}}
          transition={isLoading ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : {}}
        >
          <img
            src={track.thumbnail_url}
            alt=""
            className="h-full w-full object-cover"
            onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
          />
          {isLoading && (
            <div className="absolute inset-0 flex items-end justify-center pb-5">
              <div className="flex items-center gap-1" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <motion.div
                    key={i}
                    className="w-1 rounded-full bg-nb-black"
                    animate={{ height: ['6px', '20px', '6px'] }}
                    transition={{ duration: 0.85, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }}
                  />
                ))}
              </div>
            </div>
          )}
        </motion.div>

        {/* Details — Right on desktop */}
        <div className="flex flex-col items-center w-full max-w-[460px] lg:max-w-[500px] gap-6 sm:gap-8 lg:flex-1">
          
          {/* Track info */}
          <div className="w-full flex-shrink-0 text-center">
            <h1 className="line-clamp-2 text-2xl font-extrabold leading-tight text-nb-black sm:text-3xl lg:text-5xl lg:leading-tight">
              {track.title}
            </h1>
            <p className="mt-2 truncate text-base font-bold text-nb-black sm:text-lg">
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
                  <span className="animate-pulse text-nb-black font-bold">Preparing track</span>
                </span>
              ) : track.channel}
            </p>
            <div className="mt-5 flex justify-center">
              <SongActions
                track={track}
                showPlay={false}
                showQueue={false}
                iconOnly={true}
                className="!gap-3"
                buttonClassName="h-11 w-11"
              />
            </div>
          </div>

          {/* Progress */}
          <div className="w-full flex-shrink-0">
            <WaveformScrubber
              value={currentTime}
              max={track.duration || 100}
              onChange={seek}
              disabled={!canPlay}
            />
            <div className="mt-1.5 flex justify-between">
              <span className="text-sm font-bold tabular-nums text-nb-black">{formatDuration(Math.floor(currentTime))}</span>
              <span className="text-sm font-bold tabular-nums text-nb-black">{formatDuration(track.duration)}</span>
            </div>
          </div>

          {/* Transport controls */}
          <div className="flex flex-shrink-0 items-center gap-4 sm:gap-6">
            <IconButton
              label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
              onClick={toggleShuffle}
              disabled={!hasQueue}
              className={shuffle ? 'bg-accent text-nb-white border-nb-black shadow-nb' : 'text-nb-black'}
            >
              <ShuffleIcon active={shuffle} />
            </IconButton>
            <IconButton
              label="Previous track"
              onClick={playPrev}
              disabled={!hasQueue}
              className="text-nb-black [&_svg]:h-6 [&_svg]:w-6"
            >
              <PrevIcon />
            </IconButton>
            <button
              type="button"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              onClick={togglePlayPause}
              disabled={!canPlay}
              className={`
                flex h-20 w-20 items-center justify-center rounded-nb-xl border-4 border-nb-black btn-press
                transition-all duration-150
                ${canPlay
                  ? 'bg-accent text-nb-white shadow-nb-lg hover:shadow-nb-xl cursor-pointer'
                  : 'bg-nb-white text-nb-black cursor-not-allowed opacity-50'
                }
              `}
            >
              {isLoading ? <Loader2 className="h-7 w-7 animate-spin" /> : isPlaying ? <PauseIcon className="h-8 w-8" /> : <PlayIcon className="h-8 w-8" />}
            </button>
            <IconButton
              label="Next track"
              onClick={playNext}
              disabled={!hasQueue}
              className="text-nb-black [&_svg]:h-6 [&_svg]:w-6"
            >
              <NextIcon />
            </IconButton>
            <IconButton
              label={`Repeat mode: ${repeat}`}
              onClick={cycleRepeat}
              disabled={!hasQueue}
              className={`relative ${repeat !== 'none' ? 'bg-accent text-nb-white border-nb-black shadow-nb' : 'text-nb-black'}`}
            >
              <RepeatIcon />
              {repeat === 'one' && <span className="absolute right-0.5 top-0 text-[10px] font-extrabold leading-none text-nb-white">1</span>}
            </IconButton>
          </div>

          {/* Volume */}
          <div className="flex w-full lg:max-w-[360px] flex-shrink-0 items-center gap-3">
            <IconButton label={isMuted ? 'Unmute' : 'Mute'} onClick={toggleMute} className="text-nb-black">
              {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
            </IconButton>
            <RangeSlider label="Volume" value={isMuted ? 0 : volume} max={1} onChange={setVolume} />
          </div>

        </div>
      </div>
    </motion.div>
  )
}
