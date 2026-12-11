import { memo, useEffect, useMemo, useRef } from 'react'
import { playbackTimeRef } from '@/utils/usePlaybackTime'
import { getAudioReactiveMetrics } from '@/utils/audioAnalyser'
import type { ProcessedLine } from './types'
import { cleanText } from './lyricsUtils'

export interface AirplaneLyricsViewProps {
  processedLines: ProcessedLine[]
  activeLineIdx: number
  activeWordIdx: number
  lyricsOffset?: number
  seek: (time: number) => void
  textColor?: string
  songColor?: string
  songSecondaryColor?: string
}

interface AirplaneWord {
  id: string
  globalIdx: number
  text: string
  startTime: number
  endTime: number
  inDirX: number
  inDirY: number
  outDirX: number
  outDirY: number
  landX: number
  landY: number
  landRot: number
  arcSign: number
  arcAmp: number
  pitchSign: number
  yawSign: number
  bankSign: number
  zJitter: number
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function seededUnit(idx: number, salt = 0): number {
  const x = Math.sin((idx + 1) * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

const FLIGHT_ANGLES = [
  -2.68, // upper-left
  -0.46, // upper-right
  2.78,  // lower-left
  0.34,  // lower-right
  -1.92, // high left
  -1.22, // high right
  3.04,  // far left
  -0.10, // far right
  2.22,  // steep bottom-left
  0.92,  // steep bottom-right
]

/**
 * Airplane Mode Lyrics ("Airplane" Mode)
 * - Words swoop in along randomized curved 3D flight arcs with pitch, yaw, and banking roll
 * - Land organically inside a tight center cluster, pulsing subtly with bass
 * - Leave faint curved vapor contrails and accelerate away along varied 3D takeoff trajectories
 */
export const AirplaneLyricsView = memo(function AirplaneLyricsView({
  processedLines,
  activeLineIdx,
  activeWordIdx,
  lyricsOffset = 0,
  seek,
  textColor = '#ffffff',
  songColor = '#ff2d55',
  songSecondaryColor,
}: AirplaneLyricsViewProps) {
  const flatWords = useMemo<AirplaneWord[]>(() => {
    const list: AirplaneWord[] = []
    let globalCounter = 0

    const pushWord = (id: string, text: string, startTime: number, endTime: number) => {
      const prevEnd = list.length > 0 ? list[list.length - 1].endTime : startTime
      const gapBoost = clamp((startTime - prevEnd) * 0.35, 0, 0.38)
      const zJitter = 0.65 + seededUnit(globalCounter, 1) * 0.78 + gapBoost

      const inIdx = Math.floor(seededUnit(globalCounter, 2) * FLIGHT_ANGLES.length)
      const outOffset = 1 + Math.floor(seededUnit(globalCounter, 3) * (FLIGHT_ANGLES.length - 1))
      const inAngle = FLIGHT_ANGLES[inIdx] + (seededUnit(globalCounter, 4) - 0.5) * 0.32
      const outAngle = FLIGHT_ANGLES[(inIdx + outOffset) % FLIGHT_ANGLES.length] + (seededUnit(globalCounter, 5) - 0.5) * 0.32

      list.push({
        id,
        globalIdx: globalCounter,
        text,
        startTime,
        endTime,
        inDirX: Math.cos(inAngle),
        inDirY: Math.sin(inAngle),
        outDirX: Math.cos(outAngle),
        outDirY: Math.sin(outAngle),
        landX: (seededUnit(globalCounter, 6) - 0.5) * 9.5,
        landY: (seededUnit(globalCounter, 7) - 0.5) * 6.5,
        landRot: (seededUnit(globalCounter, 8) - 0.5) * 4.5,
        arcSign: seededUnit(globalCounter, 9) > 0.5 ? 1 : -1,
        arcAmp: 4.5 + seededUnit(globalCounter, 10) * 6.5,
        pitchSign: seededUnit(globalCounter, 11) > 0.5 ? 1 : -1,
        yawSign: seededUnit(globalCounter, 12) > 0.5 ? 1 : -1,
        bankSign: Math.cos(inAngle) >= 0 ? 1 : -1,
        zJitter,
      })
      globalCounter++
    }

    for (let l = 0; l < processedLines.length; l++) {
      const line = processedLines[l]
      if (line.words && line.words.length > 0) {
        for (let w = 0; w < line.words.length; w++) {
          const cleaned = cleanText(line.words[w].text) || line.words[w].text
          pushWord(`aw-${line.lineIndex}-${w}`, cleaned, line.words[w].startTime, line.words[w].endTime)
        }
      } else {
        const cleaned = cleanText(line.text) || line.text
        if (cleaned) {
          pushWord(`al-${line.lineIndex}`, cleaned, line.time, line.time + line.duration)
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
        fw.id.startsWith(`aw-${processedLines[activeLineIdx]?.lineIndex}-`) &&
        fw.id.endsWith(`-${targetWordIdx}`),
    )
    if (found !== -1) return found
    const linePrefix = `aw-${processedLines[activeLineIdx]?.lineIndex}-`
    const lineStart = flatWords.findIndex(
      (fw) => fw.id.startsWith(linePrefix) || fw.id === `al-${processedLines[activeLineIdx]?.lineIndex}`,
    )
    return lineStart !== -1 ? lineStart : 0
  }, [flatWords, processedLines, activeLineIdx, activeWordIdx])

  const cameraRef = useRef<HTMLDivElement | null>(null)
  const contrailCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const nodeRefs = useRef<Map<number, HTMLDivElement>>(new Map())
  const exitStartRef = useRef<Map<number, number>>(new Map())
  const wordPosRef = useRef<Map<number, { x: number; y: number; scale: number; active: boolean }>>(new Map())
  const flatWordsRef = useRef(flatWords)
  flatWordsRef.current = flatWords
  const currentIdxRef = useRef(currentGlobalIdx)
  currentIdxRef.current = currentGlobalIdx
  const offsetRef = useRef(lyricsOffset)
  offsetRef.current = lyricsOffset
  const colorsRef = useRef({ songColor, songSecondaryColor })
  colorsRef.current = { songColor, songSecondaryColor }

  useEffect(() => {
    const canvas = contrailCanvasRef.current
    const ctx = canvas?.getContext('2d') ?? null

    interface ContrailPoint {
      x: number
      y: number
      life: number
    }
    interface SonicRing {
      x: number
      y: number
      r: number
      maxR: number
      life: number
      maxLife: number
      tint: string
    }
    const wordHistories = new Map<number, ContrailPoint[]>()
    const rings: SonicRing[] = []
    let lastLandedIdx = -1

    const resizeCanvas = () => {
      if (!canvas || !ctx) return
      const w = Math.max(1, Math.floor(canvas.clientWidth))
      const h = Math.max(1, Math.floor(canvas.clientHeight))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
    }
    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    let rafId = 0
    let smoothCursor = Math.max(0, currentIdxRef.current)
    let smoothBass = 0
    let camX = 0
    let camY = 0
    let camRoll = 0
    let lastNow = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001))
      lastNow = now

      const { subBass, bass } = getAudioReactiveMetrics()
      const rawBass = subBass * 0.65 + bass * 0.35
      smoothBass += (rawBass - smoothBass) * (rawBass > smoothBass ? 0.45 : 0.14)

      const words = flatWordsRef.current
      if (words.length > 0) {
        const effectiveTime = playbackTimeRef.current - offsetRef.current
        const baseIdx = clamp(currentIdxRef.current, 0, words.length - 1)
        const activeWord = words[baseIdx]
        const span = Math.max(0.18, activeWord.endTime - activeWord.startTime)
        const frac = clamp((effectiveTime - activeWord.startTime) / span, 0, 0.999)
        const targetCursor = baseIdx + frac

        const prevCursor = smoothCursor
        if (Math.abs(targetCursor - smoothCursor) > 4.5) {
          smoothCursor = targetCursor
          exitStartRef.current.clear()
          wordHistories.clear()
        } else {
          const alpha = 1 - Math.exp(-32 * dt)
          smoothCursor += (targetCursor - smoothCursor) * alpha
        }

        const velocity = Math.abs(smoothCursor - prevCursor) / Math.max(0.001, dt)
        const whipFactor = clamp((velocity - 0.15) * 0.22, 0, 1)

        // Dynamic flight-cockpit camera banking & parallax following the active word
        const targetCamX = -activeWord.landX * 0.45 - activeWord.inDirX * 1.4
        const targetCamY = -activeWord.landY * 0.45 - activeWord.inDirY * 0.9
        const targetCamRoll = activeWord.bankSign * -1.8 + activeWord.landRot * -0.25
        const camAlpha = 1 - Math.exp(-7.5 * dt)
        camX += (targetCamX - camX) * camAlpha
        camY += (targetCamY - camY) * camAlpha
        camRoll += (targetCamRoll - camRoll) * camAlpha
        if (cameraRef.current) {
          cameraRef.current.style.transform = `translate3d(${camX.toFixed(2)}vw, ${camY.toFixed(2)}vh, 0) rotate(${camRoll.toFixed(2)}deg)`
        }

        // Expanding sonic arrival ring when a new word lands
        if (baseIdx !== lastLandedIdx && canvas) {
          lastLandedIdx = baseIdx
          const cw = canvas.width
          const ch = canvas.height
          rings.push({
            x: cw * (0.5 + activeWord.landX * 0.01),
            y: ch * (0.5 + activeWord.landY * 0.01),
            r: 18,
            maxR: 130 + smoothBass * 90,
            life: 0,
            maxLife: 0.55,
            tint: colorsRef.current.songSecondaryColor || colorsRef.current.songColor,
          })
          if (rings.length > 6) rings.shift()
        }

        nodeRefs.current.forEach((el, gIdx) => {
          const word = words[gIdx]
          if (!word) return
          const d = gIdx - smoothCursor

          let xVw = word.landX
          let yVh = word.landY
          let zPx = 0
          let scale = 1
          let rotateX = 0
          let rotateY = 0
          let rotateZ = word.landRot
          let opacity = 1
          let blurPx = 0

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
            // Sweeping 3D curved flight arc from varied directions & uneven depth
            const t = clamp(d / 2.8, 0, 1)
            const arriveT = d <= 0.08 ? 0 : Math.pow(t, 1.35)
            const zScale = word.zJitter
            const radius = arriveT * (28 + zScale * 7)

            // Perpendicular curved sway for airplane banking arc
            const perpX = -word.inDirY
            const perpY = word.inDirX
            const sway = Math.sin(arriveT * Math.PI) * word.arcSign * word.arcAmp

            xVw = word.landX * (1 - arriveT) + word.inDirX * radius * 1.15 + perpX * sway
            yVh = word.landY * (1 - arriveT) + word.inDirY * radius * 0.85 + perpY * sway
            zPx = -arriveT * 580 * zScale
            scale = (1 / (1 + arriveT * (1.85 + zScale * 0.45))) * (d <= 0.08 ? 1 + smoothBass * 0.045 : 1)
            rotateX = word.pitchSign * arriveT * 26
            rotateY = word.yawSign * arriveT * 32
            rotateZ = word.landRot * (1 - arriveT) + word.bankSign * arriveT * 14
            opacity = d <= 0.08 ? 1 : Math.max(0, 1 - Math.pow(t, 0.9) * 0.82)
            blurPx = d <= 0.08 ? 0 : Math.pow(t, 0.95) * 7.5 + whipFactor * 3.5 * awayFromCenter
          } else {
            // Curved 3D takeoff exit
            const elapsedSec = exitStartedAt !== undefined ? (now - exitStartedAt) * 0.001 : 0
            const u = clamp(elapsedSec / 0.42, 0, 1)
            const accel = Math.pow(u, 1.52)

            const perpX = -word.outDirY
            const perpY = word.outDirX
            const sway = Math.sin(u * Math.PI * 0.8) * word.arcSign * (word.arcAmp * 0.7)

            xVw = word.landX + word.outDirX * accel * 46 + perpX * sway
            yVh = word.landY + word.outDirY * accel * 38 + perpY * sway
            zPx = accel * 460
            scale = 1 + accel * 1.7
            rotateX = -word.pitchSign * accel * 22
            rotateY = -word.yawSign * accel * 28
            rotateZ = word.landRot - word.bankSign * accel * 12
            opacity = Math.max(0, 1 - Math.pow(u, 1.75))
            blurPx = 1.4 * awayFromCenter + accel * 18 + whipFactor * 3.0
          }

          wordPosRef.current.set(gIdx, {
            x: xVw,
            y: yVh,
            scale,
            active: opacity > 0.15 && (exitStartedAt !== undefined || d > 0.15),
          })

          el.style.filter = blurPx > 0.35 ? `blur(${blurPx.toFixed(1)}px)` : 'none'
          el.style.transform = `translate3d(${xVw.toFixed(2)}vw, ${yVh.toFixed(2)}vh, ${zPx.toFixed(1)}px) rotateX(${rotateX.toFixed(1)}deg) rotateY(${rotateY.toFixed(1)}deg) rotateZ(${rotateZ.toFixed(1)}deg) scale(${scale.toFixed(3)})`
          el.style.opacity = opacity.toFixed(3)
        })

        // Draw connected vapor ribbon contrails + sonic arrival rings
        if (canvas && ctx) {
          const cw = canvas.width
          const ch = canvas.height
          ctx.clearRect(0, 0, cw, ch)
          const { songColor: sc, songSecondaryColor: ssc } = colorsRef.current

          wordPosRef.current.forEach((pos, gIdx) => {
            if (!pos.active) return
            const sx = cw * (0.5 + (pos.x + camX) * 0.01)
            const sy = ch * (0.5 + (pos.y + camY) * 0.01)
            let hist = wordHistories.get(gIdx)
            if (!hist) {
              hist = []
              wordHistories.set(gIdx, hist)
            }
            const lastPt = hist[hist.length - 1]
            if (!lastPt || Math.hypot(sx - lastPt.x, sy - lastPt.y) > 4) {
              hist.push({ x: sx, y: sy, life: 0 })
              if (hist.length > 16) hist.shift()
            }
          })

          wordHistories.forEach((hist, gIdx) => {
            for (let i = hist.length - 1; i >= 0; i--) {
              hist[i].life += dt
              if (hist[i].life > 0.42) hist.splice(i, 1)
            }
            if (hist.length < 2) {
              if (hist.length === 0) wordHistories.delete(gIdx)
              return
            }

            ctx.save()
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            for (let i = 1; i < hist.length; i++) {
              const p0 = hist[i - 1]
              const p1 = hist[i]
              const t = i / hist.length
              const fade = (1 - p1.life / 0.42) * t * 0.24
              if (fade <= 0.005) continue
              ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.85)' : (ssc || sc)
              ctx.globalAlpha = fade
              ctx.lineWidth = 1.2 + t * 2.2
              ctx.beginPath()
              ctx.moveTo(p0.x, p0.y)
              ctx.lineTo(p1.x, p1.y)
              ctx.stroke()
            }
            ctx.restore()
          })

          for (let i = rings.length - 1; i >= 0; i--) {
            const ring = rings[i]
            ring.life += dt
            if (ring.life >= ring.maxLife) {
              rings.splice(i, 1)
              continue
            }
            const p = ring.life / ring.maxLife
            const radius = ring.r + (ring.maxR - ring.r) * (1 - Math.pow(1 - p, 2.2))
            ctx.save()
            ctx.globalAlpha = (1 - p) * 0.22
            ctx.strokeStyle = ring.tint
            ctx.lineWidth = 1.5
            ctx.beginPath()
            ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2)
            ctx.stroke()
            ctx.restore()
          }
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resizeCanvas)
    }
  }, [])

  if (currentGlobalIdx < 0) return null

  const startIdx = Math.max(0, currentGlobalIdx - 3)
  const endIdx = Math.min(flatWords.length, currentGlobalIdx + 4)
  const visibleWords = flatWords.slice(startIdx, endIdx).reverse()

  return (
    <div className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
      {/* Subtle vapor contrail canvas unique to Airplane Mode */}
      <canvas
        ref={contrailCanvasRef}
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
                className="inline-block whitespace-nowrap text-5xl sm:text-6xl md:text-7xl lg:text-[90px] font-black tracking-tight"
                style={{
                  color: textColor,
                  textShadow: `0 10px 36px rgba(0,0,0,0.45), 0 0 28px ${songColor}28`,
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
