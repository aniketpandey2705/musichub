"use strict";
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("electronAPI", {
  getStreamUrl: (videoId) => ipcRenderer.invoke("getStreamUrl", videoId),
  downloadAudio: (videoId, title) => ipcRenderer.invoke("downloadAudio", { videoId, title })
});
