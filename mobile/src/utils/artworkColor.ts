/**
 * artworkColor.ts — artwork color extraction and blending
 *
 * Stage 4: extract dominant palette from artwork thumbnails.
 * Blends extracted color 30/70 with the base background (#0A0A0F)
 * so it's never shown raw/bright — always dark and muted.
 *
 * Cache: in-memory LRU (last 50 URLs) + AsyncStorage for persistence.
 *
 * NOTE: react-native-image-colors requires a custom Expo dev build.
 * In Expo Go the native module is unavailable — this file catches that
 * error at call time and returns the fallback palette without crashing.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Colors } from '../constants/theme'

// Lazy accessor — avoids crashing on Expo Go where the native module is missing
function getColorsFn(): ((url: string, config: Record<string, unknown>) => Promise<unknown>) | null {
  // To use react-native-image-colors natively, uncomment the require below
  // and run a custom dev build (`npx expo run:android` or `npx expo run:ios`).
  // For Expo Go, we return null to use the fallback deterministic color.
  return null
  /*
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('react-native-image-colors').getColors
  } catch {
    return null
  }
  */
}

const CACHE_PREFIX = 'musichub_artwork_color_'
const MEM_CACHE = new Map<string, ArtworkPalette>()
const MEM_CACHE_MAX = 50

export interface ArtworkPalette {
  primary: string    // blended foreground color for text/UI accent
  secondary: string  // secondary blended color
}

/**
 * Extract and blend the dominant color from an artwork URL.
 * Returns a palette with blended (dark-biased) colors.
 * Falls back to the base background palette on error.
 */
export async function extractArtworkColor(url: string): Promise<ArtworkPalette> {
  if (!url) return fallback()

  // 1. Memory cache
  if (MEM_CACHE.has(url)) return MEM_CACHE.get(url)!

  // 2. Disk cache
  try {
    const stored = await AsyncStorage.getItem(CACHE_PREFIX + url)
    if (stored) {
      const parsed = JSON.parse(stored) as ArtworkPalette
      setMemCache(url, parsed)
      return parsed
    }
  } catch { /* ignore */ }

  // 3. Extract
  try {
    const getColors = getColorsFn()
    if (!getColors) return fallback(url)

    const baseColor: string = Colors.bgBase
    const result = await getColors(url, {
      fallback: baseColor,
      cache: true,
      key: url,
    }) as any

    let raw1: string = baseColor
    let raw2: string = baseColor

    if (result.platform === 'android') {
      raw1 = result.dominant ?? result.average ?? baseColor
      raw2 = result.muted ?? result.darkVibrant ?? baseColor
    } else if (result.platform === 'ios') {
      raw1 = result.primary ?? baseColor
      raw2 = result.secondary ?? baseColor
    } else if (result.platform === 'web') {
      raw1 = result.dominant ?? baseColor
      raw2 = result.lightVibrant ?? baseColor
    }

    // Blend toward bgBase — artwork color at 30%, base at 70%
    const palette: ArtworkPalette = {
      primary: blendHex(raw1, baseColor, 0.30),
      secondary: blendHex(raw2, baseColor, 0.25),
    }

    setMemCache(url, palette)

    // Persist to disk (best effort)
    AsyncStorage.setItem(CACHE_PREFIX + url, JSON.stringify(palette)).catch(() => {})

    return palette
  } catch {
    return fallback(url)
  }
}

function fallback(url?: string): ArtworkPalette {
  if (!url) {
    const base: string = Colors.bgBase
    return { primary: base, secondary: base }
  }

  // Generate a deterministic color from the URL string for Expo Go testing
  let hash = 0
  for (let i = 0; i < url.length; i++) {
    hash = url.charCodeAt(i) + ((hash << 5) - hash)
  }
  
  // Create a somewhat vibrant hex color
  let color = '#'
  for (let i = 0; i < 3; i++) {
    const value = (hash >> (i * 8)) & 0xFF
    color += ('00' + Math.max(80, value).toString(16)).slice(-2) // ensure it's not too dark
  }

  const base: string = Colors.bgBase
  return {
    primary: blendHex(color, base, 0.30),
    secondary: blendHex(color, base, 0.25),
  }
}

function setMemCache(url: string, palette: ArtworkPalette) {
  if (MEM_CACHE.size >= MEM_CACHE_MAX) {
    // Evict the oldest entry
    const firstKey = MEM_CACHE.keys().next().value
    if (firstKey) MEM_CACHE.delete(firstKey)
  }
  MEM_CACHE.set(url, palette)
}

/**
 * Blend two hex colors.
 * @param hex  source hex color
 * @param base base hex color
 * @param amount 0 → pure base, 1 → pure hex
 */
function blendHex(hex: string, base: string, amount: number): string {
  try {
    const parse = (h: string): [number, number, number] => {
      // Strip alpha if present (#RRGGBBAA or #RGBA)
      const c = h.replace('#', '').trim()
      if (c.length === 8) {
        return [
          parseInt(c.slice(0, 2), 16),
          parseInt(c.slice(2, 4), 16),
          parseInt(c.slice(4, 6), 16),
        ]
      } else if (c.length === 6) {
        return [
          parseInt(c.slice(0, 2), 16),
          parseInt(c.slice(2, 4), 16),
          parseInt(c.slice(4, 6), 16),
        ]
      } else if (c.length === 3) {
        return [
          parseInt(c[0] + c[0], 16),
          parseInt(c[1] + c[1], 16),
          parseInt(c[2] + c[2], 16),
        ]
      }
      return [10, 10, 15]
    }

    const [r1, g1, b1] = parse(hex)
    const [r2, g2, b2] = parse(base)

    // Clamp the extracted channel to avoid over-bright values
    const clamp = (v: number) => Math.min(v, 160) // max channel value = 160/255 ≈ 63% brightness
    const r = Math.round(r2 + (clamp(r1) - r2) * amount)
    const g = Math.round(g2 + (clamp(g1) - g2) * amount)
    const b = Math.round(b2 + (clamp(b1) - b2) * amount)

    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
  } catch {
    return base
  }
}
