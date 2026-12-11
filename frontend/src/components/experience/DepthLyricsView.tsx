import { memo, useEffect, useMemo, useRef } from 'react'
import { playbackTimeRef } from '@/utils/usePlaybackTime'
import type { ProcessedLine } from './types'
import { cleanText } from './lyricsUtils'

export interface DepthLyricsViewProps {
  processedLines: ProcessedLine[]
  activeLineIdx: number
  activeWordIdx: number
  lyricsOffset?: number
  seek: (time: number) => void
  textColor?: string
  songColor?: string
  songSecondaryColor?: string
}

interface FlatWord {
  id: string
  globalIdx: number
  text: string
  startTime: number
  endTime: number
  side: -1 | 1
  zJitter: number
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function seededUnit(idx: number): number {
  const x = Math.sin(idx * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Inside-to-Outside Z-Axis Depth Lyrics ("Depth" Mode)
 * - Words emerge small and slightly above center along alternating left/right lanes
 * - Arrive crisp and large at the foreground
 * - Accelerate outward & downward (ease-in) with directional whip motion blur
 *   as they break past the bottom-left / bottom-right of the screen
 */
export const DepthLyricsView = memo(function DepthLyricsView({
  processedLines,
  activeLineIdx,
  activeWordIdx,
  lyricsOffset = 0,
  seek,
  textColor = '#ffffff',
  songColor = '#ff2d55',
  songSecondaryColor,
}: DepthLyricsViewProps) {
  const flatWords = useMemo<FlatWord[]>(() => {
    const list: FlatWord[] = []
    let globalCounter = 0
    for (let l = 0; l < processedLines.length; l++) {
      const line = processedLines[l]
      if (line.words && line.words.length > 0) {
        for (let w = 0; w < line.words.length; w++) {
          const cleaned = cleanText(line.words[w].text) || line.words[w].text
          const prevEnd = list.length > 0 ? list[list.length - 1].endTime : line.words[w].startTime
          const gapBoost = clamp((line.words[w].startTime - prevEnd) * 0.45, 0, 0.45)
          const zJitter = 0.6 + seededUnit(globalCounter) * 0.8 + gapBoost
          list.push({
            id: `dw-${line.lineIndex}-${w}`,
            globalIdx: globalCounter,
            text: cleaned,
            startTime: line.words[w].startTime,
            endTime: line.words[w].endTime,
            side: globalCounter % 2 === 0 ? -1 : 1,
            zJitter,
          })
          globalCounter++
        }
      } else {
        const cleaned = cleanText(line.text) || line.text
        if (cleaned) {
          const prevEnd = list.length > 0 ? list[list.length - 1].endTime : line.time
          const gapBoost = clamp((line.time - prevEnd) * 0.45, 0, 0.45)
          const zJitter = 0.6 + seededUnit(globalCounter) * 0.8 + gapBoost
          list.push({
            id: `dl-${line.lineIndex}`,
            globalIdx: globalCounter,
            text: cleaned,
            startTime: line.time,
            endTime: line.time + line.duration,
            side: globalCounter % 2 === 0 ? -1 : 1,
            zJitter,
          })
          globalCounter++
        }
      }
    }
    return list
  }, [processedLines])

  const currentGlobalIdx = useMemo(() => {
    if (flatWords.length === 0) return -1
    const targetWordIdx = Math.max(0, activeWordIdx)
    const found = flatWords.findIndex(
      (fw) =>
        fw.globalIdx >= 0 &&
        fw.id.startsWith(`dw-${processedLines[activeLineIdx]?.lineIndex}-`) &&
        fw.id.endsWith(`-${targetWordIdx}`)
    )
    if (found !== -1) return found
    const linePrefix = `dw-${processedLines[activeLineIdx]?.lineIndex}-`
    const lineStart = flatWords.findIndex(
      (fw) => fw.id.startsWith(linePrefix) || fw.id === `dl-${processedLines[activeLineIdx]?.lineIndex}`
    )
    return lineStart !== -1 ? lineStart : 0
  }, [flatWords, processedLines, activeLineIdx, activeWordIdx])

  const cameraRef = useRef<HTMLDivElement | null>(null)
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const nodeRefs = useRef<Map<number, HTMLDivElement>>(new Map())
  const exitStartRef = useRef<Map<number, number>>(new Map())
  const lyricVelocityRef = useRef<number>(0)
  const flatWordsRef = useRef(flatWords)
  flatWordsRef.current = flatWords
  const currentIdxRef = useRef(currentGlobalIdx)
  currentIdxRef.current = currentGlobalIdx
  const offsetRef = useRef(lyricsOffset)
  offsetRef.current = lyricsOffset

  // 3D perspective projectile white particles on the sides, synced to lyric speed
  useEffect(() => {
    const canvas = particleCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    interface Particle {
      // Side-anchored 3D ray coordinates (never enters center lyrics area)
      anchorXFrac: number
      anchorYFrac: number
      rayX: number
      rayY: number
      z: number
      baseSpeed: number
      baseSize: number
      alpha: number
    }

    const particles: Particle[] = []
    const PERSPECTIVE = 950
    const Z_START = -650
    const Z_END = 520
    let disposed = false
    let rafId = 0
    let lastNow = performance.now()
    let spawnAccum = 0

    const resize = () => {
      const dpr = 1
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    window.addEventListener('resize', resize)

    const spawnParticle = (side: -1 | 1, w: number, h: number) => {
      // Mid-side lanes flanking the lyrics, angled more clearly outward toward left/right edges
      const anchorXFrac = side === -1 ? 0.27 : 0.73
      const anchorYFrac = 0.36
      const rayX = side * (w * (0.06 + Math.random() * 0.08))
      const rayY = h * (-0.05 + Math.random() * 0.20)

      particles.push({
        anchorXFrac,
        anchorYFrac,
        rayX,
        rayY,
        z: Z_START,
        baseSpeed: 480 + Math.random() * 240,
        baseSize: 0.9 + Math.random() * 0.7,
        alpha: 0.25 + Math.random() * 0.30,
      })
    }

    const tick = (now: number) => {
      if (disposed) return
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001))
      lastNow = now

      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w > 0 && h > 0) {
        ctx.clearRect(0, 0, w, h)
        const words = flatWordsRef.current
        const idx = clamp(currentIdxRef.current, 0, Math.max(0, words.length - 1))
        const activeSide: -1 | 1 = words[idx]?.side ?? 1

        // Follow lyric speed: 0 when lyrics stop/pause, scales up when lyrics move fast
        const rawVel = lyricVelocityRef.current
        const speedFactor = rawVel < 0.025 ? 0 : clamp(rawVel * 0.9, 0.3, 2.8)

        if (speedFactor > 0) {
          spawnAccum += dt * (7.5 * speedFactor)
          while (spawnAccum >= 1 && particles.length < 22) {
            spawnParticle(activeSide, w, h)
            spawnAccum -= 1
          }
          if (spawnAccum >= 1) spawnAccum = 0
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i]
          const progress = clamp((p.z - Z_START) / (Z_END - Z_START), 0, 1)

          const prevPersp = PERSPECTIVE / Math.max(80, PERSPECTIVE - p.z)
          const oldX = w * p.anchorXFrac + p.rayX * prevPersp
          const oldY = h * p.anchorYFrac + p.rayY * prevPersp

          if (speedFactor > 0) {
            // Accelerate along Z just like the Depth lyrics (slow deep inside -> fast whip exit)
            const accel = 0.55 + Math.pow(progress, 1.5) * 2.4
            p.z += p.baseSpeed * accel * speedFactor * dt
            if (p.z >= Z_END) {
              particles.splice(i, 1)
              continue
            }
          }

          const persp = PERSPECTIVE / Math.max(80, PERSPECTIVE - p.z)
          const currX = w * p.anchorXFrac + p.rayX * persp
          const currY = h * p.anchorYFrac + p.rayY * persp

          // Keep center 35%–65% band clear for lyrics
          if (currX > w * 0.35 && currX < w * 0.65) continue

          // Keep particles small, growing only subtly as they approach
          const size = p.baseSize * (0.65 + progress * 0.55)

          // Very subtle motion-blur tail (no heavy stretching)
          const tailStretch = speedFactor > 0 ? (0.75 + progress * 1.35) : 0
          const tailX = currX - (currX - oldX) * tailStretch
          const tailY = currY - (currY - oldY) * tailStretch

          const fadeIn = clamp(progress * 4.5, 0, 1)
          const fadeOut = clamp((1 - progress) * 2.6, 0, 1)
          const alpha = p.alpha * fadeIn * fadeOut

          const grad = ctx.createLinearGradient(tailX, tailY, currX, currY)
          grad.addColorStop(0, 'rgba(255,255,255,0)')
          grad.addColorStop(1, 'rgba(255,255,255,1)')

          ctx.save()
          ctx.globalAlpha = alpha
          ctx.strokeStyle = grad
          ctx.lineWidth = size
          ctx.lineCap = 'round'
          ctx.shadowColor = 'rgba(255,255,255,0.85)'
          ctx.shadowBlur = 4 + progress * 8
          ctx.beginPath()
          ctx.moveTo(tailX, tailY)
          ctx.lineTo(currX, currY)
          ctx.stroke()
          ctx.restore()
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  useEffect(() => {
    let rafId = 0
    let smoothCursor = Math.max(0, currentIdxRef.current)
    let smoothShiftX = 0
    let lastNow = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001))
      lastNow = now

      const words = flatWordsRef.current
      if (words.length > 0) {
        const effectiveTime = playbackTimeRef.current - offsetRef.current
        const baseIdx = clamp(currentIdxRef.current, 0, words.length - 1)
        const activeWord = words[baseIdx]
        const span = Math.max(0.18, activeWord.endTime - activeWord.startTime)
        const frac = clamp((effectiveTime - activeWord.startTime) / span, 0, 0.999)
        const targetCursor = baseIdx + frac

        // Snap on seek, otherwise crisp, responsive exponential damping
        const prevCursor = smoothCursor
        if (Math.abs(targetCursor - smoothCursor) > 4.5) {
          smoothCursor = targetCursor
          exitStartRef.current.clear()
        } else {
          // Zap-fast incoming cursor damping
          const alpha = 1 - Math.exp(-26 * dt)
          smoothCursor += (targetCursor - smoothCursor) * alpha
        }

        const velocity = Math.abs(smoothCursor - prevCursor) / Math.max(0.001, dt)
        lyricVelocityRef.current = velocity
        const whipFactor = clamp((velocity - 0.15) * 0.22, 0, 1)

        // Left word -> left shift (-1.2vw); Right word -> right shift (+1.2vw)
        const targetShiftX = activeWord.side * 1.2
        smoothShiftX += (targetShiftX - smoothShiftX) * (1 - Math.exp(-18 * dt))
        if (cameraRef.current) {
          cameraRef.current.style.transform = `translate3d(${smoothShiftX.toFixed(2)}vw, 0, 0)`
        }

        nodeRefs.current.forEach((el, gIdx) => {
          const word = words[gIdx]
          if (!word) return
          const d = gIdx - smoothCursor

          let xVw = word.side * 4.0
          let yVh = 0
          let zPx = 0
          let scale = 1
          let opacity = 1
          let blurPx = 0

          // Trigger time-independent fast exit as soon as word finishes
          const hasFinished = effectiveTime >= word.endTime || d <= -0.02
          if (hasFinished) {
            if (!exitStartRef.current.has(gIdx)) {
              exitStartRef.current.set(gIdx, now)
            }
          } else {
            exitStartRef.current.delete(gIdx)
          }

          const exitStartedAt = exitStartRef.current.get(gIdx)

          const awayFromCenter = clamp(Math.abs(d) / 0.16, 0, 1)

          if (exitStartedAt === undefined && d >= 0) {
            // Uneven Z-axis spacing using per-word depth jitter + time gap
            const t = clamp(d / 3.0, 0, 1)
            const fastT = Math.pow(t, 1.35)
            const zScale = word.zJitter
            xVw = word.side * (4.0 - fastT * 2.5)
            yVh = -fastT * (18.0 + zScale * 5.0)
            zPx = -fastT * 580 * zScale
            scale = 1 / (1 + fastT * (2.1 + zScale * 0.55))
            opacity = Math.max(0, 1 - Math.pow(t, 0.85) * 0.85)
            // Blurred whenever away from center or actively moving; 0px only when settled at center
            blurPx = Math.pow(t, 0.95) * 8 + whipFactor * 5 * (0.15 + 0.85 * awayFromCenter)
          } else {
            // Fixed-duration fast exit curve (0.42s), independent of lyric speed
            const elapsedSec = exitStartedAt !== undefined ? (now - exitStartedAt) * 0.001 : 0
            const u = clamp(elapsedSec / 0.42, 0, 1)
            const accel = Math.pow(u, 1.45)

            xVw = word.side * (4.0 + accel * 22)
            yVh = accel * 68
            zPx = accel * 480
            scale = 1 + accel * 1.85
            opacity = Math.max(0, 1 - Math.pow(u, 1.75))
            blurPx = 1.8 * awayFromCenter + accel * 20 + whipFactor * 3.5
          }

          el.style.filter = blurPx > 0.35 ? `blur(${blurPx.toFixed(1)}px)` : 'none'
          el.style.transform = `translate3d(${xVw.toFixed(2)}vw, ${yVh.toFixed(2)}vh, ${zPx.toFixed(1)}px) scale(${scale.toFixed(3)})`
          el.style.opacity = opacity.toFixed(3)
        })
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [])

  if (currentGlobalIdx < 0) return null

  const startIdx = Math.max(0, currentGlobalIdx - 3)
  const endIdx = Math.min(flatWords.length, currentGlobalIdx + 4)
  const visibleWords = flatWords.slice(startIdx, endIdx).reverse()

  return (
    <div className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
      {/* Directional Motion-Blur Particles */}
      <canvas
        ref={particleCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
      <div
        ref={cameraRef}
        className="absolute inset-0 w-full h-full flex items-center justify-center select-none pointer-events-auto overflow-visible will-change-transform"
        style={{ perspective: '950px', transformStyle: 'preserve-3d' }}
      >
      {visibleWords.map((word) => {
        const d = word.globalIdx - currentGlobalIdx
        return (
          <div
            key={word.id}
            ref={(el) => {
              if (el) nodeRefs.current.set(word.globalIdx, el)
              else nodeRefs.current.delete(word.globalIdx)
            }}
            onClick={() => seek(word.startTime)}
            style={{
              zIndex: 50 - d,
              transformOrigin: 'center center',
            }}
            className="absolute cursor-pointer text-center will-change-transform"
          >
            <span
              className="inline-block whitespace-nowrap text-7xl sm:text-[100px] lg:text-[124px] font-black tracking-tight leading-none"
              style={{
                color: textColor,
                textShadow: '0 4px 20px rgba(0,0,0,0.55)',
              }}
            >
              {word.text}
            </span>
          </div>
        )
      })}
      </div>
    </div>
  )
})
