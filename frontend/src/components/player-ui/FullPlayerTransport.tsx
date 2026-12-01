import { memo } from 'react'
import { Loader2 } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import {
  IconButton,
  MuteIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RangeSlider,
  RepeatIcon,
  ShuffleIcon,
  VolumeHighIcon,
  VolumeLowIcon,
} from '../playerControls'
import type { FullPlayerTransportProps } from './types'

/** Transport controls — only re-renders on isPlaying/shuffle/repeat/volume changes */
export const FullPlayerTransport = memo(function FullPlayerTransport({
  isPlaying,
  isLoading,
  canPlay,
  track,
  showLyrics,
  isImmersive,
}: FullPlayerTransportProps) {
  const shuffle = usePlayerStore(s => s.shuffle)
  const repeat = usePlayerStore(s => s.repeat)
  const volume = usePlayerStore(s => s.volume)
  const isMuted = usePlayerStore(s => s.isMuted)
  const context = usePlayerStore(s => s.context)
  const userQueue = usePlayerStore(s => s.userQueue)
  const togglePlayPause = usePlayerStore(s => s.togglePlayPause)
  const playNext = usePlayerStore(s => s.playNext)
  const playPrev = usePlayerStore(s => s.playPrev)
  const toggleShuffle = usePlayerStore(s => s.toggleShuffle)
  const cycleRepeat = usePlayerStore(s => s.cycleRepeat)
  const setVolume = usePlayerStore(s => s.setVolume)
  const toggleMute = usePlayerStore(s => s.toggleMute)

  const hasQueue = !!track || userQueue.length > 0 || context.tracks.length > 0

  return (
    <>
      <div className={`w-full flex items-center ${isImmersive ? 'justify-end' : 'justify-between px-2 sm:px-4'}`}>
        {!isImmersive && (
          <IconButton
            label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
            onClick={toggleShuffle}
            disabled={!hasQueue}
            className={`!h-10 !w-10 sm:!h-12 sm:!w-12 [&_svg]:h-[18px] [&_svg]:w-[18px] sm:[&_svg]:h-5 sm:[&_svg]:w-5 ${shuffle ? 'text-accent' : 'text-white/50 hover:text-white'}`}
          >
            <ShuffleIcon active={shuffle} />
          </IconButton>
        )}
        
        <div className={`flex items-center ${isImmersive ? 'gap-10 sm:gap-14' : 'gap-6 sm:gap-8'}`}>
          <IconButton
            label="Previous track"
            onClick={playPrev}
            disabled={!hasQueue}
            className="!h-12 !w-12 sm:!h-14 sm:!w-14 text-white hover:scale-110 transition-transform [&_svg]:h-6 [&_svg]:w-6 sm:[&_svg]:h-7 sm:[&_svg]:w-7"
          >
            <PrevIcon />
          </IconButton>

          {/* Premium Play/Pause Button */}
          <button
            type="button"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={togglePlayPause}
            disabled={!canPlay}
            className={`
              flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full btn-press transition-[transform,opacity,background-color] duration-300 shadow-xl
              ${canPlay
                ? 'bg-white text-black hover:scale-105 active:scale-95 cursor-pointer'
                : 'bg-white/10 text-white/40 cursor-not-allowed'
              }
            `}
          >
            {isLoading ? (
              <Loader2 className="h-6 w-6 sm:h-7 sm:w-7 animate-spin" />
            ) : isPlaying ? (
              <PauseIcon className="h-6 w-6 sm:h-7 sm:w-7" />
            ) : (
              <PlayIcon className="h-6 w-6 sm:h-7 sm:w-7 ml-1" />
            )}
          </button>

          <IconButton
            label="Next track"
            onClick={playNext}
            disabled={!hasQueue}
            className="!h-12 !w-12 sm:!h-14 sm:!w-14 text-white hover:scale-110 transition-transform [&_svg]:h-6 [&_svg]:w-6 sm:[&_svg]:h-7 sm:[&_svg]:w-7"
          >
            <NextIcon />
          </IconButton>
        </div>

        {!isImmersive && (
          <IconButton
            label={`Repeat mode: ${repeat}`}
            onClick={cycleRepeat}
            disabled={!hasQueue}
            className={`!h-10 !w-10 sm:!h-12 sm:!w-12 [&_svg]:h-[18px] [&_svg]:w-[18px] sm:[&_svg]:h-5 sm:[&_svg]:w-5 relative ${repeat !== 'none' ? 'text-accent' : 'text-white/50 hover:text-white'}`}
          >
            <RepeatIcon />
            {repeat === 'one' && (
              <span className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2 text-[9px] font-black text-accent bg-bg-base/80 rounded-full px-0.5 leading-none">
                1
              </span>
            )}
          </IconButton>
        )}
      </div>

      {/* Premium Volume Control Pill */}
      {!isImmersive && (
        <div className={`w-full flex justify-center transition-[opacity,margin] duration-1000 ${showLyrics ? 'opacity-50 hover:opacity-100 mt-6' : 'opacity-100 mt-3'}`}>
          <div className="flex items-center gap-3 bg-white/10 border border-white/20 hover:bg-white/15 backdrop-blur-2xl px-5 py-2 rounded-full w-full max-w-[240px] shadow-2xl transition-colors duration-300 group/vol">
            <IconButton
              label={isMuted ? 'Unmute' : 'Mute'}
              onClick={toggleMute}
              className="text-white/60 group-hover/vol:text-white/90 hover:!text-white !h-7 !w-7 [&_svg]:h-4 [&_svg]:w-4 transition-colors"
            >
              {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
            </IconButton>
            <RangeSlider
              label="Volume"
              value={isMuted ? 0 : volume}
              max={1}
              onChange={setVolume}
              className="flex-1"
            />
          </div>
        </div>
      )}
    </>
  )
})
