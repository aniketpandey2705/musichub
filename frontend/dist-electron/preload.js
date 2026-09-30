"use strict";
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("electronAPI", {
  getStreamUrl: (videoId) => ipcRenderer.invoke("getStreamUrl", videoId),
  downloadAudio: (videoId, title) => ipcRenderer.invoke("downloadAudio", { videoId, title }),
  cacheImage: (videoId, url) => ipcRenderer.invoke("cacheImage", { videoId, url }),
  getCachedImage: (videoId) => ipcRenderer.invoke("getCachedImage", videoId),
  getStreamCacheStats: () => ipcRenderer.invoke("getStreamCacheStats"),
  clearStreamCache: () => ipcRenderer.invoke("clearStreamCache"),
  clearAllLocalData: () => ipcRenderer.invoke("clearAllLocalData"),
  // Real-time download progress listeners
  onStreamProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("stream-download-progress", handler);
    return handler;
  },
  onStreamError: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("stream-download-error", handler);
    return handler;
  },
  removeStreamListeners: () => {
    ipcRenderer.removeAllListeners("stream-download-progress");
    ipcRenderer.removeAllListeners("stream-download-error");
  }
});
