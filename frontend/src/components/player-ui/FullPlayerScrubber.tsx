import { memo, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { usePlayerStore } from '@/stores/playerStore'
import { subscribeToPlaybackTime } from '@/utils/usePlaybackTime'
import { formatDuration } from '@/utils/format'
import { WaveformScrubber } from '../WaveformScrubber'
import type { FullPlayerScrubberProps } from './types'

/** Playback scrubber — RAF-driven, zero React re-renders for live progress */
export const FullPlayerScrubber = memo(function FullPlayerScrubber({
  trackDuration,
  canPlay,
  seek,
  highlights,
}: FullPlayerScrubberProps) {
  const currentTimeRef = useRef<HTMLSpanElement>(null)
  const durationTimeRef = useRef<HTMLSpanElement>(null)
  const markHighlight = usePlayerStore(s => s.markHighlight)
  const removeHighlight = usePlayerStore(s => s.removeHighlight)

  // RAF-driven time display
  useEffect(() => {
    const unsub = subscribeToPlaybackTime((time) => {
      if (currentTimeRef.current) {
        const floored = Math.floor(time)
        const prev = currentTimeRef.current.dataset.sec
        if (prev !== String(floored)) {
          currentTimeRef.current.dataset.sec = String(floored)
          currentTimeRef.current.textContent = formatDuration(floored)
        }
      }
    })
    return unsub
  }, [])

  return (
    <motion.div 
      key="playback"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.4 }}
      className="w-full space-y-1.5"
    >
      <WaveformScrubber
        max={trackDuration || 100}
        onChange={seek}
        disabled={!canPlay}
        useRAF={true}
        highlights={highlights}
        onMarkHighlight={markHighlight}
        onRemoveHighlight={removeHighlight}
      />
      <div className="flex items-center justify-between text-xs font-medium tabular-nums text-white/50 relative mt-2">
        <span ref={currentTimeRef}>0:00</span>
        <span ref={durationTimeRef}>{formatDuration(trackDuration)}</span>
      </div>
    </motion.div>
  )
})
