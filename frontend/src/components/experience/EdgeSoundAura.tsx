import { memo, useEffect, useRef } from 'react'
import { getAudioReactiveMetrics } from '@/utils/audioAnalyser'

export interface EdgeSoundAuraProps {
  active?: boolean
  primaryColor?: string
  secondaryColor?: string
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  if (clean.length !== 6 && clean.length !== 3) return [220, 38, 0]
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const num = parseInt(full, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  let h = 0
  let s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h /= 6
  }
  return [h, s, l]
}

function hslToRgba(h: number, s: number, l: number, alpha: number): string {
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const r = Math.round(hue2rgb(p, q, h + 1 / 3) * 255)
  const g = Math.round(hue2rgb(p, q, h) * 255)
  const b = Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function neonToneRgba(hex: string, targetLightness: number, alpha: number, fallbackHue = 0.88): string {
  const [r, g, b] = hexToRgb(hex)
  const [h, s] = rgbToHsl(r, g, b)
  // If album art is near-grayscale, use an electric neon fallback hue
  const neonH = s < 0.08 ? fallbackHue : h
  const neonS = 1.0
  const neonL = Math.max(0.28, Math.min(0.64, targetLightness))
  return hslToRgba(neonH, neonS, neonL, alpha)
}

type EdgeSide = 'top' | 'bottom' | 'left' | 'right'

interface PerimeterHotspot {
  pos: number // 0..1 around the full perimeter
  width: number
  strength: number
  target: number
  speed: number
}

function toPerimeterPos(side: EdgeSide, u: number): number {
  if (side === 'top') return u * 0.25
  if (side === 'right') return 0.25 + u * 0.25
  if (side === 'bottom') return 0.5 + (1 - u) * 0.25
  return 0.75 + (1 - u) * 0.25
}

function circularDist(a: number, b: number): number {
  const d = Math.abs(a - b)
  return d > 0.5 ? 1 - d : d
}

/**
 * Sound-reactive flowing plasma edge aura.
 * Renders broad, liquid, contour-hugging waves around the screen edges
 * that flow continuously at rest and swell deeper on bass hits,
 * keeping the center pure dark for crisp lyrics.
 */
export const EdgeSoundAura = memo(function EdgeSoundAura({
  active = true,
  primaryColor = '#e62200',
  secondaryColor = '#ff9500',
}: EdgeSoundAuraProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const colorsRef = useRef({ primaryColor, secondaryColor })
  colorsRef.current = { primaryColor, secondaryColor }

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let width = 0
    let height = 0
    let smoothBass = 0
    let rollingBass = 0
    let groovePulse = 0
    let sectionEnergy = 0
    let smoothCentroid = 0.25
    let percussionEnergy = 0
    let ripplePhase = 0
    let flowTime = 0
    let lastNow = performance.now()
    let lastHotspotTrigger = 0

    // 4 wandering hotspots around the screen perimeter so reactions emerge from random spots/sides
    const hotspots: PerimeterHotspot[] = [
      { pos: 0.12, width: 0.09, strength: 0.25, target: 0.25, speed: 0.018 },
      { pos: 0.38, width: 0.08, strength: 0.2, target: 0.2, speed: -0.022 },
      { pos: 0.64, width: 0.1, strength: 0.25, target: 0.25, speed: 0.015 },
      { pos: 0.88, width: 0.085, strength: 0.2, target: 0.2, speed: -0.019 },
    ]

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      width = Math.max(1, Math.floor(rect.width))
      height = Math.max(1, Math.floor(rect.height))
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const computeWaveProfile = (
      side: EdgeSide,
      baseDepth: number,
      amplitude: number,
      t: number,
      phaseShift: number,
      bins: Uint8Array,
      energy: number,
      percRipple: number,
      rPhase: number,
      activeHotspots: PerimeterHotspot[]
    ): number[] => {
      const segments = 48
      const depths: number[] = []
      const binLen = Math.max(1, bins.length)
      // Strictly sub-bass / kick bins only (~20-200Hz, no vocals)
      const bassSpan = Math.min(5, binLen)
      const isHorizontal = side === 'top' || side === 'bottom'

      for (let i = 0; i <= segments; i++) {
        const u = i / segments

        // Gentle corner softening without flattening into straight lines
        const cornerTaper = 0.6 + 0.4 * Math.sin(u * Math.PI)

        // Distinct wave signatures: top/bottom share one pattern, left/right share another
        const w1 = isHorizontal
          ? Math.sin(u * Math.PI * 3.2 + t * 1.35 + phaseShift)
          : Math.sin(u * Math.PI * 2.3 - t * 1.15 + phaseShift)
        const w2 = isHorizontal
          ? Math.cos(u * Math.PI * 5.7 - t * 2.05 + phaseShift * 1.3) * 0.65
          : Math.cos(u * Math.PI * 4.6 + t * 1.85 + phaseShift * 1.2) * 0.65
        const w3 = isHorizontal
          ? Math.sin(u * Math.PI * 9.5 + t * 2.85 + phaseShift * 0.7) * 0.35
          : Math.sin(u * Math.PI * 7.8 - t * 2.45 + phaseShift * 0.8) * 0.35

        // Percussion transient adds a travelling ripple along the wave contour (not size)
        const ripple = Math.sin(u * Math.PI * 6.0 - rPhase + phaseShift) * percRipple * 0.38

        // Lower baseline (0.55) so crests and troughs vary dramatically along each edge
        const waveShape = Math.max(0.06, (w1 + w2 + w3) * 0.45 + 0.55 + ripple)

        // Localized random perimeter hotspot boost (makes reaction emerge from random spots/sides)
        const perimPos = toPerimeterPos(side, u)
        let localBoost = 0
        for (let h = 0; h < activeHotspots.length; h++) {
          const hs = activeHotspots[h]
          const dist = circularDist(perimPos, hs.pos)
          if (dist < hs.width * 3) {
            localBoost += hs.strength * Math.exp(-(dist * dist) / (2 * hs.width * hs.width))
          }
        }
        localBoost = Math.min(1.4, localBoost)

        const binIdx = Math.floor(
          ((Math.sin(u * Math.PI * 2 + t * 0.5 + phaseShift) + 1) * 0.5) * (bassSpan - 1)
        )
        const binVal = (bins[binIdx] || 0) / 255

        const d =
          (baseDepth +
            waveShape * amplitude * (0.45 + energy * 0.35 + localBoost * 1.35) +
            binVal * amplitude * (0.2 + localBoost * 0.95)) *
          cornerTaper

        depths.push(Math.max(3, d))
      }

      return depths
    }

    const traceWaveFromProfile = (side: EdgeSide, depths: number[], scale: number) => {
      const segments = depths.length - 1
      const pts: { x: number; y: number }[] = []

      for (let i = 0; i <= segments; i++) {
        const u = i / segments
        const d = depths[i] * scale
        if (side === 'top') {
          pts.push({ x: u * width, y: d })
        } else if (side === 'bottom') {
          pts.push({ x: u * width, y: height - d })
        } else if (side === 'left') {
          pts.push({ x: d, y: u * height })
        } else {
          pts.push({ x: width - d, y: u * height })
        }
      }

      ctx.beginPath()
      if (side === 'top') {
        ctx.moveTo(0, 0)
        ctx.lineTo(pts[0].x, pts[0].y)
      } else if (side === 'bottom') {
        ctx.moveTo(0, height)
        ctx.lineTo(pts[0].x, pts[0].y)
      } else if (side === 'left') {
        ctx.moveTo(0, 0)
        ctx.lineTo(pts[0].x, pts[0].y)
      } else {
        ctx.moveTo(width, 0)
        ctx.lineTo(pts[0].x, pts[0].y)
      }

      for (let i = 0; i < pts.length - 1; i++) {
        const curr = pts[i]
        const next = pts[i + 1]
        const mx = (curr.x + next.x) * 0.5
        const my = (curr.y + next.y) * 0.5
        ctx.quadraticCurveTo(curr.x, curr.y, mx, my)
      }
      const last = pts[pts.length - 1]
      ctx.lineTo(last.x, last.y)

      if (side === 'top') {
        ctx.lineTo(width, 0)
      } else if (side === 'bottom') {
        ctx.lineTo(width, height)
      } else if (side === 'left') {
        ctx.lineTo(0, height)
      } else {
        ctx.lineTo(width, height)
      }
      ctx.closePath()
    }

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001))
      lastNow = now

      const metrics = getAudioReactiveMetrics()

      // 1. Sub-bass kick -> smooth tempo-like attack-hold-decay groove (never jittery)
      const rawBass = metrics.subBass * 0.8 + metrics.bass * 0.2
      smoothBass += (rawBass - smoothBass) * (rawBass > smoothBass ? 0.45 : 0.16)
      rollingBass += (smoothBass - rollingBass) * 0.08
      const bassKick = Math.max(0, (smoothBass - rollingBass * 0.9) * 3.6)
      const targetGroove = Math.min(1.0, bassKick)
      groovePulse += (targetGroove - groovePulse) * (targetGroove > groovePulse ? 0.38 : 0.085)

      // 2. Macro song section energy (slow 2.5s envelope: verse vs chorus/drop)
      const macroRaw = Math.min(1, metrics.subBass * 0.55 + metrics.overall * 0.45 + metrics.flux * 0.25)
      sectionEnergy += (macroRaw - sectionEnergy) * 0.018

      // 3. Spectral brightness (warm/dark vs bright/airy instrumentation)
      smoothCentroid += (metrics.centroid - smoothCentroid) * 0.03

      // 4. Percussion transient flux (snare/hats -> travelling wave ripple, ignores steady vocals)
      const targetPerc = metrics.percussionFlux > 0.14 ? metrics.percussionFlux : 0
      percussionEnergy += (targetPerc - percussionEnergy) * (targetPerc > percussionEnergy ? 0.5 : 0.12)
      ripplePhase += dt * (2.5 + percussionEnergy * 7.0)

      // Combined musical energy: section presence + smooth beat groove
      const musicalEnergy = Math.min(1.0, sectionEnergy * 0.38 + groovePulse * 0.72)

      // Trigger 1-2 random perimeter hotspots on bass kicks / percussion hits
      if ((bassKick > 0.32 || percussionEnergy > 0.35) && now - lastHotspotTrigger > 170) {
        lastHotspotTrigger = now
        const pickCount = bassKick > 0.55 ? 2 : 1
        for (let k = 0; k < pickCount; k++) {
          const hs = hotspots[Math.floor(Math.random() * hotspots.length)]
          // Jump quiet hotspots to a fresh random spot around the edges
          if (hs.strength < 0.35) {
            hs.pos = Math.random()
            hs.width = 0.055 + Math.random() * 0.065
            hs.speed = (Math.random() > 0.5 ? 1 : -1) * (0.015 + Math.random() * 0.03)
          }
          hs.target = Math.min(1.25, 0.55 + groovePulse * 0.65 + percussionEnergy * 0.25)
        }
      }

      // Drift and smooth all hotspots
      for (let i = 0; i < hotspots.length; i++) {
        const hs = hotspots[i]
        hs.pos = (hs.pos + hs.speed * dt + 1) % 1
        hs.target = Math.max(0.08 + sectionEnergy * 0.14, hs.target * 0.94)
        hs.strength += (hs.target - hs.strength) * (hs.target > hs.strength ? 0.35 : 0.07)
      }

      // Flow speed responds to song section mood + groove
      flowTime += dt * (0.85 + sectionEnergy * 0.95 + groovePulse * 0.65)

      const { primaryColor: pColor, secondaryColor: sColor } = colorsRef.current

      // Pure deep black center
      ctx.globalCompositeOperation = 'source-over'
      ctx.filter = 'none'
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, width, height)

      const minDim = Math.min(width, height)

      // Thin base at the edge + musical groove & section swells
      const topBottomBase = minDim * (0.001 + musicalEnergy * 0.004)
      const topBottomAmp = minDim * (0.013 + musicalEnergy * 0.022)
      const sideBase = minDim * (0.001 + musicalEnergy * 0.003)
      const sideAmp = minDim * (0.008 + musicalEnergy * 0.015)

      const edgeConfigs: { side: EdgeSide; base: number; amp: number; phase: number }[] = [
        { side: 'top', base: topBottomBase, amp: topBottomAmp, phase: 0.0 },
        { side: 'bottom', base: topBottomBase, amp: topBottomAmp, phase: 0.0 },
        { side: 'left', base: sideBase, amp: sideAmp, phase: 1.7 },
        { side: 'right', base: sideBase, amp: sideAmp, phase: 1.7 },
      ]

      const profiles = edgeConfigs.map((cfg) => ({
        side: cfg.side,
        depths: computeWaveProfile(
          cfg.side,
          cfg.base,
          cfg.amp,
          flowTime,
          cfg.phase,
          metrics.bins,
          musicalEnergy,
          percussionEnergy,
          ripplePhase,
          hotspots
        ),
      }))

      // Brightness subtly shifts rim warmth without overpowering dark primary color
      const rimReach = 0.08 + smoothCentroid * 0.08

      const createSmoothGradient = (side: EdgeSide, maxD: number, alpha: number) => {
        let grad: CanvasGradient
        if (side === 'top') grad = ctx.createLinearGradient(0, 0, 0, maxD)
        else if (side === 'bottom') grad = ctx.createLinearGradient(0, height, 0, height - maxD)
        else if (side === 'left') grad = ctx.createLinearGradient(0, 0, maxD, 0)
        else grad = ctx.createLinearGradient(width, 0, width - maxD, 0)

        grad.addColorStop(0, neonToneRgba(sColor, 0.6, Math.min(1, (0.86 + smoothCentroid * 0.14) * alpha), 0.52))
        grad.addColorStop(rimReach, neonToneRgba(sColor, 0.54, Math.min(1, 0.52 * alpha), 0.52))
        grad.addColorStop(0.28, neonToneRgba(pColor, 0.48, Math.min(1, 0.94 * alpha), 0.92))
        grad.addColorStop(0.62, neonToneRgba(pColor, 0.4, Math.min(1, 0.56 * alpha), 0.92))
        grad.addColorStop(0.88, neonToneRgba(pColor, 0.34, Math.min(1, 0.2 * alpha), 0.92))
        grad.addColorStop(1, neonToneRgba(pColor, 0.32, 0, 0.92))
        return grad
      }

      // Pass 1: Extra-diffused neon outer glow feathering into black
      ctx.filter = 'blur(24px) saturate(1.75)'
      for (const p of profiles) {
        const maxD = Math.max(...p.depths) * 1.55
        ctx.fillStyle = createSmoothGradient(p.side, maxD, 0.42 + musicalEnergy * 0.58)
        traceWaveFromProfile(p.side, p.depths, 1.55)
        ctx.fill()
      }

      // Pass 2: Electric neon gradient wave body
      ctx.filter = 'blur(10px) saturate(1.75)'
      for (const p of profiles) {
        const maxD = Math.max(...p.depths) * 1.05
        ctx.fillStyle = createSmoothGradient(p.side, maxD, 0.56 + musicalEnergy * 0.44)
        traceWaveFromProfile(p.side, p.depths, 0.98)
        ctx.fill()
      }

      ctx.filter = 'none'
      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
  }, [active])

  if (!active) return null

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-10 select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  )
})
