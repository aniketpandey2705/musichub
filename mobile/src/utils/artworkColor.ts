export interface ArtworkPalette {
  primary: string
  secondary: string
}

const CACHE = new Map<string, ArtworkPalette>()

function deterministicPalette(url: string): ArtworkPalette {
  let hash = 0
  for (let i = 0; i < url.length; i++) {
    hash = url.charCodeAt(i) + ((hash << 5) - hash)
  }
  const toHex = (seed: number) => {
    const r = 95 + (Math.abs(seed) % 140)
    const g = 75 + (Math.abs(seed >> 5) % 140)
    const b = 100 + (Math.abs(seed >> 11) % 140)
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
  }
  return { primary: toHex(hash), secondary: toHex(hash ^ 0x5bd1e995) }
}

/**
 * Extracts real dominant colors from an artwork URL using an offscreen HTML5 <canvas>,
 * falling back to a vibrant deterministic palette if CORS blocks pixel reads.
 */
export async function extractArtworkColor(url: string): Promise<ArtworkPalette> {
  if (!url) return { primary: '#FF2D55', secondary: '#7C3AED' }
  const cached = CACHE.get(url)
  if (cached) return cached

  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 24
        canvas.height = 24
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('no ctx')
        ctx.drawImage(img, 0, 0, 24, 24)
        const { data } = ctx.getImageData(0, 0, 24, 24)

        let r1 = 0, g1 = 0, b1 = 0, c1 = 0
        let r2 = 0, g2 = 0, b2 = 0, c2 = 0
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2]
          const max = Math.max(r, g, b), min = Math.min(r, g, b)
          const sat = max === 0 ? 0 : (max - min) / max
          if (max > 35 && sat > 0.2) {
            r1 += r; g1 += g; b1 += b; c1++
          } else if (max > 25) {
            r2 += r; g2 += g; b2 += b; c2++
          }
        }

        if (c1 === 0) {
          const fb = deterministicPalette(url)
          CACHE.set(url, fb)
          resolve(fb)
          return
        }

        const primary = `#${Math.round(r1 / c1).toString(16).padStart(2, '0')}${Math.round(g1 / c1).toString(16).padStart(2, '0')}${Math.round(b1 / c1).toString(16).padStart(2, '0')}`
        const secondary =
          c2 > 0
            ? `#${Math.round(r2 / c2).toString(16).padStart(2, '0')}${Math.round(g2 / c2).toString(16).padStart(2, '0')}${Math.round(b2 / c2).toString(16).padStart(2, '0')}`
            : primary

        const palette = { primary, secondary }
        CACHE.set(url, palette)
        resolve(palette)
      } catch {
        const fb = deterministicPalette(url)
        CACHE.set(url, fb)
        resolve(fb)
      }
    }
    img.onerror = () => {
      const fb = deterministicPalette(url)
      CACHE.set(url, fb)
      resolve(fb)
    }
    img.src = url
  })
}
