import { useCallback } from 'react'

interface WaveformScrubberProps {
  value: number
  max: number
  disabled?: boolean
  onChange: (value: number) => void
}

export function WaveformScrubber({ value, max, disabled = false, onChange }: WaveformScrubberProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (disabled) return
      const rect = e.currentTarget.getBoundingClientRect()
      const newTime = Math.max(0, Math.min(max, ((e.clientX - rect.left) / rect.width) * max))
      onChange(newTime)
    },
    [disabled, max, onChange]
  )

  return (
    <div
      onClick={handleClick}
      className={`group relative flex h-5 w-full items-center ${disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
      role="slider"
      aria-label="Playback position"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (disabled) return
        if (e.key === 'ArrowRight') { e.preventDefault(); onChange(Math.min(max, value + 5)) }
        if (e.key === 'ArrowLeft')  { e.preventDefault(); onChange(Math.max(0, value - 5)) }
      }}
    >
      {/* Background Track */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.12] transition-all group-hover:h-2">
        {/* Simple Accent Progress Fill */}
        <div
          className="h-full bg-accent shadow-accent-glow transition-all duration-75"
          style={{ width: `${pct}%` }}
        />
      </div>
      {/* Sleek Thumb Handle Knob */}
      {!disabled && (
        <div
          className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-accent shadow-accent-glow transition-transform group-hover:scale-125"
          style={{ left: `${pct}%` }}
        />
      )}
    </div>
  )
}
