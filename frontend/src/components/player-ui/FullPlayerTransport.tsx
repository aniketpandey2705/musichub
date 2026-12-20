import { memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { playUiSound } from '@/utils/soundEffects'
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
            onClick={() => {
              playUiSound(shuffle ? 'toggleOff' : 'toggleOn')
              toggleShuffle()
            }}
            disabled={!hasQueue}
            className={`!h-10 !w-10 sm:!h-12 sm:!w-12 [&_svg]:h-[18px] [&_svg]:w-[18px] sm:[&_svg]:h-5 sm:[&_svg]:w-5 ${shuffle ? 'text-accent' : 'text-white/50 hover:text-white'}`}
          >
            <ShuffleIcon active={shuffle} />
          </IconButton>
        )}
        
        <div className={`flex items-center ${isImmersive ? 'gap-10 sm:gap-14' : 'gap-6 sm:gap-8'}`}>
          <IconButton
            label="Previous track"
            onClick={() => {
              playUiSound('prev')
              playPrev()
            }}
            disabled={!hasQueue}
            className="!h-12 !w-12 sm:!h-14 sm:!w-14 text-white hover:scale-110 transition-transform [&_svg]:h-6 [&_svg]:w-6 sm:[&_svg]:h-7 sm:[&_svg]:w-7"
          >
            <PrevIcon />
          </IconButton>

          {/* Premium Play/Pause Button */}
          <motion.button
            type="button"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={() => {
              playUiSound(isPlaying ? 'pause' : 'play')
              togglePlayPause()
            }}
            disabled={!canPlay}
            whileHover={canPlay ? { scale: 1.07 } : undefined}
            whileTap={canPlay ? { scale: 0.9 } : undefined}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className={`
              flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full transition-[opacity,background-color] duration-300 shadow-xl
              ${canPlay
                ? 'bg-white text-black cursor-pointer'
                : 'bg-white/10 text-white/40 cursor-not-allowed'
              }
            `}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={isLoading ? 'loading' : isPlaying ? 'pause' : 'play'}
                initial={{ opacity: 0, scale: 0.6, rotate: -14 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.6, rotate: 14 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-center"
              >
                {isLoading ? (
                  <Loader2 className="h-6 w-6 sm:h-7 sm:w-7 animate-spin" />
                ) : isPlaying ? (
                  <PauseIcon className="h-6 w-6 sm:h-7 sm:w-7" />
                ) : (
                  <PlayIcon className="h-6 w-6 sm:h-7 sm:w-7 ml-1" />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          <IconButton
            label="Next track"
            onClick={() => {
              playUiSound('next')
              playNext()
            }}
            disabled={!hasQueue}
            className="!h-12 !w-12 sm:!h-14 sm:!w-14 text-white hover:scale-110 transition-transform [&_svg]:h-6 [&_svg]:w-6 sm:[&_svg]:h-7 sm:[&_svg]:w-7"
          >
            <NextIcon />
          </IconButton>
        </div>

        {!isImmersive && (
          <IconButton
            label={`Repeat mode: ${repeat}`}
            onClick={() => {
              playUiSound(repeat === 'all' ? 'toggleOff' : 'toggleOn')
              cycleRepeat()
            }}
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

      {/* Minimal Volume Control */}
      {!isImmersive && (
        <div
          className={`w-full flex justify-center transition-[opacity,margin] duration-700 ${
            showLyrics ? 'opacity-55 hover:opacity-100 mt-5' : 'opacity-85 hover:opacity-100 mt-3'
          }`}
        >
          <div className="flex items-center gap-2.5 px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] backdrop-blur-xl w-full max-w-[230px] transition-colors duration-200 group/vol">
            <IconButton
              label={isMuted ? 'Unmute' : 'Mute'}
              onClick={toggleMute}
              className="text-white/50 group-hover/vol:text-white/85 hover:!text-white !h-6 !w-6 [&_svg]:h-3.5 [&_svg]:w-3.5 transition-colors shrink-0"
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
            <span className="w-7 text-right text-[10px] font-medium text-white/35 group-hover/vol:text-white/65 tabular-nums transition-colors shrink-0">
              {Math.round((isMuted ? 0 : volume) * 100)}%
            </span>
          </div>
        </div>
      )}
    </>
  )
})
