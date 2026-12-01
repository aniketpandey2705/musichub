import { memo } from 'react'

export interface LyricsSyncTweakProps {
  offset: number
  onChange: (newOffset: number) => void
  className?: string
}

/**
 * Lyrics Sync Calibration Pill
 * Clean, typography-driven stepper allowing user to nudge subtitle ahead (earlier, -0.2s) or delay (later, +0.2s)
 */
export const LyricsSyncTweak = memo(function LyricsSyncTweak({
  offset,
  onChange,
  className = '',
}: LyricsSyncTweakProps) {
  const step = 0.2

  const handleAhead = (e: React.MouseEvent) => {
    e.stopPropagation()
    const next = Math.max(-10, Math.round((offset - step) * 10) / 10)
    onChange(next)
  }

  const handleDelay = (e: React.MouseEvent) => {
    e.stopPropagation()
    const next = Math.min(10, Math.round((offset + step) * 10) / 10)
    onChange(next)
  }

  const handleReset = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange(0)
  }

  const isOffsetActive = offset !== 0
  const formattedOffset = offset === 0 ? '0.0s' : `${offset > 0 ? '+' : ''}${offset.toFixed(1)}s`

  return (
    <div 
      className={`inline-flex items-center bg-white/[0.06] border border-white/10 rounded-full px-1.5 py-0.5 backdrop-blur-md select-none transition-all ${className}`}
      title="Subtitle Timing Sync: Click [−] for Ahead (earlier), [+] for Delay (later), or click time to reset"
    >
      {/* Move Ahead (Earlier) */}
      <button
        type="button"
        onClick={handleAhead}
        className="flex items-center justify-center w-5 h-5 text-xs text-white/60 hover:text-white transition-colors"
        title="Subtitle Ahead (-0.2s earlier)"
        aria-label="Subtitle ahead by 0.2s"
      >
        −
      </button>

      {/* Sync Status / Reset Button */}
      <button
        type="button"
        onClick={handleReset}
        className={`px-1.5 text-[11px] font-mono font-medium transition-all ${
          isOffsetActive
            ? 'text-accent hover:opacity-80'
            : 'text-white/80 hover:text-white'
        }`}
        title={isOffsetActive ? "Click to reset subtitle sync (0.0s)" : "Subtitle Sync (0.0s)"}
      >
        {formattedOffset}
      </button>

      {/* Delay (Later) */}
      <button
        type="button"
        onClick={handleDelay}
        className="flex items-center justify-center w-5 h-5 text-xs text-white/60 hover:text-white transition-colors"
        title="Subtitle Delay (+0.2s later)"
        aria-label="Subtitle delay by 0.2s"
      >
        +
      </button>
    </div>
  )
})
