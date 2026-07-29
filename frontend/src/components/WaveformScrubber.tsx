import { useEffect, useRef, useState, useCallback } from 'react'

interface WaveformScrubberProps {
  value: number
  max: number
  disabled?: boolean
  onChange: (value: number) => void
}

// accent.DEFAULT token — #c8773a (burnt amber)
const ACCENT = '#c8773a'
// border.default token — unplayed bars
const UNPLAYED = '#3d342b'
// accent at 40% opacity — slightly warmer unplayed hint when hovered
const ACCENT_DIM = 'rgba(200,119,58,0.28)'

export function WaveformScrubber({ value, max, disabled = false, onChange }: WaveformScrubberProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [canvasWidth, setCanvasWidth] = useState(520)
  const [hoverValue, setHoverValue] = useState<number | null>(null)
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0

  // ResizeObserver — keeps canvas resolution in sync with actual container width
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width && width > 0) setCanvasWidth(Math.floor(width))
    })
    ro.observe(container)
    return () => ro.disconnect()
  }, [])

  // Draw waveform bars
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Match canvas pixel buffer to logical size (avoids blurry bars on HiDPI)
    const dpr = window.devicePixelRatio || 1
    canvas.width = canvasWidth * dpr
    canvas.height = 28 * dpr
    ctx.scale(dpr, dpr)

    const width = canvasWidth
    const height = 28
    ctx.clearRect(0, 0, width, height)

    const bars = Math.min(80, Math.max(40, Math.floor(width / 6)))
    const gap = 2
    const barWidth = Math.max(1.5, Math.floor((width - gap * (bars - 1)) / bars))

    // Deterministic pseudo-waveform (same pattern on every render)
    for (let i = 0; i < bars; i++) {
      const x = i * (barWidth + gap)
      const wave = 0.3 + Math.abs(Math.sin(i * 0.47) * 0.48) + Math.abs(Math.sin(i * 0.13) * 0.22)
      const barH = Math.max(3, Math.min(height - 4, wave * (height - 4)))
      const isPlayed = i / bars <= pct

      // Hover region gets a warmer preview tint
      const isHovered = hoverValue !== null && max > 0 && i / bars <= hoverValue / max

      if (isPlayed) {
        ctx.fillStyle = ACCENT
      } else if (isHovered) {
        ctx.fillStyle = ACCENT_DIM
      } else {
        ctx.fillStyle = UNPLAYED
      }

      ctx.beginPath()
      ctx.roundRect?.(x, (height - barH) / 2, barWidth, barH, 1.5) ??
        ctx.rect(x, (height - barH) / 2, barWidth, barH)
      ctx.fill()
    }

    // Playhead cursor line
    if (hoverValue !== null && max > 0) {
      const x = (hoverValue / max) * width
      ctx.fillStyle = 'rgba(240,232,220,0.7)'
      ctx.fillRect(Math.floor(x), 0, 1, height)
    }
  }, [hoverValue, max, pct, canvasWidth])

  const readValue = useCallback(
    (event: React.PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect()
      return Math.max(0, Math.min(max, ((event.clientX - rect.left) / rect.width) * max))
    },
    [max]
  )

  return (
    <div
      ref={containerRef}
      className={`relative h-7 w-full rounded ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
      onPointerMove={(e) => !disabled && setHoverValue(readValue(e))}
      onPointerLeave={() => setHoverValue(null)}
      onClick={(e) => !disabled && onChange(readValue(e))}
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
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '28px' }}
        className="rounded"
        aria-hidden="true"
      />
      {hoverValue !== null && (
        <div
          className="pointer-events-none absolute -top-6 rounded bg-bg-overlay px-1.5 py-0.5 text-2xs text-text-secondary"
          style={{
            left: `min(calc(${(hoverValue / Math.max(max, 1)) * 100}% - 16px), calc(100% - 34px))`,
          }}
        >
          {Math.floor(hoverValue / 60)}:{String(Math.floor(hoverValue % 60)).padStart(2, '0')}
        </div>
      )}
    </div>
  )
}
