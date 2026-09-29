import { useCallback, useRef, useEffect, useState } from 'react'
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
  highlights?: { timestamp: number; count: number; is_liked_by_me?: boolean }[]
  onMarkHighlight?: (timestamp: number) => void
  onRemoveHighlight?: (timestamp: number) => void
}

const ProThumbsUpIcon = ({ isLiked, className }: { isLiked: boolean, className?: string }) => (
  isLiked ? (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M7.493 18.532v-10.7a1.5 1.5 0 0 1 1.056-1.428l5.247-1.574a3 3 0 0 1 3.766 2.012l1.698 6.792a3 3 0 0 1-2.91 3.727H11.666v.82a3 3 0 0 1-5.748 1.258l-.425-1.907zM2.25 7.5A2.25 2.25 0 0 1 4.5 5.25h1.164v13.5H4.5A2.25 2.25 0 0 1 2.25 16.5v-9z" />
    </svg>
  ) : (
    <svg fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.633 10.25c.806 0 1.533-.446 2.031-1.08a9.041 9.041 0 012.861-2.4c.723-.384 1.35-.956 1.653-1.715a4.498 4.498 0 00.322-1.672V3a.75.75 0 01.75-.75 2.25 2.25 0 012.25 2.25c0 1.152-.26 2.243-.723 3.218-.266.558.107 1.282.725 1.282m0 0h3.126c1.026 0 1.945.694 2.054 1.715.045.422.068.85.068 1.285a11.95 11.95 0 01-2.649 7.521c-.388.482-.987.729-1.605.729H13.48c-.483 0-.964-.078-1.423-.23l-3.114-1.04a4.501 4.501 0 00-1.423-.23H5.904m10.598-9.75H14.25M5.904 18.5c.083.205.173.405.28.602.197.363.633.565 1.05.565h.923" />
    </svg>
  )
)

export function WaveformScrubber(props: WaveformScrubberProps) {
  const { value = 0, max, disabled = false, onChange, useRAF = false, highlights = [] } = props
  const fillRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const durationRef = useRef<HTMLSpanElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const isDragging = useRef(false)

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

  const [hoverPct, setHoverPct] = useState<number | null>(null)
  
  const handleMouseMoveInternal = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const p = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    setHoverPct(p)
  }, [disabled])

  const handleMouseLeaveInternal = useCallback(() => {
    if (!isDragging.current) setHoverPct(null)
  }, [])
  
  const hoverTime = hoverPct !== null ? hoverPct * max : 0
  const isHoverLiked = highlights.some(h => h.timestamp === Math.floor(hoverTime) && h.is_liked_by_me)
  
  const handleHighlightClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation() // Prevent seeking
    const t = Math.floor(hoverTime)
    if (isHoverLiked) {
      props.onRemoveHighlight?.(t)
    } else {
      props.onMarkHighlight?.(t)
    }
  }, [hoverTime, isHoverLiked, props])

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
      onMouseMove={handleMouseMoveInternal}
      onMouseLeave={handleMouseLeaveInternal}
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

      {/* Hover Floating Button */}
      {hoverPct !== null && !disabled && (
        <div 
          className="absolute pointer-events-auto z-50 flex flex-col items-center justify-center -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          style={{ left: `${hoverPct * 100}%`, bottom: '20px' }}
        >
          <button 
            onClick={handleHighlightClick}
            className="flex items-center gap-1.5 px-2 py-1 rounded bg-black/90 backdrop-blur border border-white/20 text-white text-[10px] font-bold shadow-xl hover:bg-black hover:border-white/40 hover:scale-105 transition-all whitespace-nowrap btn-press"
          >
            <ProThumbsUpIcon isLiked={isHoverLiked} className={`h-3 w-3 ${isHoverLiked ? 'text-accent' : 'text-white/60'}`} />
            {isHoverLiked ? 'Remove Highlight' : 'Like this part?'}
          </button>
          <div className="w-2 h-2 bg-black/90 border-r border-b border-white/20 rotate-45 -mt-1.5" />
        </div>
      )}
    </div>
  )
}
