const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  getStreamUrl: (videoId: string) => ipcRenderer.invoke('getStreamUrl', videoId),
  downloadAudio: (videoId: string, title: string) => ipcRenderer.invoke('downloadAudio', { videoId, title }),
  cacheImage: (videoId: string, url: string) => ipcRenderer.invoke('cacheImage', { videoId, url }),
  getCachedImage: (videoId: string) => ipcRenderer.invoke('getCachedImage', videoId),
  getStreamCacheStats: () => ipcRenderer.invoke('getStreamCacheStats'),
  clearStreamCache: () => ipcRenderer.invoke('clearStreamCache'),
  clearAllLocalData: () => ipcRenderer.invoke('clearAllLocalData'),

  // Real-time download progress listeners
  onStreamProgress: (callback: (data: { videoId: string; percent: number; downloadedBytes: number; totalBytes: number }) => void) => {
    const handler = (_event: any, data: any) => callback(data)
    ipcRenderer.on('stream-download-progress', handler)
    return handler
  },
  onStreamError: (callback: (data: { videoId: string; error: string }) => void) => {
    const handler = (_event: any, data: any) => callback(data)
    ipcRenderer.on('stream-download-error', handler)
    return handler
  },
  removeStreamListeners: () => {
    ipcRenderer.removeAllListeners('stream-download-progress')
    ipcRenderer.removeAllListeners('stream-download-error')
  },
})
