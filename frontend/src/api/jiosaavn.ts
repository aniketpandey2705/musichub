import { apiClient } from './client'

export interface JioSaavnCandidate {
  id: string
  title: string
  artist: string
  album: string
  image: string
  duration: number
  url: string
  score: number
}

export async function searchJioSaavnCandidates(
  title: string,
  artist?: string,
  durationSec?: number,
  limit = 8,
): Promise<JioSaavnCandidate[]> {
  const cleanTitle = (title || '').trim()
  if (!cleanTitle) return []
  const cleanArtist = (artist || '').replace(/\s*-\s*Topic$/i, '').trim()

  try {
    const { data } = await apiClient.get<{ results: JioSaavnCandidate[] }>('/player/jiosaavn/search', {
      params: {
        title: cleanTitle,
        artist: cleanArtist,
        duration: durationSec ? Math.round(durationSec) : 0,
        limit,
      },
      timeout: 10000,
    })
    return Array.isArray(data?.results) ? data.results : []
  } catch {
    return []
  }
}

const DEAD_BASE_COOLDOWN_MS = 10 * 60 * 1000
const deadBases = new Map<string, number>()

function getConfiguredBases(): string[] {
  const bases: string[] = []
  try {
    const stored = localStorage.getItem('jiosaavn_api_base')
    if (stored && stored.trim()) {
      bases.push(stored.trim().replace(/\/+$/, ''))
    }
  } catch {}
  const envBase = (import.meta as any)?.env?.VITE_JIOSAAVN_API_BASE
  if (typeof envBase === 'string' && envBase.trim()) {
    const clean = envBase.trim().replace(/\/+$/, '')
    if (!bases.includes(clean)) bases.push(clean)
  }
  return bases
}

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

  // 1. Primary: our own FastAPI backend calling JioSaavn directly (no dead third-party mirrors!)
  try {
    const { data } = await apiClient.get<{ url: string | null; title?: string; score?: number }>(
      '/player/jiosaavn/resolve',
      {
        params: {
          title: cleanTitle,
          artist: cleanArtist,
          duration: durationSec ? Math.round(durationSec) : 0,
        },
        timeout: 9000,
      },
    )
    if (data?.url) {
      console.log(`🎧 [JioSaavn] Matched "${data.title || cleanTitle}" (score=${data.score ?? '?'})`)
      return data.url
    }
  } catch {
    // Fall through to optional custom mirror if configured
  }

  const query = encodeURIComponent(cleanArtist ? `${cleanTitle} ${cleanArtist}` : cleanTitle)

  const bases = getConfiguredBases().filter((base) => {
    const blockedUntil = deadBases.get(base)
    return !blockedUntil || Date.now() > blockedUntil
  })
  if (bases.length === 0) return null

  for (const base of bases) {
    const endpoints = [
      `${base}/api/search/songs?query=${query}&limit=5`,
      `${base}/search/songs?query=${query}&limit=5`,
    ]

    for (const endpoint of endpoints) {
      const controller = new AbortController()
      const timer = window.setTimeout(() => controller.abort(), 5000)
      try {
        const res = await fetch(endpoint, { signal: controller.signal })
        window.clearTimeout(timer)
        if (res.status === 402 || res.status === 403 || res.status >= 500) {
          deadBases.set(base, Date.now() + DEAD_BASE_COOLDOWN_MS)
          break
        }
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
        deadBases.set(base, Date.now() + DEAD_BASE_COOLDOWN_MS)
        break
      }
    }
  }

  return null
}
