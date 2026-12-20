import { memo, useEffect, useRef, type RefObject } from 'react'
import { getAudioReactiveMetrics } from '@/utils/audioAnalyser'
import { getProxyImageUrl } from '@/utils/image'

export interface GlitchSketchBackgroundProps {
  active?: boolean
  thumbnailUrl?: string
  videoUrl?: string
  externalVideoRef?: RefObject<HTMLVideoElement | null>
  primaryColor?: string
  secondaryColor?: string
  textTargetRef?: RefObject<HTMLDivElement | null>
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  if (full.length !== 6) return [255, 45, 85]
  const num = parseInt(full, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

/**
 * Computes a high-contrast pencil/ink edge-contour sketch canvas from an image
 * using a fast 3x3 gradient magnitude pass on a compact offscreen buffer.
 */
function buildSketchCanvas(img: HTMLImageElement, primaryColor: string): HTMLCanvasElement {
  const size = 256
  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = size
  srcCanvas.height = size
  const srcCtx = srcCanvas.getContext('2d')!
  srcCtx.drawImage(img, 0, 0, size, size)

  const outCanvas = document.createElement('canvas')
  outCanvas.width = size
  outCanvas.height = size
  const outCtx = outCanvas.getContext('2d')!

  const src = srcCtx.getImageData(0, 0, size, size).data
  const out = outCtx.createImageData(size, size)
  const dst = out.data
  const [pr, pg, pb] = hexToRgb(primaryColor)

  const lumaAt = (x: number, y: number) => {
    const idx = (y * size + x) * 4
    return src[idx] * 0.299 + src[idx + 1] * 0.587 + src[idx + 2] * 0.114
  }

  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const gx = lumaAt(x + 1, y) - lumaAt(x - 1, y)
      const gy = lumaAt(x, y + 1) - lumaAt(x, y - 1)
      const edge = Math.min(255, Math.sqrt(gx * gx + gy * gy) * 2.4)
      const idx = (y * size + x) * 4

      // Dark charcoal base + crisp tinted/white ink contour lines
      const tintMix = edge > 70 ? 0.35 : 0.15
      dst[idx] = Math.min(255, edge * (1 - tintMix) + (pr * edge * tintMix) / 255 + 6)
      dst[idx + 1] = Math.min(255, edge * (1 - tintMix) + (pg * edge * tintMix) / 255 + 6)
      dst[idx + 2] = Math.min(255, edge * (1 - tintMix) + (pb * edge * tintMix) / 255 + 8)
      dst[idx + 3] = 255
    }
  }

  outCtx.putImageData(out, 0, 0)
  return outCanvas
}

export const GlitchSketchBackground = memo(function GlitchSketchBackground({
  active = false,
  thumbnailUrl,
  videoUrl,
  externalVideoRef,
  primaryColor = '#FF2D55',
  secondaryColor = '#00F0FF',
  textTargetRef,
}: GlitchSketchBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const invertLayerRef = useRef<HTMLDivElement | null>(null)
  const sketchCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const rawImgRef = useRef<HTMLImageElement | null>(null)
  const internalVideoRef = useRef<HTMLVideoElement | null>(null)
  const activeVideoRef = externalVideoRef ?? internalVideoRef
  const videoUrlRef = useRef<string | undefined>(videoUrl)
  videoUrlRef.current = videoUrl
  const colorRef = useRef({ primaryColor, secondaryColor })
  colorRef.current = { primaryColor, secondaryColor }

  useEffect(() => {
    if (!active || videoUrl || !thumbnailUrl) {
      sketchCanvasRef.current = null
      rawImgRef.current = null
      return
    }
    let cancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (cancelled) return
      rawImgRef.current = img
      try {
        sketchCanvasRef.current = buildSketchCanvas(img, colorRef.current.primaryColor)
      } catch {
        sketchCanvasRef.current = null
      }
    }
    img.src = getProxyImageUrl(thumbnailUrl)
    return () => {
      cancelled = true
    }
  }, [active, videoUrl, thumbnailUrl, primaryColor])

  useEffect(() => {
    if (!active || !videoUrl) return
    const vid = activeVideoRef.current
    if (vid) {
      vid.play().catch(() => {})
    }
  }, [active, videoUrl, activeVideoRef])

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
    let smoothMid = 0
    let smoothHigh = 0
    let glitchUntil = 0
    let invertFlashUntil = 0
    let invertBlocksUntil = 0
    let realBlocksUntil = 0
    let invertBlocks: { x: number; y: number; w: number; h: number }[] = []
    let realBlocks: { x: number; y: number; w: number; h: number }[] = []
    let lastInvertTime = 0
    let lastRealTime = 0
    let lastAmbientGlitch = 0
    let lastNow = performance.now()

    const makeVariedBoxes = (count: number) => {
      const boxes: { x: number; y: number; w: number; h: number }[] = []
      for (let i = 0; i < count; i++) {
        const variant = (i + Math.floor(Math.random() * 3)) % 3
        let w: number
        let h: number
        if (variant === 0) {
          // Large cinematic block
          w = width * (0.34 + Math.random() * 0.3)
          h = height * (0.2 + Math.random() * 0.24)
        } else if (variant === 1) {
          // Wide horizontal slice box
          w = width * (0.28 + Math.random() * 0.42)
          h = height * (0.04 + Math.random() * 0.09)
        } else {
          // Tall vertical / compact accent box
          w = width * (0.08 + Math.random() * 0.14)
          h = height * (0.18 + Math.random() * 0.32)
        }
        boxes.push({
          x: Math.random() * Math.max(1, width - w),
          y: Math.random() * Math.max(1, height - h),
          w,
          h,
        })
      }
      return boxes
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const cssW = Math.max(1, Math.floor(rect.width))
      const cssH = Math.max(1, Math.floor(rect.height))
      // Cap internal canvas resolution (640px for video, 854px for artcover) for smooth 60fps glitch compositing
      const maxW = videoUrlRef.current ? 640 : 854
      const scale = Math.min(1, maxW / cssW)
      width = Math.max(1, Math.floor(cssW * scale))
      height = Math.max(1, Math.floor(cssH * scale))
      canvas.width = width
      canvas.height = height
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001))
      lastNow = now

      const { subBass, bass, mid, treble } = getAudioReactiveMetrics()
      const rawBass = subBass * 0.6 + bass * 0.4
      smoothBass += (rawBass - smoothBass) * (rawBass > smoothBass ? 0.5 : 0.16)
      rollingBass += (smoothBass - rollingBass) * 0.06
      smoothMid += (mid - smoothMid) * (mid > smoothMid ? 0.45 : 0.15)
      smoothHigh += (treble - smoothHigh) * (treble > smoothHigh ? 0.5 : 0.18)

      const kick = Math.max(0, (smoothBass - rollingBass * 0.84) * 4.2)

      // Trigger reduced glitch tears on beats/highs OR subtle periodic ambient glitch when calm
      if (kick > 0.68 || (smoothHigh > 0.78 && Math.random() < 0.09)) {
        glitchUntil = now + 60 + Math.random() * 65
        lastAmbientGlitch = now
      } else if (now - lastAmbientGlitch > 2200) {
        lastAmbientGlitch = now
        glitchUntil = now + 45 + Math.random() * 40
      }

      // Balanced varied-size inverted boxes (matching real-box cadence)
      if (kick > 0.66 && now - lastInvertTime > 480) {
        lastInvertTime = now
        if (Math.random() < 0.06) {
          invertFlashUntil = now + 38 + Math.random() * 22
        } else {
          invertBlocksUntil = now + 110 + Math.random() * 100
          invertBlocks = makeVariedBoxes(kick > 0.85 ? 2 : 1)
        }
      } else if (now - lastInvertTime > 2200) {
        lastInvertTime = now
        invertBlocksUntil = now + 130
        invertBlocks = makeVariedBoxes(1)
      }

      // Balanced real full-color artwork boxes (same cadence as inverted boxes)
      if (kick > 0.66 && now - lastRealTime > 480) {
        lastRealTime = now
        realBlocksUntil = now + 110 + Math.random() * 100
        realBlocks = makeVariedBoxes(kick > 0.85 ? 2 : 1)
      } else if (now - lastRealTime > 2200) {
        lastRealTime = now
        realBlocksUntil = now + 130
        realBlocks = makeVariedBoxes(1)
      }

      const isGlitching = now < glitchUntil
      const isFullInvert = now < invertFlashUntil
      const isBlockInvert = now < invertBlocksUntil
      const isRealBlock = now < realBlocksUntil

      const activeVideo = videoUrlRef.current ? activeVideoRef.current : null
      const hasVideoFrame = !!(
        activeVideo &&
        activeVideo.readyState >= 2 &&
        activeVideo.videoWidth > 0 &&
        activeVideo.videoHeight > 0
      )

      // Base fill: clear instead of painting opaque black when waiting for video frames
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      if (videoUrlRef.current && !hasVideoFrame) {
        ctx.clearRect(0, 0, width, height)
      } else {
        ctx.fillStyle = '#070709'
        ctx.fillRect(0, 0, width, height)
      }

      // Smooth subtle ambient motion in calm state + bass zoom & glitch shake
      const sketch = sketchCanvasRef.current
      const rawImg = rawImgRef.current
      let sharedDx = 0
      let sharedDy = 0
      let sharedDrawW = width
      let sharedDrawH = height

      // Video mode: draw normal full-color video (no sketch art pass!)
      if (hasVideoFrame && activeVideo) {
        const ambientZoom = 1.05 + Math.sin(now * 0.00075) * 0.02
        const coverScale =
          Math.max(width / activeVideo.videoWidth, height / activeVideo.videoHeight) *
          (ambientZoom + smoothBass * 0.04)
        const vw = activeVideo.videoWidth * coverScale
        const vh = activeVideo.videoHeight * coverScale
        const shakeX = isGlitching ? (Math.random() - 0.5) * (9 + kick * 9) : 0
        const shakeY = isGlitching ? (Math.random() - 0.5) * 5 : 0
        const vx = (width - vw) * 0.5 + shakeX
        const vy = (height - vh) * 0.5 + shakeY

        ctx.save()
        ctx.globalAlpha = 0.85
        ctx.drawImage(activeVideo, vx, vy, vw, vh)

        // Subtle chromatic split ghost on glitch
        if (isGlitching) {
          ctx.globalCompositeOperation = 'screen'
          ctx.globalAlpha = 0.16
          const split = 5 + kick * 7
          ctx.drawImage(activeVideo, vx - split, vy, vw, vh)
          ctx.drawImage(activeVideo, vx + split, vy, vw, vh)
        }
        ctx.restore()
      } else if (sketch) {
        const ambientZoom = 1.07 + Math.sin(now * 0.00075) * 0.025
        const coverScale = Math.max(width / sketch.width, height / sketch.height) * (ambientZoom + smoothBass * 0.045)
        sharedDrawW = sketch.width * coverScale
        sharedDrawH = sketch.height * coverScale
        const driftX = Math.sin(now * 0.00055) * 10
        const driftY = Math.cos(now * 0.00043) * 8
        const shakeX = isGlitching ? (Math.random() - 0.5) * (7 + kick * 7) : 0
        const shakeY = isGlitching ? (Math.random() - 0.5) * 4 : 0
        sharedDx = (width - sharedDrawW) * 0.5 + driftX + shakeX
        sharedDy = (height - sharedDrawH) * 0.5 + driftY + shakeY

        ctx.save()
        ctx.globalAlpha = 0.28 + Math.sin(now * 0.0014) * 0.04 + smoothMid * 0.22
        ctx.drawImage(sketch, sharedDx, sharedDy, sharedDrawW, sharedDrawH)

        // Subtle chromatic split ghost on glitch
        if (isGlitching) {
          ctx.globalCompositeOperation = 'screen'
          ctx.globalAlpha = 0.15
          const split = 5 + kick * 7
          ctx.drawImage(sketch, sharedDx - split, sharedDy, sharedDrawW, sharedDrawH)
          ctx.drawImage(sketch, sharedDx + split, sharedDy, sharedDrawW, sharedDrawH)
        }
        ctx.restore()
      }

      // Real full-color artwork boxes (only for artcover sketch mode; video is already full-color)
      if (!activeVideo && isRealBlock && rawImg && realBlocks.length > 0) {
        const imgScale = Math.max(width / rawImg.naturalWidth, height / rawImg.naturalHeight) * 1.08
        const rw = rawImg.naturalWidth * imgScale
        const rh = rawImg.naturalHeight * imgScale
        const rx = (width - rw) * 0.5
        const ry = (height - rh) * 0.5

        for (const b of realBlocks) {
          ctx.save()
          ctx.beginPath()
          ctx.rect(b.x, b.y, b.w, b.h)
          ctx.clip()
          ctx.globalAlpha = 0.85
          ctx.drawImage(rawImg, rx, ry, rw, rh)
          ctx.restore()

          ctx.save()
          ctx.strokeStyle = 'rgba(255,255,255,0.28)'
          ctx.lineWidth = 1
          ctx.strokeRect(b.x, b.y, b.w, b.h)
          ctx.restore()
        }
      }

      // Moderate horizontal glitch slice tears
      const sliceCount = isGlitching ? 2 + Math.floor(kick * 3) : 0
      if (sliceCount > 0) {
        const { primaryColor: p, secondaryColor: s } = colorRef.current
        for (let i = 0; i < sliceCount; i++) {
          const sy = Math.floor(Math.random() * height)
          const sh = Math.max(2, Math.floor(3 + Math.random() * 16))
          const offset = (Math.random() - 0.5) * 30

          try {
            ctx.drawImage(canvas, 0, sy, width, sh, offset, sy, width, sh)
          } catch {}

          if (Math.random() < 0.35) {
            ctx.save()
            ctx.globalAlpha = 0.1 + Math.random() * 0.1
            ctx.fillStyle = Math.random() < 0.5 ? p : s
            ctx.fillRect(
              Math.random() * width * 0.45,
              sy,
              width * (0.18 + Math.random() * 0.4),
              2,
            )
            ctx.restore()
          }
        }
      }

      // Scanlines rendered via lightweight CSS overlay div (zero per-frame canvas fillRect loop)

      // Sync invert boxes onto the z-20 difference layer so lyrics text inverts with the background
      const invEl = invertLayerRef.current
      if (invEl) {
        if (isFullInvert) {
          invEl.innerHTML =
            '<div style="position:absolute;inset:0;background:#ffffff;"></div>'
        } else if (isBlockInvert && invertBlocks.length > 0) {
          invEl.innerHTML = invertBlocks
            .map(
              (b) =>
                `<div style="position:absolute;left:${((b.x / width) * 100).toFixed(2)}%;top:${((b.y / height) * 100).toFixed(2)}%;width:${((b.w / width) * 100).toFixed(2)}%;height:${((b.h / height) * 100).toFixed(2)}%;background:#ffffff;"></div>`
            )
            .join('')
        } else if (invEl.childElementCount > 0) {
          invEl.innerHTML = ''
        }
      }

      // Sync text glitch (chromatic split + micro-jitter) on lyrics container when glitching
      const txtEl = textTargetRef?.current
      if (txtEl) {
        if (isGlitching) {
          const { primaryColor: p, secondaryColor: s } = colorRef.current
          const jx = (Math.random() - 0.5) * 8
          const jy = (Math.random() - 0.5) * 3
          const sk = (Math.random() - 0.5) * 2.4
          const split = (2.5 + kick * 3.5).toFixed(1)
          txtEl.style.transform = `translate3d(${jx.toFixed(1)}px, ${jy.toFixed(1)}px, 0) skewX(${sk.toFixed(2)}deg)`
          txtEl.style.textShadow = `${-split}px 0 ${p}, ${split}px 0 ${s}`
        } else if (txtEl.style.transform || txtEl.style.textShadow) {
          txtEl.style.transform = ''
          txtEl.style.textShadow = ''
        }
      }

      void dt
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      const txtEl = textTargetRef?.current
      if (txtEl) {
        txtEl.style.transform = ''
        txtEl.style.textShadow = ''
      }
    }
  }, [active, textTargetRef])

  if (!active) return null

  return (
    <>
      {videoUrl && !externalVideoRef && (
        <video
          ref={internalVideoRef}
          src={videoUrl}
          autoPlay
          loop
          muted
          playsInline
          className="hidden"
        />
      )}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 select-none">
        <canvas ref={canvasRef} className="w-full h-full block" />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 6px)',
          }}
        />
      </div>
      <div
        ref={invertLayerRef}
        className="absolute inset-0 pointer-events-none overflow-hidden z-20 select-none mix-blend-difference"
      />
    </>
  )
})
