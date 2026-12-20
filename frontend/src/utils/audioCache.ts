export const DB_NAME = 'MusicHubAudioCache'
export const STORE_NAME = 'audioBlobs'
export const DB_VERSION = 1

const MAX_CACHE_SIZE_BYTES = 500 * 1024 * 1024 // 500 MB
const MAX_CACHE_AGE_MS = 24 * 60 * 60 * 1000 // 24 Hours auto-expire

interface CacheEntry {
  videoId: string
  blob: Blob
  timestamp: number
  size: number
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
    request.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'videoId' })
      }
    }
  })
}

/**
 * Remove any cache entries older than 24 hours.
 */
export async function purgeExpiredAudioCache(): Promise<void> {
  try {
    const db = await openDB()
    const now = Date.now()
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.getAll()
      request.onsuccess = () => {
        const entries = request.result as CacheEntry[]
        for (const entry of entries) {
          if (now - entry.timestamp > MAX_CACHE_AGE_MS) {
            store.delete(entry.videoId)
          }
        }
        resolve()
      }
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.error('Failed to purge expired audio cache', err)
  }
}

export async function deleteCachedAudio(videoId: string): Promise<void> {
  try {
    const db = await openDB()
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.delete(videoId)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.error('Failed to delete cached audio', err)
  }
}

export async function getCachedAudio(videoId: string): Promise<Blob | null> {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.get(videoId)
      request.onsuccess = () => {
        if (request.result) {
          const entry = request.result as CacheEntry
          // Check 24-hour expiration
          if (Date.now() - entry.timestamp > MAX_CACHE_AGE_MS) {
            store.delete(videoId)
            resolve(null)
            return
          }
          // Update timestamp on read for LRU
          entry.timestamp = Date.now()
          store.put(entry)
          resolve(entry.blob)
        } else {
          resolve(null)
        }
      }
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.error('Failed to get cached audio', err)
    return null
  }
}

export async function cacheAudio(videoId: string, url: string): Promise<void> {
  try {
    const exists = await getCachedAudio(videoId)
    if (exists) return

    const res = await fetch(url)
    if (!res.ok) throw new Error('Failed to fetch audio for caching')
    const blob = await res.blob()

    const db = await openDB()
    const entry: CacheEntry = {
      videoId,
      blob,
      timestamp: Date.now(),
      size: blob.size,
    }

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.put(entry)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })

    await enforceLRU()
  } catch (err) {
    console.error('Failed to cache audio', err)
  }
}

async function enforceLRU() {
  const db = await openDB()
  const now = Date.now()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.getAll()
    request.onsuccess = () => {
      const entries = request.result as CacheEntry[]
      // First remove any expired entries (> 24 hours)
      let activeEntries: CacheEntry[] = []
      for (const entry of entries) {
        if (now - entry.timestamp > MAX_CACHE_AGE_MS) {
          store.delete(entry.videoId)
        } else {
          activeEntries.push(entry)
        }
      }

      // Then enforce size limit
      let totalSize = activeEntries.reduce((sum, e) => sum + e.size, 0)
      if (totalSize > MAX_CACHE_SIZE_BYTES) {
        activeEntries.sort((a, b) => a.timestamp - b.timestamp)
        for (const entry of activeEntries) {
          if (totalSize <= MAX_CACHE_SIZE_BYTES) break
          store.delete(entry.videoId)
          totalSize -= entry.size
        }
      }
      resolve()
    }
    request.onerror = () => reject(request.error)
  })
}

export async function clearAudioCache(): Promise<void> {
  // 1. In Electron: clear stream cache files from PC disk (songs .webm, .m4a, .mp3 & images .jpg)
  // Permanent downloads in DOWNLOADS_DIR are NOT touched.
  if (window.electronAPI?.clearStreamCache) {
    try {
      await window.electronAPI.clearStreamCache()
    } catch (err) {
      console.error('Failed to clear electron stream cache:', err)
    }
  }

  // 2. Clear browser IndexedDB audio cache
  try {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.clear()
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.error('Failed to clear IndexedDB cache:', err)
  }
}

export interface AudioCacheStats {
  count: number
  audioCount: number
  imageCount: number
  sizeBytes: number
}

export async function getAudioCacheStats(): Promise<AudioCacheStats> {
  let electronStats = { count: 0, audioCount: 0, imageCount: 0, sizeBytes: 0 }
  if (window.electronAPI?.getStreamCacheStats) {
    try {
      electronStats = await window.electronAPI.getStreamCacheStats()
    } catch (e) {
      console.error('Failed to get electron stream cache stats:', e)
    }
  }

  // Purge expired (>24h) from IndexedDB
  await purgeExpiredAudioCache()

  let idbCount = 0
  let idbBytes = 0
  try {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const request = store.getAll()
      request.onsuccess = () => {
        const entries = request.result as CacheEntry[]
        idbCount = entries.length
        idbBytes = entries.reduce((sum, e) => sum + e.size, 0)
        resolve()
      }
      request.onerror = () => reject(request.error)
    })
  } catch (e) {}

  return {
    count: electronStats.count || idbCount,
    audioCount: electronStats.audioCount || idbCount,
    imageCount: electronStats.imageCount || 0,
    sizeBytes: electronStats.sizeBytes + idbBytes,
  }
}
