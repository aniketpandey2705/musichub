export const DB_NAME = 'MusicHubAudioCache'
export const STORE_NAME = 'audioBlobs'
export const DB_VERSION = 1

const MAX_CACHE_SIZE_BYTES = 500 * 1024 * 1024 // 500 MB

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

export async function getCachedAudio(videoId: string): Promise<Blob | null> {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const request = store.get(videoId)
      request.onsuccess = () => {
        if (request.result) {
          // Update timestamp on read for LRU
          const entry = request.result as CacheEntry
          entry.timestamp = Date.now()
          updateTimestamp(entry).catch(console.error)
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

async function updateTimestamp(entry: CacheEntry) {
  const db = await openDB()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.put(entry)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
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
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.getAll()
    request.onsuccess = () => {
      const entries = request.result as CacheEntry[]
      let totalSize = entries.reduce((sum, e) => sum + e.size, 0)
      if (totalSize > MAX_CACHE_SIZE_BYTES) {
        entries.sort((a, b) => a.timestamp - b.timestamp)
        const deleteTx = db.transaction(STORE_NAME, 'readwrite')
        const deleteStore = deleteTx.objectStore(STORE_NAME)
        for (const entry of entries) {
          if (totalSize <= MAX_CACHE_SIZE_BYTES) break
          deleteStore.delete(entry.videoId)
          totalSize -= entry.size
        }
      }
      resolve()
    }
    request.onerror = () => reject(request.error)
  })
}

export async function clearAudioCache(): Promise<void> {
  const db = await openDB()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.clear()
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

export async function getAudioCacheStats(): Promise<{ count: number, sizeBytes: number }> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const request = store.getAll()
    request.onsuccess = () => {
      const entries = request.result as CacheEntry[]
      resolve({
        count: entries.length,
        sizeBytes: entries.reduce((sum, e) => sum + e.size, 0),
      })
    }
    request.onerror = () => reject(request.error)
  })
}
