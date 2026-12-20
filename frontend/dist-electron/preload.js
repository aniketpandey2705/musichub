"use strict";
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("electronAPI", {
  getStreamUrl: (videoId) => ipcRenderer.invoke("getStreamUrl", videoId),
  cacheExternalAudio: (videoId, url) => ipcRenderer.invoke("cacheExternalAudio", { videoId, url }),
  searchYouTubeVideos: (query, limit) => ipcRenderer.invoke("searchYouTubeVideos", { query, limit }),
  getBackgroundVideoUrl: (videoId) => ipcRenderer.invoke("getBackgroundVideoUrl", videoId),
  downloadAudio: (videoId, title) => ipcRenderer.invoke("downloadAudio", { videoId, title }),
  cacheImage: (videoId, url) => ipcRenderer.invoke("cacheImage", { videoId, url }),
  getCachedImage: (videoId) => ipcRenderer.invoke("getCachedImage", videoId),
  getStreamCacheStats: () => ipcRenderer.invoke("getStreamCacheStats"),
  listCachedSongs: () => ipcRenderer.invoke("listCachedSongs"),
  removeCachedSong: (videoId) => ipcRenderer.invoke("removeCachedSong", videoId),
  clearStreamCache: () => ipcRenderer.invoke("clearStreamCache"),
  clearAllLocalData: () => ipcRenderer.invoke("clearAllLocalData"),
  saveImageFile: (dataUrl, defaultName) => ipcRenderer.invoke("saveImageFile", { dataUrl, defaultName }),
  copyImageToClipboard: (dataUrl) => ipcRenderer.invoke("copyImageToClipboard", { dataUrl }),
  getYoutubeAuthStatus: () => ipcRenderer.invoke("getYoutubeAuthStatus"),
  connectYoutubeAccount: () => ipcRenderer.invoke("connectYoutubeAccount"),
  disconnectYoutubeAccount: () => ipcRenderer.invoke("disconnectYoutubeAccount"),
  // Real-time download progress listeners (returns unsubscribe function)
  onStreamProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("stream-download-progress", handler);
    return () => ipcRenderer.removeListener("stream-download-progress", handler);
  },
  onStreamError: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("stream-download-error", handler);
    return () => ipcRenderer.removeListener("stream-download-error", handler);
  },
  removeStreamListeners: () => {
    ipcRenderer.removeAllListeners("stream-download-progress");
    ipcRenderer.removeAllListeners("stream-download-error");
  },
  // Floating Mini Widget IPC
  sendWidgetState: (state) => ipcRenderer.send("mini-widget-state", state),
  onWidgetState: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("mini-widget-state", handler);
    return () => ipcRenderer.removeListener("mini-widget-state", handler);
  },
  sendWidgetCommand: (cmd) => ipcRenderer.send("mini-widget-command", cmd),
  onWidgetCommand: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("mini-widget-command", handler);
    return () => ipcRenderer.removeListener("mini-widget-command", handler);
  },
  resizeMiniWidget: (expanded) => ipcRenderer.send("mini-widget-resize", { expanded }),
  moveMiniWidget: (dx, dy) => ipcRenderer.send("mini-widget-move", { dx, dy }),
  restoreMainWindow: () => ipcRenderer.send("mini-widget-restore")
});
