import * as FileSystem from 'expo-file-system/legacy'

const CACHE_DIR = FileSystem.cacheDirectory + 'audio_cache/'

export async function initCache() {
  const dirInfo = await FileSystem.getInfoAsync(CACHE_DIR)
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true })
  }
}

export async function getCachedAudioUri(videoId: string): Promise<string | null> {
  await initCache()
  const fileUri = CACHE_DIR + videoId + '.mp3'
  const info = await FileSystem.getInfoAsync(fileUri)
  if (info.exists) {
    if (info.size && info.size > 1024) {
      return info.uri
    }
    // Delete corrupt or 0-byte cached files (<1KB)
    await FileSystem.deleteAsync(fileUri, { idempotent: true })
  }
  return null
}

export async function cacheAudioFile(videoId: string, streamUrl: string): Promise<void> {
  await initCache()
  const fileUri = CACHE_DIR + videoId + '.mp3'
  const info = await FileSystem.getInfoAsync(fileUri)
  if (!info.exists || (info.size && info.size <= 1024)) {
    try {
      const res = await FileSystem.downloadAsync(streamUrl, fileUri)
      if (res.status !== 200) {
        await FileSystem.deleteAsync(fileUri, { idempotent: true })
        return
      }
      await enforceCacheLimits()
    } catch (e) {
      console.warn('Failed to cache audio:', e)
      await FileSystem.deleteAsync(fileUri, { idempotent: true })
    }
  }
}

async function enforceCacheLimits() {
  await initCache()
  const MAX_FILES = 20
  const dirContent = await FileSystem.readDirectoryAsync(CACHE_DIR)

  if (dirContent.length <= MAX_FILES) return

  // Get stats for all files to sort by modification time (or just delete random/oldest)
  const stats = await Promise.all(
    dirContent.map(async (filename) => {
      const uri = CACHE_DIR + filename
      const info = await FileSystem.getInfoAsync(uri)
      return { uri, time: info.exists ? info.modificationTime : 0 }
    })
  )

  stats.sort((a, b) => (a.time || 0) - (b.time || 0)) // oldest first

  const toDelete = stats.slice(0, stats.length - MAX_FILES)
  for (const file of toDelete) {
    await FileSystem.deleteAsync(file.uri, { idempotent: true })
  }
}

export async function getCacheStats() {
  await initCache()
  const dirContent = await FileSystem.readDirectoryAsync(CACHE_DIR)
  let sizeBytes = 0
  for (const filename of dirContent) {
    const info = await FileSystem.getInfoAsync(CACHE_DIR + filename)
    if (info.exists && !info.isDirectory) {
      sizeBytes += info.size || 0
    }
  }
  return { count: dirContent.length, sizeBytes }
}

export async function clearCache() {
  await FileSystem.deleteAsync(CACHE_DIR, { idempotent: true })
  await initCache()
}
