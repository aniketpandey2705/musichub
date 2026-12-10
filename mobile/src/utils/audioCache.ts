import * as FileSystem from 'expo-file-system/legacy'
import { File } from 'expo-file-system'

const CACHE_DIR = FileSystem.cacheDirectory + 'audio_cache/'
const CHUNK_SIZE = 512 * 1024 // 512 KB bounded chunks (avoids YouTube 403/throttling)

export async function initCache() {
  const dirInfo = await FileSystem.getInfoAsync(CACHE_DIR)
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true })
  }
}

export async function getCachedAudioUri(videoId: string): Promise<string | null> {
  await initCache()
  for (const ext of ['.m4a', '.mp3']) {
    const fileUri = CACHE_DIR + videoId + ext
    const info = await FileSystem.getInfoAsync(fileUri)
    if (info.exists) {
      if (info.size && info.size > 1024) {
        return info.uri
      }
      await FileSystem.deleteAsync(fileUri, { idempotent: true })
    }
  }
  return null
}

function parseContentRangeTotal(header: string | null): number | null {
  if (!header) return null
  const match = /\/(\d+)$/.exec(header.trim())
  return match ? parseInt(match[1], 10) : null
}

async function downloadChunkedToFile(
  streamUrl: string,
  fileUri: string,
  headers?: Record<string, string>
): Promise<boolean> {
  const file = new File(fileUri)
  file.create({ overwrite: true, intermediates: true })
  const handle = file.open()

  try {
    let offset = 0
    let totalBytes: number | null = null

    while (true) {
      const end = totalBytes !== null ? Math.min(offset + CHUNK_SIZE - 1, totalBytes - 1) : offset + CHUNK_SIZE - 1
      const res = await fetch(streamUrl, {
        method: 'GET',
        headers: {
          ...(headers ?? {}),
          Range: `bytes=${offset}-${end}`,
        },
      })

      if (res.status !== 200 && res.status !== 206) {
        console.warn(`[CACHE] Chunk HTTP ${res.status} at offset ${offset}`)
        return false
      }

      if (totalBytes === null) {
        totalBytes = parseContentRangeTotal(res.headers.get('content-range'))
      }

      const buf = await res.arrayBuffer()
      if (buf.byteLength === 0) break

      handle.writeBytes(new Uint8Array(buf))
      offset += buf.byteLength

      // If server returned 200 (full body) or we reached totalBytes, we're done
      if (res.status === 200) break
      if (totalBytes !== null && offset >= totalBytes) break
      if (buf.byteLength < CHUNK_SIZE && totalBytes === null) break
    }

    return offset > 1024
  } finally {
    try {
      handle.close()
    } catch {}
  }
}

export async function cacheAudioFile(
  videoId: string,
  streamUrl: string,
  headers?: Record<string, string>
): Promise<string | null> {
  await initCache()
  const existing = await getCachedAudioUri(videoId)
  if (existing) return existing

  const fileUri = CACHE_DIR + videoId + '.m4a'
  try {
    const isDirectYouTube = streamUrl.includes('googlevideo.com')
    if (!isDirectYouTube) {
      console.log(`[CACHE] Downloading ${videoId} natively...`)
      const res = await FileSystem.downloadAsync(streamUrl, fileUri, {
        headers: headers ?? {},
      })
      if (res.status < 200 || res.status >= 300) {
        console.warn(`[CACHE] Native download HTTP ${res.status} for ${videoId}`)
        await FileSystem.deleteAsync(fileUri, { idempotent: true })
        return null
      }
    } else {
      console.log(`[CACHE] Downloading ${videoId} to local cache (chunked)...`)
      const ok = await downloadChunkedToFile(streamUrl, fileUri, headers)
      if (!ok) {
        await FileSystem.deleteAsync(fileUri, { idempotent: true })
        return null
      }
    }
    const info = await FileSystem.getInfoAsync(fileUri)
    if (!info.exists || !info.size || info.size <= 1024) {
      await FileSystem.deleteAsync(fileUri, { idempotent: true })
      return null
    }
    console.log(`[CACHE] Ready ${videoId} (${Math.round(info.size / 1024)} KB)`)
    enforceCacheLimits().catch(() => {})
    return info.uri
  } catch (e) {
    console.warn('Failed to cache audio:', e)
    await FileSystem.deleteAsync(fileUri, { idempotent: true })
    return null
  }
}

async function enforceCacheLimits() {
  await initCache()
  const MAX_FILES = 20
  const dirContent = await FileSystem.readDirectoryAsync(CACHE_DIR)

  if (dirContent.length <= MAX_FILES) return

  const stats = await Promise.all(
    dirContent.map(async (filename) => {
      const uri = CACHE_DIR + filename
      const info = await FileSystem.getInfoAsync(uri)
      return { uri, time: info.exists ? info.modificationTime : 0 }
    })
  )

  stats.sort((a, b) => (a.time || 0) - (b.time || 0))

  const toDelete = stats.slice(0, stats.length - MAX_FILES)
  for (const item of toDelete) {
    await FileSystem.deleteAsync(item.uri, { idempotent: true })
  }
}

export async function clearAudioCache(): Promise<void> {
  await initCache()
  const dirContent = await FileSystem.readDirectoryAsync(CACHE_DIR)
  for (const filename of dirContent) {
    await FileSystem.deleteAsync(CACHE_DIR + filename, { idempotent: true })
  }
}

export async function getAudioCacheStats(): Promise<{ count: number; totalSize: number }> {
  await initCache()
  const dirContent = await FileSystem.readDirectoryAsync(CACHE_DIR)
  let totalSize = 0
  for (const filename of dirContent) {
    const info = await FileSystem.getInfoAsync(CACHE_DIR + filename)
    if (info.exists && info.size) {
      totalSize += info.size
    }
  }
  return { count: dirContent.length, totalSize }
}
