import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { getProxyImageUrl } from '@/utils/image'
import { getAudioReactiveMetrics } from '@/utils/audioAnalyser'

export interface ArtBlurDotBackgroundProps {
  active?: boolean
  thumbnailUrl?: string
  primaryColor?: string
  secondaryColor?: string
}

function getHighResThumbnailUrl(url?: string): string {
  if (!url) return ''
  if (url.includes('googleusercontent.com')) {
    return url.replace(/=w\d+-h\d+[^&]*/i, '=w1200-h1200-l90-rj')
  }
  if (url.includes('ytimg.com')) {
    return url.replace(/\/(hqdefault|mqdefault|sddefault|default)\.jpg/i, '/maxresdefault.jpg')
  }
  return url
}

/**
 * High-Resolution Static Album Art Cover + Seamless Sound-Reactive Mesh Blur
 * Uses pure 1:1 backdrop-filter blur masked by 3 wide, ultra-soft drifting
 * radial mesh zones so the artwork itself blurs organically with the music.
 */
export const ArtBlurDotBackground = memo(function ArtBlurDotBackground({
  active = true,
  thumbnailUrl,
  primaryColor = '#ff2d55',
  secondaryColor = '#ff9e00',
}: ArtBlurDotBackgroundProps) {
  const cameraWrapRef = useRef<HTMLDivElement | null>(null)
  const blurLayerRef = useRef<HTMLDivElement | null>(null)
  const gradientDiffuserRef = useRef<HTMLDivElement | null>(null)
  const colorsRef = useRef({ primaryColor, secondaryColor })
  colorsRef.current = { primaryColor, secondaryColor }
  const [useFallbackSrc, setUseFallbackSrc] = useState(false)

  useEffect(() => {
    setUseFallbackSrc(false)
  }, [thumbnailUrl])

  const imageSrc = useMemo(() => {
    if (!thumbnailUrl) return ''
    const target = useFallbackSrc ? thumbnailUrl : getHighResThumbnailUrl(thumbnailUrl)
    return getProxyImageUrl(target)
  }, [thumbnailUrl, useFallbackSrc])

  useEffect(() => {
    if (!active) return

    let rafId = 0
    let smoothBass = 0
    let rollingBass = 0
    let bassPulse = 0
    let smoothMid = 0
    let flowTime = 0
    let lastNow = performance.now()

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001))
      lastNow = now

      const { subBass, bass, mid } = getAudioReactiveMetrics()
      const rawBass = subBass * 0.7 + bass * 0.3
      smoothBass += (rawBass - smoothBass) * (rawBass > smoothBass ? 0.5 : 0.16)
      rollingBass += (smoothBass - rollingBass) * 0.06
      const kick = Math.max(0, (smoothBass - rollingBass * 0.85) * 3.8)
      const targetPulse = Math.min(1, kick * 0.7 + smoothBass * 0.45)
      bassPulse += (targetPulse - bassPulse) * (targetPulse > bassPulse ? 0.55 : 0.14)

      smoothMid += (mid - smoothMid) * (mid > smoothMid ? 0.45 : 0.14)
      flowTime += dt * (0.45 + smoothMid * 1.4 + bassPulse * 0.9)

      // Shared camera parallax (subtle 15% of foreground micro-shake + gentle bass breath)
      if (cameraWrapRef.current) {
        const camT = now * 0.001
        const amp = (0.8 + smoothBass * 2.6) * 0.15
        const shakeX = (Math.sin(camT * 7.3) * 0.6 + Math.cos(camT * 13.1) * 0.4) * amp
        const shakeY = (Math.cos(camT * 8.7) * 0.6 + Math.sin(camT * 11.9) * 0.4) * (amp * 0.85)
        const shakeRot = Math.sin(camT * 5.9) * (0.1 + smoothBass * 0.3) * 0.15
        const breathScale = 1.03 + smoothBass * 0.015
        cameraWrapRef.current.style.transform = `translate3d(${shakeX.toFixed(2)}px, ${shakeY.toFixed(2)}px, 0) rotate(${shakeRot.toFixed(2)}deg) scale(${breathScale.toFixed(4)})`
      }

      if (blurLayerRef.current) {
        const x1 = 30 + Math.sin(flowTime * 0.42) * 18
        const y1 = 32 + Math.cos(flowTime * 0.34) * 18
        const r1 = 52 + bassPulse * 30

        const x2 = 72 + Math.cos(flowTime * 0.36 + 1.7) * 18
        const y2 = 66 + Math.sin(flowTime * 0.44 + 0.8) * 18
        const r2 = 54 + bassPulse * 32

        const x3 = 50 + Math.sin(flowTime * 0.28 + 3.2) * 20
        const y3 = 52 + Math.cos(flowTime * 0.39 + 2.4) * 18
        const r3 = 46 + smoothMid * 26 + bassPulse * 20

        const mask = [
          `radial-gradient(circle ${r1.toFixed(1)}% at ${x1.toFixed(1)}% ${y1.toFixed(1)}%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 52%, rgba(0,0,0,0) 100%)`,
          `radial-gradient(circle ${r2.toFixed(1)}% at ${x2.toFixed(1)}% ${y2.toFixed(1)}%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 52%, rgba(0,0,0,0) 100%)`,
          `radial-gradient(circle ${r3.toFixed(1)}% at ${x3.toFixed(1)}% ${y3.toFixed(1)}%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.4) 50%, rgba(0,0,0,0) 100%)`,
        ].join(', ')

        blurLayerRef.current.style.maskImage = mask
        blurLayerRef.current.style.webkitMaskImage = mask
        blurLayerRef.current.style.opacity = `${(0.55 + bassPulse * 0.45).toFixed(2)}`

        if (gradientDiffuserRef.current) {
          const { primaryColor: p, secondaryColor: s } = colorsRef.current
          const gx = 50 + Math.sin(flowTime * 0.35) * 22
          const gy = 50 + Math.cos(flowTime * 0.28) * 22
          const gradAngle = (flowTime * 18) % 360
          gradientDiffuserRef.current.style.maskImage = mask
          gradientDiffuserRef.current.style.webkitMaskImage = mask
          gradientDiffuserRef.current.style.background = `radial-gradient(circle 75% at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, ${p}55 0%, ${s}38 55%, transparent 100%), linear-gradient(${gradAngle.toFixed(0)}deg, ${p}33, ${s}28)`
          gradientDiffuserRef.current.style.opacity = `${(0.32 + bassPulse * 0.32).toFixed(2)}`
        }
      }

      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafId)
  }, [active])

  if (!active) return null

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 select-none bg-[#0a0a0d]">
      <div ref={cameraWrapRef} className="absolute inset-0 will-change-transform" style={{ transform: 'scale(1.04)' }}>
        {/* High-Resolution Static Sharp Album Art Cover */}
        {imageSrc && (
          <img
            src={imageSrc}
            alt=""
            onError={() => {
              if (!useFallbackSrc) setUseFallbackSrc(true)
            }}
            className="absolute inset-0 w-full h-full object-cover opacity-100"
            style={{
              filter: 'brightness(0.6)',
            }}
          />
        )}

        {/* Pre-blurred layer (fixed blur radius for 60fps; animates only mask & opacity) */}
        {imageSrc && (
          <div
            ref={blurLayerRef}
            className="absolute inset-0"
            style={{
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              maskComposite: 'add',
              WebkitMaskComposite: 'source-over',
            }}
          />
        )}

        {/* Soft Gradient Diffuser Tied to the Same Moving Mesh Mask */}
        {imageSrc && (
          <div
            ref={gradientDiffuserRef}
            className="absolute inset-0 mix-blend-screen"
            style={{
              opacity: 0.35,
              maskComposite: 'add',
              WebkitMaskComposite: 'source-over',
            }}
          />
        )}
      </div>

      {/* Subtle focal-zone contrast veil so bright covers don't clash with lyrics */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.06) 62%, transparent 100%)',
        }}
      />
    </div>
  )
})
