const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  getStreamUrl: (videoId: string) => ipcRenderer.invoke('getStreamUrl', videoId),
  cacheExternalAudio: (videoId: string, url: string) => ipcRenderer.invoke('cacheExternalAudio', { videoId, url }),
  searchYouTubeVideos: (query: string, limit?: number) => ipcRenderer.invoke('searchYouTubeVideos', { query, limit }),
  getBackgroundVideoUrl: (videoId: string) => ipcRenderer.invoke('getBackgroundVideoUrl', videoId),
  downloadAudio: (videoId: string, title: string) => ipcRenderer.invoke('downloadAudio', { videoId, title }),
  cacheImage: (videoId: string, url: string) => ipcRenderer.invoke('cacheImage', { videoId, url }),
  getCachedImage: (videoId: string) => ipcRenderer.invoke('getCachedImage', videoId),
  getStreamCacheStats: () => ipcRenderer.invoke('getStreamCacheStats'),
  listCachedSongs: () => ipcRenderer.invoke('listCachedSongs'),
  removeCachedSong: (videoId: string) => ipcRenderer.invoke('removeCachedSong', videoId),
  clearStreamCache: () => ipcRenderer.invoke('clearStreamCache'),
  clearAllLocalData: () => ipcRenderer.invoke('clearAllLocalData'),
  saveImageFile: (dataUrl: string, defaultName: string) => ipcRenderer.invoke('saveImageFile', { dataUrl, defaultName }),
  copyImageToClipboard: (dataUrl: string) => ipcRenderer.invoke('copyImageToClipboard', { dataUrl }),
  getYoutubeAuthStatus: () => ipcRenderer.invoke('getYoutubeAuthStatus'),
  connectYoutubeAccount: () => ipcRenderer.invoke('connectYoutubeAccount'),
  disconnectYoutubeAccount: () => ipcRenderer.invoke('disconnectYoutubeAccount'),

  // Real-time download progress listeners (returns unsubscribe function)
  onStreamProgress: (callback: (data: { videoId: string; percent: number; downloadedBytes: number; totalBytes: number }) => void) => {
    const handler = (_event: any, data: any) => callback(data)
    ipcRenderer.on('stream-download-progress', handler)
    return () => ipcRenderer.removeListener('stream-download-progress', handler)
  },
  onStreamError: (callback: (data: { videoId: string; error: string }) => void) => {
    const handler = (_event: any, data: any) => callback(data)
    ipcRenderer.on('stream-download-error', handler)
    return () => ipcRenderer.removeListener('stream-download-error', handler)
  },
  removeStreamListeners: () => {
    ipcRenderer.removeAllListeners('stream-download-progress')
    ipcRenderer.removeAllListeners('stream-download-error')
  },

  // Floating Mini Widget IPC
  sendWidgetState: (state: any) => ipcRenderer.send('mini-widget-state', state),
  onWidgetState: (callback: (state: any) => void) => {
    const handler = (_event: any, data: any) => callback(data)
    ipcRenderer.on('mini-widget-state', handler)
    return () => ipcRenderer.removeListener('mini-widget-state', handler)
  },
  sendWidgetCommand: (cmd: any) => ipcRenderer.send('mini-widget-command', cmd),
  onWidgetCommand: (callback: (cmd: any) => void) => {
    const handler = (_event: any, data: any) => callback(data)
    ipcRenderer.on('mini-widget-command', handler)
    return () => ipcRenderer.removeListener('mini-widget-command', handler)
  },
  resizeMiniWidget: (expanded: boolean) => ipcRenderer.send('mini-widget-resize', { expanded }),
  moveMiniWidget: (dx: number, dy: number) => ipcRenderer.send('mini-widget-move', { dx, dy }),
  restoreMainWindow: () => ipcRenderer.send('mini-widget-restore'),
})
