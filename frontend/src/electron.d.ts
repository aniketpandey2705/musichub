interface StreamProgressData {
  videoId: string
  percent: number
  downloadedBytes: number
  totalBytes: number
}

interface StreamErrorData {
  videoId: string
  error: string
}

interface Window {
  electronAPI: {
    getStreamUrl: (videoId: string) => Promise<string | null>
    downloadAudio: (videoId: string, title: string) => Promise<{ success: boolean; error?: string }>
    cacheImage: (videoId: string, url: string) => Promise<void>
    getCachedImage: (videoId: string) => Promise<string | null>
    getStreamCacheStats: () => Promise<{ count: number; audioCount: number; imageCount: number; sizeBytes: number }>
    clearStreamCache: () => Promise<{ success: boolean; count?: number; error?: string }>
    clearAllLocalData: () => Promise<{ success: boolean; error?: string }>
    onStreamProgress: (callback: (data: StreamProgressData) => void) => any
    onStreamError: (callback: (data: StreamErrorData) => void) => any
    removeStreamListeners: () => void
  }
}
