"use strict";
const electron = require("electron");
const path = require("path");
const os = require("os");
const youtubeDlExec = require("youtube-dl-exec");
const ytDlpPath = path.join(__dirname, "../node_modules/youtube-dl-exec/bin/yt-dlp.exe");
const youtubedl = youtubeDlExec.create(ytDlpPath);
const isDev = process.env.NODE_ENV === "development" || !electron.app.isPackaged;
let mainWindow = null;
function createWindow() {
  mainWindow = new electron.BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
      // Easier for streaming from external sources
    }
  });
  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}
electron.app.whenReady().then(() => {
  createWindow();
  electron.app.on("activate", () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    electron.app.quit();
  }
});
electron.ipcMain.handle("getStreamUrl", async (_, videoId) => {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  console.log(`
🎵 [Local yt-dlp] Extracting direct stream for ${videoId}...`);
  try {
    const output = await youtubedl(url, {
      dumpJson: true,
      format: "bestaudio/best",
      noWarnings: true,
      quiet: true,
      noPlaylist: true
    });
    console.log(`✅ [Local yt-dlp] Stream extracted successfully!`);
    return output.url || null;
  } catch (error) {
    console.error("Error extracting stream:", error);
    return null;
  }
});
electron.ipcMain.handle("downloadAudio", async (_, { videoId, title }) => {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const downloadsPath = path.join(os.homedir(), "Downloads");
  const safeTitle = title.replace(/[<>:"\/\\|?*]+/g, "_");
  const outputPath = path.join(downloadsPath, `${safeTitle}.%(ext)s`);
  console.log(`
⬇️ [Local yt-dlp] Downloading ${title} to ${downloadsPath}...`);
  try {
    await youtubedl(url, {
      format: "bestaudio/best",
      extractAudio: true,
      audioFormat: "mp3",
      audioQuality: 0,
      output: outputPath,
      noWarnings: true,
      quiet: true,
      noPlaylist: true
    });
    console.log(`✅ [Local yt-dlp] Download finished successfully!`);
    return { success: true };
  } catch (error) {
    console.error("❌ [Local yt-dlp] Error downloading audio:", error);
    return { success: false, error: error.message };
  }
});
