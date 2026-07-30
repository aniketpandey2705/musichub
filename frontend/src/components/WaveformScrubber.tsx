import { useEffect, useRef, useState, useCallback } from 'react'

interface WaveformScrubberProps {
  value: number
  max: number
  disabled?: boolean
  onChange: (value: number) => void
}

const TRACK_COLOR   = '#FAFAFA'
const BORDER_COLOR  = '#111111'
const HOVER_DIM     = 'rgba(0,0,0,0.15)'

export function WaveformScrubber({ value, max, disabled = false, onChange }: WaveformScrubberProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef    = useRef<HTMLCanvasElement>(null)
  const [canvasWidth, setCanvasWidth] = useState(520)
  const [hoverValue, setHoverValue]   = useState<number | null>(null)
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0

  // ResizeObserver — keeps canvas resolution in sync with container width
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

  // Draw neo-brutalist waveform bars
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr    = window.devicePixelRatio || 1
    const height = 36
    canvas.width  = canvasWidth * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)

    const width = canvasWidth
    ctx.clearRect(0, 0, width, height)

    const bars    = Math.min(80, Math.max(40, Math.floor(width / 7)))
    const gap     = 3
    const barWidth = Math.max(2, Math.floor((width - gap * (bars - 1)) / bars))

    // Thick border track background
    ctx.fillStyle = '#FAFAFA'
    ctx.strokeStyle = BORDER_COLOR
    ctx.lineWidth = 2
    const trackH = 8
    const trackY = (height - trackH) / 2
    ctx.beginPath()
    ctx.roundRect?.(0, trackY, width, trackH, 4) ?? ctx.rect(0, trackY, width, trackH)
    ctx.fill()
    ctx.stroke()

    // Accent fill
    const playedW = Math.floor(pct * width)
    if (playedW > 0) {
      ctx.fillStyle = 'var(--accent-primary, #111111)'
      // Use inline approach since ctx doesn't support CSS vars
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#111111'
      ctx.beginPath()
      ctx.roundRect?.(0, trackY, playedW, trackH, 4) ?? ctx.rect(0, trackY, playedW, trackH)
      ctx.fill()
    }

    // Waveform bars
    for (let i = 0; i < bars; i++) {
      const x      = i * (barWidth + gap)
      const wave   = 0.25 + Math.abs(Math.sin(i * 0.47) * 0.5) + Math.abs(Math.sin(i * 0.13) * 0.25)
      const barH   = Math.max(4, Math.min(height - 8, wave * (height - 8)))
      const isPlayed  = i / bars <= pct
      const isHovered = hoverValue !== null && max > 0 && i / bars <= hoverValue / max

      const accentColor = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#111111'

      ctx.fillStyle = isPlayed
        ? accentColor
        : isHovered
          ? HOVER_DIM
          : TRACK_COLOR
      ctx.strokeStyle = BORDER_COLOR
      ctx.lineWidth = 1.5

      ctx.beginPath()
      ctx.roundRect?.(x, (height - barH) / 2, barWidth, barH, 2) ??
        ctx.rect(x, (height - barH) / 2, barWidth, barH)
      ctx.fill()
      ctx.stroke()
    }

    // Playhead thumb — large, bordered
    if (!disabled) {
      const thumbX = Math.floor(pct * width)
      const thumbR = 8
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#111111'
      ctx.strokeStyle = BORDER_COLOR
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(thumbX, height / 2, thumbR, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }

    // Hover cursor line
    if (hoverValue !== null && max > 0) {
      const x = (hoverValue / max) * width
      ctx.fillStyle = 'rgba(17,17,17,0.5)'
      ctx.fillRect(Math.floor(x), 0, 2, height)
    }
  }, [hoverValue, max, pct, canvasWidth, disabled])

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
      className={`relative h-9 w-full rounded-xl ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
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
        style={{ width: '100%', height: '36px' }}
        aria-hidden="true"
      />
      {hoverValue !== null && (
        <div
          className="pointer-events-none absolute -top-8 rounded-nb border-3 border-nb-black bg-nb-black px-2 py-1 text-xs font-bold text-nb-white shadow-nb"
          style={{
            left: `min(calc(${(hoverValue / Math.max(max, 1)) * 100}% - 18px), calc(100% - 38px))`,
          }}
        >
          {Math.floor(hoverValue / 60)}:{String(Math.floor(hoverValue % 60)).padStart(2, '0')}
        </div>
      )}
    </div>
  )
}
