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
    const onTime = () => setCurrentTime(audio.currentTime)
    const onEnded = () => onTrackEnded()
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onError = () => setIsPlaying(false)

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('error', onError)

    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('error', onError)
    }
  }, [setCurrentTime, onTrackEnded, setIsPlaying])

  useEffect(() => {
    audio.volume = volume
    audio.muted = isMuted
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
  const isError = currentTrack?.status === 'error'
  const canPlay = currentTrack?.status === 'ready'
  const hasQueue = queue.length > 0

  return (
    <>
      <AnimatePresence>{isQueueOpen && <PlayerQueue />}</AnimatePresence>
      <AnimatePresence>{isFullPlayerOpen && <FullPlayer />}</AnimatePresence>

      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-border-default bg-bg-elevated/95 px-3 py-2 shadow-2xl backdrop-blur sm:px-4">
        <div className="grid min-h-[72px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[minmax(180px,260px)_minmax(260px,1fr)_minmax(140px,220px)] md:gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              disabled={!currentTrack}
              onClick={() => currentTrack && openFullPlayer()}
              className="group flex min-w-0 flex-1 items-center gap-3 rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-default"
              aria-label={currentTrack ? 'Open full player' : 'No track selected'}
            >
              {currentTrack ? (
                <>
                  <div className="relative h-11 w-11 flex-shrink-0 overflow-hidden rounded bg-bg-overlay">
                    <img
                      src={currentTrack.thumbnail_url}
                      alt=""
                      className="h-full w-full object-cover"
                      onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
                    />
                    {isLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                        <Spinner className="h-4 w-4 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="truncate text-sm font-medium leading-tight text-text-primary">
                        {currentTrack.title}
                      </p>
                      <span className="hidden text-text-tertiary transition-colors group-hover:text-text-secondary sm:inline-flex">
                        <ChevronUpIcon />
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-text-secondary">
                      {isLoading
                        ? <span className="animate-pulse-warm text-text-tertiary">Preparing track…</span>
                        : isError
                          ? <span className="text-danger">Load failed</span>
                          : currentTrack.channel}
                    </p>
                  </div>
                </>
              ) : (
                <div className="min-w-0">
                  <p className="text-sm font-medium text-text-secondary">No track selected</p>
                  <p className="hidden text-xs text-text-tertiary sm:block">Play a search result to start listening.</p>
                </div>
              )}
            </button>
            {currentTrack && (
              <div className="hidden lg:block ml-2">
                <SongActions 
                  track={currentTrack} 
                  showPlay={false} 
                  showQueue={false} 
                  className="!gap-1"
                />
              </div>
            )}
          </div>

          <div className="col-span-2 flex min-w-0 flex-col items-center justify-center gap-1.5 md:col-span-1">
            <div className="flex items-center gap-2 sm:gap-4">
              <IconButton
                label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
                onClick={toggleShuffle}
                disabled={!hasQueue}
                className={shuffle ? 'text-accent' : 'text-text-tertiary hover:text-text-secondary disabled:text-text-tertiary/50'}
              >
                <ShuffleIcon active={shuffle} />
              </IconButton>
              <IconButton
                label="Previous track"
                onClick={playPrev}
                disabled={!hasQueue}
                className="text-text-secondary hover:text-text-primary disabled:text-text-tertiary/50"
              >
                <PrevIcon />
              </IconButton>
              <IconButton
                label={isPlaying ? 'Pause' : 'Play'}
                onClick={togglePlayPause}
                disabled={!canPlay}
                className={`h-9 w-9 rounded-full ${
                  canPlay
                    ? 'bg-accent text-accent-ink hover:bg-accent-hover hover:scale-105 active:scale-95'
                    : 'bg-bg-overlay text-text-tertiary/60'
                }`}
              >
                {isLoading ? <Spinner className="h-4 w-4" /> : isPlaying ? <PauseIcon /> : <PlayIcon />}
              </IconButton>
              <IconButton
                label="Next track"
                onClick={playNext}
                disabled={!hasQueue}
                className="text-text-secondary hover:text-text-primary disabled:text-text-tertiary/50"
              >
                <NextIcon />
              </IconButton>
              <IconButton
                label={`Repeat mode: ${repeat}`}
                onClick={cycleRepeat}
                disabled={!hasQueue}
                className={`relative ${repeat !== 'none' ? 'text-accent' : 'text-text-tertiary hover:text-text-secondary disabled:text-text-tertiary/50'}`}
              >
                <RepeatIcon />
                {repeat === 'one' && <span className="absolute right-0.5 top-0 text-[8px] font-bold leading-none text-accent">1</span>}
              </IconButton>
            </div>

            <div className="flex w-full max-w-[520px] items-center gap-2">
              <span className="w-9 flex-shrink-0 text-right text-2xs tabular-nums text-text-tertiary">
                {formatDuration(Math.floor(currentTime))}
              </span>
              <WaveformScrubber
                value={currentTime}
                max={currentTrack?.duration ?? 100}
                onChange={seek}
                disabled={!canPlay}
              />
              <span className="w-9 flex-shrink-0 text-2xs tabular-nums text-text-tertiary">
                {formatDuration(currentTrack?.duration ?? 0)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 md:gap-3">
            <IconButton
              label={isQueueOpen ? 'Close queue' : 'Open queue'}
              onClick={toggleQueue}
              className={isQueueOpen ? 'bg-accent-muted text-accent' : 'text-text-tertiary hover:text-text-secondary'}
            >
              <QueueIcon />
            </IconButton>
            <div className="hidden items-center gap-1.5 md:flex">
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
