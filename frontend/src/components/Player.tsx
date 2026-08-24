import { useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { audio, usePlayerStore } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { PlayerQueue } from './PlayerQueue'
import { FullPlayer } from './FullPlayer'
import { WaveformScrubber } from './WaveformScrubber'
import { SongActions } from './SongActions'
import {
  ChevronUpIcon,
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

export function Player() {
  const {
    queue, currentIndex, isPlaying, currentTime, volume, isMuted,
    shuffle, repeat, isQueueOpen, isFullPlayerOpen,
    setCurrentTime, setIsPlaying, onTrackEnded,
    togglePlayPause, playNext, playPrev, seek, setVolume,
    toggleMute, toggleShuffle, cycleRepeat, toggleQueue, openFullPlayer,
  } = usePlayerStore()

  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null

  useEffect(() => {
    const onTime  = () => setCurrentTime(audio.currentTime)
    const onEnded = () => onTrackEnded()
    const onPlay  = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onError = () => setIsPlaying(false)

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('ended',      onEnded)
    audio.addEventListener('play',       onPlay)
    audio.addEventListener('pause',      onPause)
    audio.addEventListener('error',      onError)

    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('ended',      onEnded)
      audio.removeEventListener('play',       onPlay)
      audio.removeEventListener('pause',      onPause)
      audio.removeEventListener('error',      onError)
    }
  }, [setCurrentTime, onTrackEnded, setIsPlaying])

  useEffect(() => {
    audio.volume = volume
    audio.muted  = isMuted
  }, [volume, isMuted])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === ' ') {
        event.preventDefault()
        togglePlayPause()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        seek(Math.min((currentTrack?.duration ?? 0), audio.currentTime + 5))
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        seek(Math.max(0, audio.currentTime - 5))
      } else if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        playNext()
      } else if (event.key.toLowerCase() === 'p') {
        event.preventDefault()
        playPrev()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentTrack?.duration, playNext, playPrev, seek, togglePlayPause])

  const isLoading = currentTrack?.status === 'loading'
  const isError   = currentTrack?.status === 'error'
  const canPlay   = currentTrack?.status === 'ready'
  const hasQueue  = queue.length > 0

  return (
    <>
      <AnimatePresence>{isQueueOpen && <PlayerQueue />}</AnimatePresence>
      <AnimatePresence>{isFullPlayerOpen && <FullPlayer />}</AnimatePresence>

      {/* Dark Glass Player bar */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-glass-border bg-black/90 backdrop-blur-2xl px-4 py-2.5 sm:px-6">
        <div className="grid min-h-[72px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[minmax(200px,280px)_minmax(280px,1fr)_minmax(150px,240px)] md:gap-4">

          {/* Track info */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              disabled={!currentTrack}
              onClick={() => currentTrack && openFullPlayer()}
              className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left focus:outline-none disabled:cursor-default"
              aria-label={currentTrack ? 'Open full player' : 'No track selected'}
            >
              {currentTrack ? (
                <>
                  <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl border border-glass-border bg-white/[0.04] shadow-subtle">
                    <img
                      src={currentTrack.thumbnail_url}
                      alt=""
                      className={`h-full w-full object-cover transition-all duration-700 ${isPlaying ? 'animate-spin-slow' : ''}`}
                      style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
                      onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
                    />
                    {isLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs">
                        <Spinner className="h-4 w-4 text-accent" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-text-primary group-hover:text-accent transition-colors">
                        {currentTrack.title}
                      </p>
                      <ChevronUpIcon className="h-4 w-4 text-text-tertiary transition-transform group-hover:-translate-y-0.5 group-hover:text-accent" />
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-text-secondary">
                      {isLoading
                        ? <span className="animate-pulse text-accent">Preparing stream…</span>
                        : isError
                          ? <span className="text-danger font-semibold">Load failed</span>
                          : currentTrack.channel}
                    </p>
                  </div>
                </>
              ) : (
                <div className="min-w-0">
                  <p className="text-sm font-bold text-text-primary">No track selected</p>
                  <p className="hidden text-xs font-medium text-text-tertiary sm:block">Select a track to start playing</p>
                </div>
              )}
            </button>
            {currentTrack && (
              <div className="hidden lg:block ml-2">
                <SongActions
                  track={currentTrack}
                  showPlay={false}
                  showQueue={false}
                  iconOnly={true}
                  className="!gap-1.5"
                  buttonClassName="h-9 w-9 bg-white/[0.06] border border-glass-border text-text-primary hover:bg-accent hover:text-accent-ink"
                />
              </div>
            )}
          </div>

          {/* Controls + scrubber */}
          <div className="col-span-2 flex min-w-0 flex-col items-center justify-center gap-1.5 md:col-span-1">
            <div className="flex items-center gap-3">
              <IconButton
                label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
                onClick={toggleShuffle}
                disabled={!hasQueue}
                className={shuffle ? 'text-accent bg-accent/15 border border-accent/30 shadow-accent-glow' : 'text-text-tertiary hover:text-text-primary'}
              >
                <ShuffleIcon active={shuffle} />
              </IconButton>
              <IconButton
                label="Previous track"
                onClick={playPrev}
                disabled={!hasQueue}
                className="text-text-secondary hover:text-text-primary"
              >
                <PrevIcon />
              </IconButton>
              
              {/* Play/Pause — Electric Lime Accent */}
              <button
                type="button"
                aria-label={isPlaying ? 'Pause' : 'Play'}
                onClick={togglePlayPause}
                disabled={!canPlay}
                className={`
                  flex h-11 w-11 items-center justify-center rounded-full btn-press transition-all duration-200
                  ${canPlay
                    ? 'bg-accent text-accent-ink shadow-accent-glow hover:scale-105 cursor-pointer'
                    : 'bg-white/10 text-text-tertiary cursor-not-allowed opacity-40'
                  }
                `}
              >
                {isLoading ? <Spinner className="h-5 w-5" /> : isPlaying ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5 ml-0.5" />}
              </button>

              <IconButton
                label="Next track"
                onClick={playNext}
                disabled={!hasQueue}
                className="text-text-secondary hover:text-text-primary"
              >
                <NextIcon />
              </IconButton>
              <IconButton
                label={`Repeat mode: ${repeat}`}
                onClick={cycleRepeat}
                disabled={!hasQueue}
                className={`relative ${repeat !== 'none' ? 'text-accent bg-accent/15 border border-accent/30 shadow-accent-glow' : 'text-text-tertiary hover:text-text-primary'}`}
              >
                <RepeatIcon />
                {repeat === 'one' && <span className="absolute right-0.5 top-0 text-[9px] font-black text-accent">1</span>}
              </IconButton>
            </div>

            <div className="flex w-full max-w-[540px] items-center gap-2.5">
              <span className="w-10 flex-shrink-0 text-right text-xs font-medium tabular-nums text-text-tertiary">
                {formatDuration(Math.floor(currentTime))}
              </span>
              <WaveformScrubber
                value={currentTime}
                max={currentTrack?.duration ?? 100}
                onChange={seek}
                disabled={!canPlay}
              />
              <span className="w-10 flex-shrink-0 text-xs font-medium tabular-nums text-text-tertiary">
                {formatDuration(currentTrack?.duration ?? 0)}
              </span>
            </div>
          </div>

          {/* Volume + queue */}
          <div className="flex items-center justify-end gap-2 md:gap-3">
            <IconButton
              label={isQueueOpen ? 'Close queue' : 'Open queue'}
              onClick={toggleQueue}
              className={isQueueOpen ? 'text-accent bg-accent/15 border border-accent/30 shadow-accent-glow' : 'text-text-tertiary hover:text-text-primary'}
            >
              <QueueIcon />
            </IconButton>
            <div className="hidden items-center gap-2 md:flex">
              <IconButton
                label={isMuted ? 'Unmute' : 'Mute'}
                onClick={toggleMute}
                className="text-text-tertiary hover:text-text-primary"
              >
                {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
              </IconButton>
              <RangeSlider
                label="Volume"
                value={isMuted ? 0 : volume}
                max={1}
                onChange={setVolume}
                className="w-24"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function Spinner({ className }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className ?? ''}`} aria-hidden="true" />
}

