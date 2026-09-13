import { app, BrowserWindow, ipcMain, protocol } from 'electron'

protocol.registerSchemesAsPrivileged([
  { scheme: 'projectsong-media', privileges: { bypassCSP: true, stream: true, supportFetchAPI: true } }
])
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import os from 'os'
import fs from 'fs-extra'
import { create } from 'youtube-dl-exec'

const __dirname = dirname(fileURLToPath(import.meta.url))

// Explicitly provide binary path to avoid bundler path resolution issues
const ytDlpPath = join(__dirname, '../node_modules/youtube-dl-exec/bin/yt-dlp.exe')
const youtubedl = create(ytDlpPath)

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// Set up local folders
const DOWNLOADS_DIR = join(app.getPath('music'), 'ProjectSong')
const CACHE_DIR = join(app.getPath('userData'), 'StreamCache')

fs.ensureDirSync(DOWNLOADS_DIR)
fs.ensureDirSync(CACHE_DIR)

function cleanOldCache() {
  try {
    const files = fs.readdirSync(CACHE_DIR)
    const now = Date.now()
    const ONE_DAY = 24 * 60 * 60 * 1000

    for (const file of files) {
      const filePath = join(CACHE_DIR, file)
      const stats = fs.statSync(filePath)
      if (now - stats.mtimeMs > ONE_DAY) {
        fs.unlinkSync(filePath)
        console.log(`🗑️ [Cache] Deleted old stream cache: ${file}`)
      }
    }
  } catch (err) {
    console.error('Error cleaning cache:', err)
  }
}

function findLocalAudio(videoId: string): string | null {
  // 1. Check permanent downloads
  try {
    const downloadFiles = fs.readdirSync(DOWNLOADS_DIR)
    const match = downloadFiles.find(f => f.includes(`[${videoId}]`) && f.endsWith('.mp3'))
    if (match) return `projectsong-media://${join(DOWNLOADS_DIR, match).replace(/\\/g, '/')}`
  } catch (e) {}

  // 2. Check stream cache
  const cacheFile = join(CACHE_DIR, `${videoId}.mp3`)
  if (fs.existsSync(cacheFile)) {
    // Touch file to update mtime
    fs.utimesSync(cacheFile, new Date(), new Date())
    return `projectsong-media://${cacheFile.replace(/\\/g, '/')}`
  }
  return null
}

function cacheStreamInBackground(videoId: string) {
  const url = `https://www.youtube.com/watch?v=${videoId}`
  const cacheFile = join(CACHE_DIR, `${videoId}.mp3`)
  
  if (fs.existsSync(cacheFile)) return;

  console.log(`\n⬇️ [Cache] Background caching stream for ${videoId}...`)
  youtubedl(url, {
    format: 'bestaudio/best',
    extractAudio: true,
    audioFormat: 'mp3',
    audioQuality: 0,
    output: cacheFile,
    noWarnings: true,
    quiet: true,
    noPlaylist: true,
  }).then(() => {
    console.log(`✅ [Cache] Background cache finished for ${videoId}`)
  }).catch(err => {
    console.error(`❌ [Cache] Background cache failed for ${videoId}:`, err.message)
    if (fs.existsSync(cacheFile)) fs.unlinkSync(cacheFile)
  })
}

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }
}

app.whenReady().then(() => {
  // Register custom protocol for local media playback bypassing CORS
  protocol.registerFileProtocol('projectsong-media', (request, callback) => {
    const url = request.url.replace('projectsong-media://', '')
    try {
      return callback(decodeURIComponent(url))
    }
    catch (error) {
      console.error(error)
    }
  })

  cleanOldCache()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// IPC Handlers
ipcMain.handle('getStreamUrl', async (_, videoId: string) => {
  const localUrl = findLocalAudio(videoId)
  if (localUrl) {
    console.log(`⚡ [Cache] Found local audio for ${videoId}`)
    return localUrl
  }

  const url = `https://www.youtube.com/watch?v=${videoId}`
  console.log(`\n🎵 [Local yt-dlp] Extracting direct stream for ${videoId}...`)
  
  try {
    const output = await youtubedl(url, {
      dumpJson: true,
      format: 'bestaudio/best',
      noWarnings: true,
      quiet: true,
      noPlaylist: true,
    }) as any;
    
    console.log(`✅ [Local yt-dlp] Stream extracted successfully!`)
    cacheStreamInBackground(videoId)
    return output.url || null;
  } catch (error) {
    console.error('Error extracting stream:', error)
    return null;
  }
})

ipcMain.handle('downloadAudio', async (_, { videoId, title }: { videoId: string, title: string }) => {
  const url = `https://www.youtube.com/watch?v=${videoId}`
  const safeTitle = title.replace(/[<>:"\/\\|?*]+/g, '_')
  const outputPath = join(DOWNLOADS_DIR, `${safeTitle} [${videoId}].mp3`)

  if (fs.existsSync(outputPath)) {
    return { success: true, message: 'Already downloaded' }
  }

  console.log(`\n⬇️ [Local yt-dlp] Downloading ${title} to ${DOWNLOADS_DIR}...`)

  try {
    await youtubedl(url, {
      format: 'bestaudio/best',
      extractAudio: true,
      audioFormat: 'mp3',
      audioQuality: 0,
      output: outputPath,
      noWarnings: true,
      quiet: true,
      noPlaylist: true,
    })
    
    console.log(`✅ [Local yt-dlp] Download finished successfully!`)
    return { success: true }
  } catch (error: any) {
    console.error('❌ [Local yt-dlp] Error downloading audio:', error)
    return { success: false, error: error.message }
  }
})
