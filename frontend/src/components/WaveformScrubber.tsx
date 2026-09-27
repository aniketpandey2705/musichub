import { useCallback, useRef, useEffect } from 'react'
import { usePlaybackProgress } from '@/utils/usePlaybackTime'

interface WaveformScrubberProps {
  /** Only used for seek calculations and initial render — NOT for driving animation */
  value?: number
  max: number
  disabled?: boolean
  onChange: (value: number) => void
  /**
   * When true, progress is driven by RAF via usePlaybackTime (no React re-renders).
   * When false, falls back to prop-based updates (for download progress, etc.)
   */
  useRAF?: boolean
  highlights?: { timestamp: number; count: number }[]
}

export function WaveformScrubber({ value = 0, max, disabled = false, onChange, useRAF = false, highlights = [] }: WaveformScrubberProps) {
  const fillRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const durationRef = useRef<HTMLSpanElement>(null)

  // RAF-driven progress — bypasses React entirely
  if (useRAF) {
    usePlaybackProgress(fillRef, timeRef, durationRef, thumbRef, max)
  }

  // Prop-driven fallback — for when useRAF is false (or for initial render)
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0

  useEffect(() => {
    if (!useRAF && fillRef.current) {
      fillRef.current.style.transform = `scaleX(${pct})`
    }
    if (!useRAF && thumbRef.current) {
      thumbRef.current.style.left = `${pct * 100}%`
    }
  }, [pct, useRAF])

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (disabled) return
      const rect = e.currentTarget.getBoundingClientRect()
      const newTime = Math.max(0, Math.min(max, ((e.clientX - rect.left) / rect.width) * max))
      onChange(newTime)
    },
    [disabled, max, onChange]
  )

  // Support drag-to-seek
  const isDragging = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (disabled) return
      isDragging.current = true
      const rect = e.currentTarget.getBoundingClientRect()
      const newTime = Math.max(0, Math.min(max, ((e.clientX - rect.left) / rect.width) * max))
      onChange(newTime)

      const handleMouseMove = (ev: MouseEvent) => {
        if (!isDragging.current || !containerRef.current) return
        const r = containerRef.current.getBoundingClientRect()
        const t = Math.max(0, Math.min(max, ((ev.clientX - r.left) / r.width) * max))
        onChange(t)
      }

      const handleMouseUp = () => {
        isDragging.current = false
        window.removeEventListener('mousemove', handleMouseMove)
        window.removeEventListener('mouseup', handleMouseUp)
      }

      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
    },
    [disabled, max, onChange]
  )

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      className={`group relative flex h-5 w-full items-center ${disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
      role="slider"
      aria-label="Playback position"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (disabled) return
        if (e.key === 'ArrowRight') { e.preventDefault(); onChange(Math.min(max, (value || 0) + 5)) }
        if (e.key === 'ArrowLeft')  { e.preventDefault(); onChange(Math.max(0, (value || 0) - 5)) }
      }}
    >
      {/* Background Track */}
      <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/20 transition-[height] duration-150 group-hover:h-1.5">
        {highlights.map(h => (
          <div
            key={h.timestamp}
            className="absolute top-0 bottom-0 bg-accent w-1 opacity-60 mix-blend-screen"
            style={{ left: `${(h.timestamp / max) * 100}%` }}
            title={`${h.count} liked this part`}
          />
        ))}
        {/* Progress Fill — GPU-composited via scaleX transform */}
        <div
          ref={fillRef}
          className="h-full bg-white progress-fill-gpu"
          style={{ transform: `scaleX(${useRAF ? 0 : pct})` }}
        />
      </div>
      {/* Sleek Thumb Handle Knob */}
      {!disabled && (
        <div
          ref={thumbRef}
          className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 rounded-full bg-white opacity-0 transition-opacity group-hover:opacity-100 group-hover:scale-110 shadow-md"
          style={{ left: useRAF ? '0%' : `${pct * 100}%` }}
        />
      )}
    </div>
  )
}
