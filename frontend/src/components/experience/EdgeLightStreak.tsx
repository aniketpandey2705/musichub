import { memo, useEffect, useRef } from 'react'
import { getAudioReactiveMetrics } from '@/utils/audioAnalyser'

export interface EdgeLightStreakProps {
  active?: boolean
  audioReactive?: boolean
  primaryColor?: string
  secondaryColor?: string
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6 && clean.length !== 3) return `rgba(255, 45, 85, ${alpha})`
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const num = parseInt(full, 16)
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`
}

/**
 * Luminous Edge Light Streak
 * - In Experience Mode (audioReactive=false): classic steady rotating 3.5px perimeter beam
 * - In Depth Mode (audioReactive=true): rotating gradient beam with subtle organic
 *   waves along the inner edge, audio-driven speed, and occasional reversals
 */
export const EdgeLightStreak = memo(function EdgeLightStreak({
  active = true,
  audioReactive = false,
  primaryColor = '#FF2D55',
  secondaryColor = '#FF6B81',
}: EdgeLightStreakProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const colorRef = useRef({ primaryColor, secondaryColor })
  colorRef.current = { primaryColor, secondaryColor }

  useEffect(() => {
    if (!active || !audioReactive) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let width = 0
    let height = 0
    let smoothBass = 0
    let rollingBass = 0
    let smoothMid = 0
    let angle = 0
    let targetDir = 1
    let currentVel = 24
    let lastFlipTime = 0
    let reverseUntil = 0
    let waveTime = 0
    let lastNow = performance.now()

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

    const traceWavyRing = (basePad: number, waveAmp: number, t: number) => {
      const segH = 44
      const segV = 28
      const innerPts: { x: number; y: number }[] = []

      const waveAt = (u: number, seed: number) => {
        const w1 = Math.sin(u * Math.PI * 5.0 + t * 1.4 + seed)
        const w2 = Math.cos(u * Math.PI * 9.0 - t * 2.1 + seed * 1.7) * 0.55
        const w3 = Math.sin(u * Math.PI * 14.0 + t * 2.9 + seed * 0.6) * 0.3
        return Math.max(0, (w1 + w2 + w3) * 0.35 + 0.55)
      }

      // Top edge (left -> right)
      for (let i = 0; i < segH; i++) {
        const u = i / segH
        const d = basePad + waveAt(u, 0.3) * waveAmp
        innerPts.push({ x: u * width, y: d })
      }
      // Right edge (top -> bottom)
      for (let i = 0; i < segV; i++) {
        const u = i / segV
        const d = basePad + waveAt(u, 2.1) * waveAmp
        innerPts.push({ x: width - d, y: u * height })
      }
      // Bottom edge (right -> left)
      for (let i = 0; i < segH; i++) {
        const u = i / segH
        const d = basePad + waveAt(u, 4.4) * waveAmp
        innerPts.push({ x: (1 - u) * width, y: height - d })
      }
      // Left edge (bottom -> top)
      for (let i = 0; i < segV; i++) {
        const u = i / segV
        const d = basePad + waveAt(u, 5.8) * waveAmp
        innerPts.push({ x: d, y: (1 - u) * height })
      }

      ctx.beginPath()
      // Outer screen boundary
      ctx.rect(0, 0, width, height)

      // Smooth wavy inner cutout
      const last = innerPts[innerPts.length - 1]
      const first = innerPts[0]
      ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5)
      for (let i = 0; i < innerPts.length; i++) {
        const curr = innerPts[i]
        const next = innerPts[(i + 1) % innerPts.length]
        ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5)
      }
      ctx.closePath()
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001))
      lastNow = now

      const { subBass, bass, mid } = getAudioReactiveMetrics()
      const rawBass = subBass * 0.65 + bass * 0.35
      smoothBass += (rawBass - smoothBass) * (rawBass > smoothBass ? 0.45 : 0.14)
      rollingBass += (smoothBass - rollingBass) * 0.05
      smoothMid += (mid - smoothMid) * (mid > smoothMid ? 0.4 : 0.14)

      const kick = Math.max(0, (smoothBass - rollingBass * 0.86) * 3.6)

      if (targetDir === -1 && now > reverseUntil) {
        targetDir = 1
      } else if (targetDir === 1 && kick > 0.72 && now - lastFlipTime > 2800) {
        targetDir = -1
        lastFlipTime = now
        reverseUntil = now + 1600
      }

      const speed = 22 + smoothMid * 28 + smoothBass * 22
      const targetVel = targetDir * speed
      currentVel += (targetVel - currentVel) * 0.07
      angle = (angle + currentVel * dt) % 360
      waveTime += dt * (0.9 + smoothMid * 1.1 + smoothBass * 0.8)

      ctx.clearRect(0, 0, width, height)

      const { primaryColor: p, secondaryColor: s } = colorRef.current
      const rad = (angle * Math.PI) / 180
      const grad = ctx.createConicGradient(rad, width * 0.5, height * 0.5)
      grad.addColorStop(0.0, 'rgba(0,0,0,0)')
      grad.addColorStop(0.5, hexToRgba(p, 0))
      grad.addColorStop(0.58, hexToRgba(p, 0.14))
      grad.addColorStop(0.68, hexToRgba(p, 0.38))
      grad.addColorStop(0.79, hexToRgba(s, 0.72))
      grad.addColorStop(0.89, s)
      grad.addColorStop(0.955, p)
      grad.addColorStop(0.978, '#FFFFFF')
      grad.addColorStop(0.992, p)
      grad.addColorStop(1.0, 'rgba(0,0,0,0)')

      // Pass 1: Diffused inner-edge gradient glow
      const diffusedPad = 4.5 + smoothBass * 4.5
      const diffusedAmp = 4.5 + smoothBass * 5.5
      ctx.filter = `blur(${(6 + smoothBass * 4).toFixed(1)}px)`
      ctx.globalAlpha = 0.55 + smoothBass * 0.32
      traceWavyRing(diffusedPad, diffusedAmp, waveTime)
      ctx.fillStyle = grad
      ctx.fill('evenodd')

      // Pass 2: Crisp wavy core edge line
      const corePad = 2.4 + smoothBass * 1.2
      const coreAmp = 2.8 + smoothBass * 3.2
      ctx.filter = 'blur(1px)'
      ctx.globalAlpha = 0.86 + smoothBass * 0.14
      traceWavyRing(corePad, coreAmp, waveTime)
      ctx.fillStyle = grad
      ctx.fill('evenodd')

      ctx.filter = 'none'
      ctx.globalAlpha = 1

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
  }, [active, audioReactive])

  if (!active) return null

  // Experience Mode: original non-reactive steady beam
  if (!audioReactive) {
    const beamGradient = `conic-gradient(from 0deg at 50% 50%, 
      transparent 0deg, 
      transparent 180deg, 
      ${primaryColor}00 180deg, 
      ${primaryColor}12 210deg, 
      ${primaryColor}35 245deg, 
      ${secondaryColor}70 285deg, 
      ${secondaryColor} 320deg, 
      ${primaryColor} 344deg, 
      #FFFFFF 352deg, 
      ${primaryColor} 357deg, 
      transparent 360deg
    )`

    return (
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-30 select-none">
        <div
          className="w-full h-full relative"
          style={{
            filter: `drop-shadow(0 0 8px ${primaryColor}99) drop-shadow(0 0 20px ${primaryColor}55)`,
          }}
        >
          <div className="w-full h-full relative overflow-hidden edge-beam-container">
            <div
              className="absolute inset-[-150%] streak-beam-spin pointer-events-none"
              style={{ background: beamGradient }}
            />
          </div>
        </div>
      </div>
    )
  }

  // Depth Mode: wavy rotating gradient edge line
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-30 select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  )
})
