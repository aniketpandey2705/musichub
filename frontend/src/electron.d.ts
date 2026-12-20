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

interface MiniWidgetTrackState {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  isPlaying: boolean
  currentTime: number
  isFavorite: boolean
}

interface MiniWidgetCommand {
  type: 'toggle' | 'next' | 'prev' | 'seek' | 'toggleLike' | 'restore'
  value?: number
}

interface Window {
  electronAPI: {
    getStreamUrl: (videoId: string) => Promise<string | null>
    cacheExternalAudio: (videoId: string, url: string) => Promise<string | null>
    searchYouTubeVideos: (query: string, limit?: number) => Promise<Array<{
      video_id: string
      title: string
      channel: string
      duration: number
      thumbnail_url: string
    }>>
    getBackgroundVideoUrl: (videoId: string) => Promise<string | null>
    downloadAudio: (videoId: string, title: string) => Promise<{ success: boolean; error?: string }>
    cacheImage: (videoId: string, url: string) => Promise<void>
    getCachedImage: (videoId: string) => Promise<string | null>
    getStreamCacheStats: () => Promise<{ count: number; audioCount: number; imageCount: number; sizeBytes: number }>
    listCachedSongs: () => Promise<Array<{ fileName: string; videoId: string; sizeBytes: number; updatedAt: number }>>
    removeCachedSong: (videoId: string) => Promise<{ success: boolean; removed: number; error?: string }>
    clearStreamCache: () => Promise<{ success: boolean; count?: number; error?: string }>
    clearAllLocalData: () => Promise<{ success: boolean; error?: string }>
    saveImageFile?: (dataUrl: string, defaultName: string) => Promise<{ success: boolean; canceled?: boolean; filePath?: string; error?: string }>
    copyImageToClipboard?: (dataUrl: string) => Promise<{ success: boolean; error?: string }>
    getYoutubeAuthStatus?: () => Promise<{ connected: boolean }>
    connectYoutubeAccount?: () => Promise<{ connected: boolean; canceled?: boolean }>
    disconnectYoutubeAccount?: () => Promise<{ connected: boolean }>
    onStreamProgress: (callback: (data: StreamProgressData) => void) => any
    onStreamError: (callback: (data: StreamErrorData) => void) => any
    removeStreamListeners: () => void
    sendWidgetState?: (state: MiniWidgetTrackState | null) => void
    onWidgetState?: (callback: (state: MiniWidgetTrackState | null) => void) => () => void
    sendWidgetCommand?: (cmd: MiniWidgetCommand) => void
    onWidgetCommand?: (callback: (cmd: MiniWidgetCommand) => void) => () => void
    resizeMiniWidget?: (expanded: boolean) => void
    moveMiniWidget?: (dx: number, dy: number) => void
    restoreMainWindow?: () => void
  }
}
