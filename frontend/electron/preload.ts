const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  getStreamUrl: (videoId: string) => ipcRenderer.invoke('getStreamUrl', videoId),
  downloadAudio: (videoId: string, title: string) => ipcRenderer.invoke('downloadAudio', { videoId, title })
})
