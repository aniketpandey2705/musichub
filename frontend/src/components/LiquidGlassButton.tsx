import React, { useId, useMemo, useRef, useState } from 'react'
import { useThemeStore } from '@/stores/themeStore'

const LENS_CACHE = new Map<string, string>()

/**
 * Generates (and caches) a smooth convex-lens / rounded-bezel displacement map data URL.
 * Red channel = X displacement, Green channel = Y displacement (128 = neutral).
 */
export function getLensDisplacementMap(width: number, height: number, radius: number): string {
  if (typeof document === 'undefined') return ''
  const key = `${width}x${height}:${radius}`
  const cached = LENS_CACHE.get(key)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const img = ctx.createImageData(width, height)
  const data = img.data
  const r = Math.min(radius, width / 2, height / 2)
  const bezel = Math.min(width, height) * 0.34

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5
      const py = y + 0.5
      const cx = Math.max(r, Math.min(width - r, px))
      const cy = Math.max(r, Math.min(height - r, py))
      const dx = px - cx
      const dy = py - cy
      const distFromCornerCenter = Math.hypot(dx, dy)

      const edgeDistX = Math.min(px, width - px)
      const edgeDistY = Math.min(py, height - py)
      const distToEdge =
        px < r || px > width - r || py < r || py > height - r
          ? Math.max(0, r - distFromCornerCenter)
          : Math.min(edgeDistX, edgeDistY)

      const t = Math.max(0, Math.min(1, 1 - distToEdge / bezel))
      const curve = t * t * (2 - t)

      const nx = (px - width / 2) / (width / 2)
      const ny = (py - height / 2) / (height / 2)
      const len = Math.hypot(nx, ny) || 1

      const dispX = 128 + (nx / len) * curve * 127
      const dispY = 128 + (ny / len) * curve * 127

      const idx = (y * width + x) * 4
      data[idx] = Math.round(Math.max(0, Math.min(255, dispX)))
      data[idx + 1] = Math.round(Math.max(0, Math.min(255, dispY)))
      data[idx + 2] = 128
      data[idx + 3] = 255
    }
  }

  ctx.putImageData(img, 0, 0)
  const url = canvas.toDataURL('image/png')
  LENS_CACHE.set(key, url)
  return url
}

function LiquidGlassFilter({
  filterId,
  displacementUrl,
  refraction,
  blur,
}: {
  filterId: string
  displacementUrl: string
  refraction: number
  blur: number
}) {
  if (!displacementUrl) return null
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      style={{ position: 'absolute', pointerEvents: 'none' }}
    >
      <defs>
        <filter
          id={filterId}
          x="-12%"
          y="-12%"
          width="124%"
          height="124%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={displacementUrl}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lensMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lensMap"
            scale={refraction}
            xChannelSelector="R"
            yChannelSelector="G"
            result="refracted"
          />
          {blur > 0 && <feGaussianBlur in="refracted" stdDeviation={blur} />}
        </filter>
      </defs>
    </svg>
  )
}

export interface LiquidGlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode
  refraction?: number
  radius?: number
  className?: string
}

export function LiquidGlassButton({
  children,
  refraction = 22,
  radius = 999,
  className = '',
  style,
  onMouseMove,
  onMouseLeave,
  ...props
}: LiquidGlassButtonProps) {
  const uid = useId().replace(/:/g, '')
  const filterId = `liquid-glass-${uid}`
  const isLight = useThemeStore((s) => s.theme === 'light')
  const btnRef = useRef<HTMLButtonElement>(null)
  const [glare, setGlare] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 25,
    active: false,
  })

  const displacementUrl = useMemo(
    () => getLensDisplacementMap(220, 64, radius >= 999 ? 32 : radius),
    [radius]
  )

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = btnRef.current?.getBoundingClientRect()
    if (rect) {
      setGlare({
        x: ((e.clientX - rect.left) / rect.width) * 100,
        y: ((e.clientY - rect.top) / rect.height) * 100,
        active: true,
      })
    }
    onMouseMove?.(e)
  }

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    setGlare((g) => ({ ...g, active: false }))
    onMouseLeave?.(e)
  }

  return (
    <button
      ref={btnRef}
      type="button"
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative overflow-hidden select-none transition-transform duration-200 ease-out active:scale-95 hover:scale-[1.03] cursor-pointer ${className}`}
      style={{
        borderRadius: radius,
        backdropFilter: `blur(20px) saturate(200%) brightness(${isLight ? 1.05 : 1.15})`,
        WebkitBackdropFilter: `blur(20px) saturate(200%) brightness(${isLight ? 1.05 : 1.15})`,
        background: isLight
          ? 'linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.16) 50%, rgba(255,255,255,0.28) 100%)'
          : 'linear-gradient(135deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 50%, rgba(255,255,255,0.10) 100%)',
        boxShadow: isLight
          ? '0 12px 36px rgba(0,0,0,0.14), inset 0 1.5px 1px rgba(255,255,255,0.92), inset 0 -1.5px 2px rgba(0,0,0,0.08)'
          : '0 14px 40px rgba(0,0,0,0.50), inset 0 1.5px 1px rgba(255,255,255,0.45), inset 0 -1.5px 2px rgba(255,255,255,0.12)',
        border: isLight
          ? '1px solid rgba(255,255,255,0.75)'
          : '1px solid rgba(255,255,255,0.24)',
        ...style,
      }}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: glare.active ? 1 : 0.4,
          background: `radial-gradient(circle 90px at ${glare.x}% ${glare.y}%, rgba(255,255,255,${
            isLight ? 0.55 : 0.34
          }) 0%, transparent 75%)`,
        }}
      />
      <span className="relative z-10 flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  )
}

export interface LiquidGlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  refraction?: number
  radius?: number
  blur?: number
}

/**
 * Reusable Liquid Glass container for floating bars, drawers, and notification cards.
 */
export function LiquidGlassSurface({
  children,
  radius = 18,
  blur = 16,
  className = '',
  style,
  ...props
}: LiquidGlassSurfaceProps) {
  const isLight = useThemeStore((s) => s.theme === 'light')
  const blurPx = blur

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        borderRadius: radius,
        backdropFilter: `blur(${blurPx}px) saturate(200%) brightness(${isLight ? 1.05 : 1.15})`,
        WebkitBackdropFilter: `blur(${blurPx}px) saturate(200%) brightness(${isLight ? 1.05 : 1.15})`,
        background: isLight
          ? 'linear-gradient(135deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.18) 55%, rgba(255,255,255,0.30) 100%)'
          : 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 55%, rgba(255,255,255,0.08) 100%)',
        boxShadow: isLight
          ? '0 16px 48px rgba(0,0,0,0.10), inset 0 1.5px 1px rgba(255,255,255,0.92), inset 0 -1px 2px rgba(0,0,0,0.06)'
          : '0 18px 50px rgba(0,0,0,0.45), inset 0 1.5px 1px rgba(255,255,255,0.38), inset 0 -1px 2px rgba(255,255,255,0.10)',
        border: isLight
          ? '1px solid rgba(255,255,255,0.70)'
          : '1px solid rgba(255,255,255,0.22)',
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  )
}
