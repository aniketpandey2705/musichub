import { useState, useEffect } from 'react'
import { getProxyImageUrl } from './image'

export interface SongPalette {
  primary: string
  secondary: string
  glow: string
}

const DEFAULT_PALETTE: SongPalette = {
  primary: '#FF2D55',
  secondary: '#FF6B81',
  glow: 'rgba(255, 45, 85, 0.85)',
}

const colorCache = new Map<string, SongPalette>()

// Deterministic fallback color based on song title or id
export function getDeterministicColor(seed: string): SongPalette {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i)
    hash |= 0
  }
  const hue = Math.abs(hash) % 360
  const primary = `hsl(${hue}, 85%, 54%)`
  const secondary = `hsl(${(hue + 28) % 360}, 90%, 64%)`
  return {
    primary,
    secondary,
    glow: `hsla(${hue}, 85%, 54%, 0.85)`,
  }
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
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0)
        break
      case g:
        h = (b - r) / d + 2
        break
      case b:
        h = (r - g) / d + 4
        break
    }
    h /= 6
  }

  return [h * 360, s, l]
}

function hslToHex(h: number, s: number, l: number): string {
  l = Math.max(0.44, Math.min(0.60, l)) // Optimal brightness for crisp light streak
  s = Math.max(0.75, Math.min(1.0, s))  // Optimal saturation for vivid neon aesthetic

  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let r = 0, g = 0, b = 0

  if (0 <= h && h < 60) {
    r = c; g = x; b = 0
  } else if (60 <= h && h < 120) {
    r = x; g = c; b = 0
  } else if (120 <= h && h < 180) {
    r = 0; g = c; b = x
  } else if (180 <= h && h < 240) {
    r = 0; g = x; b = c
  } else if (240 <= h && h < 300) {
    r = x; g = 0; b = c
  } else if (300 <= h && h < 360) {
    r = c; g = 0; b = x
  }

  const toHex = (n: number) => {
    const hex = Math.round((n + m) * 255).toString(16)
    return hex.length === 1 ? '0' + hex : hex
  }

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

interface HueBucket {
  hueSum: number
  satSum: number
  lightSum: number
  weight: number
  count: number
}

/**
 * Extracts the true dominant, vibrant color theme from the song's album art.
 * Uses center-weighted color quantization to ignore black letterbox bars
 * and stray single-pixel artifacts.
 */
export function useSongColor(thumbnailUrl?: string | null, seedString?: string): SongPalette {
  const [palette, setPalette] = useState<SongPalette>(() => {
    if (thumbnailUrl && colorCache.has(thumbnailUrl)) {
      return colorCache.get(thumbnailUrl)!
    }
    return seedString ? getDeterministicColor(seedString) : DEFAULT_PALETTE
  })

  useEffect(() => {
    if (!thumbnailUrl) {
      if (seedString) setPalette(getDeterministicColor(seedString))
      return
    }

    if (colorCache.has(thumbnailUrl)) {
      setPalette(colorCache.get(thumbnailUrl)!)
      return
    }

    let isCancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const proxyUrl = getProxyImageUrl(thumbnailUrl)

    img.onload = () => {
      if (isCancelled) return
      try {
        const canvas = document.createElement('canvas')
        const sampleSize = 48
        canvas.width = sampleSize
        canvas.height = sampleSize
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        // Crop center 75% to eliminate YouTube black letterbox bars on top/bottom
        const naturalW = img.naturalWidth || 320
        const naturalH = img.naturalHeight || 180
        const cropX = naturalW * 0.12
        const cropY = naturalH * 0.15
        const cropW = naturalW * 0.76
        const cropH = naturalH * 0.70

        ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, sampleSize, sampleSize)
        const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize).data

        // 12 Hue Buckets (30 degrees each) for dominant color clustering
        const buckets: HueBucket[] = Array.from({ length: 12 }, () => ({
          hueSum: 0,
          satSum: 0,
          lightSum: 0,
          weight: 0,
          count: 0,
        }))

        for (let i = 0; i < imageData.length; i += 8) {
          const r = imageData[i]
          const g = imageData[i + 1]
          const b = imageData[i + 2]
          const a = imageData[i + 3]

          if (a < 128) continue

          const [h, s, l] = rgbToHsl(r, g, b)

          // Discard dark shadows / border pixels and washed-out pure whites
          if (l < 0.14 || l > 0.88) continue
          // Skip low-saturation grays
          if (s < 0.18) continue

          const bucketIdx = Math.floor(h / 30) % 12
          const weight = s * 2.2 + (1.0 - Math.abs(l - 0.5) * 1.5)
          const bucket = buckets[bucketIdx]

          bucket.hueSum += h * weight
          bucket.satSum += s * weight
          bucket.lightSum += l * weight
          bucket.weight += weight
          bucket.count += 1
        }

        // Find the dominant color cluster
        let bestBucket: HueBucket | null = null
        let maxWeight = 0

        for (const bucket of buckets) {
          if (bucket.count > 0 && bucket.weight > maxWeight) {
            maxWeight = bucket.weight
            bestBucket = bucket
          }
        }

        if (bestBucket && bestBucket.count >= 3) {
          const avgHue = bestBucket.hueSum / bestBucket.weight
          const avgSat = bestBucket.satSum / bestBucket.weight
          const primary = hslToHex(avgHue, Math.max(0.78, avgSat), 0.54)
          const secondary = hslToHex((avgHue + 28) % 360, Math.max(0.82, avgSat), 0.64)
          const result: SongPalette = {
            primary,
            secondary,
            glow: primary,
          }
          colorCache.set(thumbnailUrl, result)
          setPalette(result)
        } else if (seedString) {
          const fallback = getDeterministicColor(seedString)
          colorCache.set(thumbnailUrl, fallback)
          setPalette(fallback)
        }
      } catch (err) {
        if (seedString) {
          const fallback = getDeterministicColor(seedString)
          setPalette(fallback)
        }
      }
    }

    img.onerror = () => {
      if (isCancelled) return
      if (seedString) {
        setPalette(getDeterministicColor(seedString))
      }
    }

    img.src = proxyUrl

    return () => {
      isCancelled = true
    }
  }, [thumbnailUrl, seedString])

  return palette
}
