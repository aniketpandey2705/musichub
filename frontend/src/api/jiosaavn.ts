const DEFAULT_JIOSAAVN_BASES = [
  'https://saavn.dev',
  'https://jiosaavn-api-privatecvc2.vercel.app',
]

function normalize(str: string): string {
  return (str || '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function pickBestDownloadUrl(downloadUrl: any): string | null {
  if (!Array.isArray(downloadUrl) || downloadUrl.length === 0) return null
  const preferred = ['320kbps', '160kbps', '96kbps', '48kbps', '12kbps']
  for (const q of preferred) {
    const match = downloadUrl.find((item: any) => item?.quality === q && (item?.url || item?.link))
    if (match) return match.url || match.link
  }
  const last = downloadUrl[downloadUrl.length - 1]
  return last?.url || last?.link || null
}

function scoreCandidate(song: any, title: string, artist?: string, durationSec?: number): number {
  let score = 0
  const targetTitle = normalize(title)
  const candTitle = normalize(song?.name || song?.title || '')

  if (candTitle && targetTitle) {
    if (candTitle === targetTitle) score += 60
    else if (candTitle.includes(targetTitle) || targetTitle.includes(candTitle)) score += 35
    else {
      const targetWords = targetTitle.split(' ').filter((w) => w.length > 2)
      const hits = targetWords.filter((w) => candTitle.includes(w)).length
      score += targetWords.length > 0 ? (hits / targetWords.length) * 25 : 0
    }
  }

  const candArtists = normalize(
    song?.artists?.primary?.map((a: any) => a?.name).join(' ') ||
      song?.primaryArtists ||
      song?.subtitle ||
      '',
  )
  const targetArtist = normalize(artist || '')
  if (candArtists && targetArtist) {
    const artistWords = targetArtist.split(' ').filter((w) => w.length > 2)
    const hits = artistWords.filter((w) => candArtists.includes(w)).length
    if (hits > 0) score += (hits / artistWords.length) * 25
  }

  const candDur = Number(song?.duration) || 0
  if (candDur > 0 && durationSec && durationSec > 0) {
    const diff = Math.abs(candDur - durationSec)
    if (diff <= 5) score += 15
    else if (diff <= 15) score += 8
    else if (diff > 45) score -= 15
  }

  return score
}

/**
 * Fallback audio resolver using sumitkolhe/jiosaavn-api when local yt-dlp fails.
 * Returns a direct stream URL (highest available bitrate) or null.
 */
export async function resolveJioSaavnFallback(
  title: string,
  artist?: string,
  durationSec?: number,
): Promise<string | null> {
  const cleanTitle = (title || '').trim()
  if (!cleanTitle) return null

  const cleanArtist = (artist || '').replace(/\s*-\s*Topic$/i, '').trim()
  const query = encodeURIComponent(cleanArtist ? `${cleanTitle} ${cleanArtist}` : cleanTitle)

  let customBase: string | null = null
  try {
    const stored = localStorage.getItem('jiosaavn_api_base')
    if (stored && stored.trim()) {
      customBase = stored.trim().replace(/\/+$/, '')
    }
  } catch {}

  const bases = customBase ? [customBase, ...DEFAULT_JIOSAAVN_BASES] : DEFAULT_JIOSAAVN_BASES

  for (const base of bases) {
    const endpoints = [
      `${base}/api/search/songs?query=${query}&limit=5`,
      `${base}/search/songs?query=${query}&limit=5`,
    ]

    for (const endpoint of endpoints) {
      const controller = new AbortController()
      const timer = window.setTimeout(() => controller.abort(), 6000)
      try {
        const res = await fetch(endpoint, { signal: controller.signal })
        window.clearTimeout(timer)
        if (!res.ok) continue

        const json = await res.json()
        const results = json?.data?.results ?? json?.results ?? []
        if (!Array.isArray(results) || results.length === 0) continue

        let bestSong: any = null
        let bestScore = -Infinity
        for (const song of results) {
          const url = pickBestDownloadUrl(song?.downloadUrl)
          if (!url) continue
          const s = scoreCandidate(song, cleanTitle, cleanArtist, durationSec)
          if (s > bestScore) {
            bestScore = s
            bestSong = { song, url }
          }
        }

        if (bestSong && bestScore >= 20) {
          console.log(
            `🎧 [JioSaavn Fallback] Matched "${bestSong.song?.name || bestSong.song?.title}" (score=${bestScore.toFixed(0)}) via ${base}`,
          )
          return bestSong.url
        }
      } catch {
        window.clearTimeout(timer)
      }
    }
  }

  return null
}
