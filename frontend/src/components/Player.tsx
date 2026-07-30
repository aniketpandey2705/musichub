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

      {/* Player bar — thick top border, white background, hard shadow */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t-4 border-nb-black bg-nb-white px-3 py-3 sm:px-4">
        <div className="grid min-h-[72px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[minmax(200px,280px)_minmax(280px,1fr)_minmax(150px,240px)] md:gap-4">

          {/* Track info */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              disabled={!currentTrack}
              onClick={() => currentTrack && openFullPlayer()}
              className="group flex min-w-0 flex-1 items-center gap-3 rounded-nb text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default"
              aria-label={currentTrack ? 'Open full player' : 'No track selected'}
            >
              {currentTrack ? (
                <>
                  <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-nb border-3 border-nb-black shadow-nb">
                    <img
                      src={currentTrack.thumbnail_url}
                      alt=""
                      className={`h-full w-full object-cover transition-all duration-700 ${isPlaying ? 'animate-spin-slow' : ''}`}
                      style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
                      onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
                    />
                    {isLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-nb-white/60">
                        <Spinner className="h-4 w-4 text-nb-black" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="truncate text-sm font-extrabold leading-tight text-nb-black">
                        {currentTrack.title}
                      </p>
                      <span className="hidden text-nb-black transition-colors group-hover:text-nb-black sm:inline-flex">
                        <ChevronUpIcon className="h-4 w-4 stroke-[3]" />
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-bold text-nb-black">
                      {isLoading
                        ? <span className="animate-pulse text-nb-black">Preparing track…</span>
                        : isError
                          ? <span className="text-nb-black font-extrabold">Load failed</span>
                          : currentTrack.channel}
                    </p>
                  </div>
                </>
              ) : (
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-nb-black">No track selected</p>
                  <p className="hidden text-xs font-bold text-nb-black sm:block">Play a song to start listening.</p>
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
                  className="!gap-2"
                  buttonClassName="h-10 w-10"
                />
              </div>
            )}
          </div>

          {/* Controls + scrubber */}
          <div className="col-span-2 flex min-w-0 flex-col items-center justify-center gap-2 md:col-span-1">
            <div className="flex items-center gap-2 sm:gap-3">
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
                className="text-nb-black"
              >
                <PrevIcon />
              </IconButton>
              {/* Play/Pause — largest, most prominent */}
              <button
                type="button"
                aria-label={isPlaying ? 'Pause' : 'Play'}
                onClick={togglePlayPause}
                disabled={!canPlay}
                className={`
                  flex h-12 w-12 items-center justify-center rounded-nb border-4 border-nb-black btn-press
                  transition-all duration-150
                  ${canPlay
                    ? 'bg-accent text-nb-white shadow-nb hover:shadow-nb-lg cursor-pointer'
                    : 'bg-nb-white text-nb-black cursor-not-allowed opacity-50'
                  }
                `}
              >
                {isLoading ? <Spinner className="h-5 w-5" /> : isPlaying ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" />}
              </button>
              <IconButton
                label="Next track"
                onClick={playNext}
                disabled={!hasQueue}
                className="text-nb-black"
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

            <div className="flex w-full max-w-[540px] items-center gap-2">
              <span className="w-10 flex-shrink-0 text-right text-xs font-bold tabular-nums text-nb-black">
                {formatDuration(Math.floor(currentTime))}
              </span>
              <WaveformScrubber
                value={currentTime}
                max={currentTrack?.duration ?? 100}
                onChange={seek}
                disabled={!canPlay}
              />
              <span className="w-10 flex-shrink-0 text-xs font-bold tabular-nums text-nb-black">
                {formatDuration(currentTrack?.duration ?? 0)}
              </span>
            </div>
          </div>

          {/* Volume + queue */}
          <div className="flex items-center justify-end gap-2 md:gap-3">
            <IconButton
              label={isQueueOpen ? 'Close queue' : 'Open queue'}
              onClick={toggleQueue}
              className={isQueueOpen ? 'bg-accent text-nb-white border-nb-black shadow-nb' : 'text-nb-black'}
            >
              <QueueIcon />
            </IconButton>
            <div className="hidden items-center gap-1.5 md:flex">
              <IconButton
                label={isMuted ? 'Unmute' : 'Mute'}
                onClick={toggleMute}
                className="text-nb-black"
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
