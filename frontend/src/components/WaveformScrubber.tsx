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
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/20 transition-all group-hover:h-1.5">
        {/* Simple White Progress Fill */}
        <div
          className="h-full bg-white transition-all duration-75"
          style={{ width: `${pct}%` }}
        />
      </div>
      {/* Sleek Thumb Handle Knob */}
      {!disabled && (
        <div
          className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 rounded-full bg-white opacity-0 transition-all group-hover:opacity-100 group-hover:scale-110 shadow-md"
          style={{ left: `${pct}%` }}
        />
      )}
    </div>
  )
}
