import { app, BrowserWindow, ipcMain, protocol } from 'electron'

protocol.registerSchemesAsPrivileged([
  { scheme: 'projectsong-media', privileges: { bypassCSP: true, stream: true, supportFetchAPI: true, corsEnabled: true } }
])
import { join, dirname, delimiter } from 'path'
import { fileURLToPath } from 'url'
import os from 'os'
import fs from 'fs-extra'
import { create } from 'youtube-dl-exec'

const __dirname = dirname(fileURLToPath(import.meta.url))

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const getUnpackedPath = (p: string) => isDev ? p : p.replace('app.asar', 'app.asar.unpacked');

// Explicitly provide binary path to avoid bundler path resolution issues
const ytDlpExe = os.platform() === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'
const ytDlpPath = getUnpackedPath(join(__dirname, '../node_modules/youtube-dl-exec/bin', ytDlpExe))
const youtubedl = create(ytDlpPath)

const ffmpegExe = os.platform() === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
const ffprobeExe = os.platform() === 'win32' ? 'ffprobe.exe' : 'ffprobe'

const ffmpegSrc = getUnpackedPath(join(__dirname, '../node_modules/ffmpeg-static', ffmpegExe))
const platformFolder = os.platform() === 'win32' ? 'win32' : os.platform() === 'darwin' ? 'darwin' : 'linux'
const archFolder = os.arch()
const ffprobeSrc = getUnpackedPath(join(__dirname, '../node_modules/ffprobe-static/bin', platformFolder, archFolder, ffprobeExe))

const ffmpegDir = dirname(ffmpegSrc)
const ffprobeDir = dirname(ffprobeSrc)

// Add the original binaries' directories directly to PATH so yt-dlp finds them
process.env.PATH = `${ffmpegDir}${delimiter}${ffprobeDir}${delimiter}${process.env.PATH}`

// isDev already defined above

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
    if (match) return `projectsong-media://local?path=${encodeURIComponent(join(DOWNLOADS_DIR, match).replace(/\\/g, '/'))}`
  } catch (e) {}

  // 2. Check stream cache
  const cacheFile = join(CACHE_DIR, `${videoId}.mp3`)
  if (fs.existsSync(cacheFile)) {
    // Touch file to update mtime
    fs.utimesSync(cacheFile, new Date(), new Date())
    return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\/g, '/'))}`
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
      sandbox: false,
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
    try {
      const urlObj = new URL(request.url)
      const filePath = urlObj.searchParams.get('path')
      if (filePath) {
        return callback(decodeURIComponent(filePath))
      }
      return callback(decodeURIComponent(request.url.replace('projectsong-media://', '')))
    }
    catch (error) {
      console.error(error)
    }
  })

  cleanOldCache()
  createWindow()

  // DEBUG yt-dlp
  youtubedl('https://www.youtube.com/watch?v=r6Eei81SuqE', {
    dumpJson: true,
    format: 'bestaudio/best',
    noWarnings: true,
    quiet: true,
    noPlaylist: true,
  }).then(res => {
    fs.writeFileSync('C:\\Users\\ANIKET PANDEY\\OneDrive\\Desktop\\WD_projects\\projectsong\\frontend\\startup_success.log', String((res as any).url));
  }).catch(err => {
    fs.writeFileSync('C:\\Users\\ANIKET PANDEY\\OneDrive\\Desktop\\WD_projects\\projectsong\\frontend\\startup_error.log', String(err) + '\nSTDERR: ' + (err.stderr || ''));
  })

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
  // 1. Check if we already have the audio locally (downloads or cache)
  const localUrl = findLocalAudio(videoId)
  if (localUrl) {
    console.log(`⚡ [Cache] Found local audio for ${videoId}`)
    // Signal instant completion for cached files
    mainWindow?.webContents.send('stream-download-progress', {
      videoId, percent: 100, downloadedBytes: 0, totalBytes: 0
    })
    return localUrl
  }

  // 2. Download audio to cache first, then return local path
  //    (YouTube CDN URLs die after a few seconds when played directly)
  const url = `https://www.youtube.com/watch?v=${videoId}`
  const cacheFile = join(CACHE_DIR, `${videoId}.mp3`)
  
  console.log(`\n🎵 [Local yt-dlp] Downloading audio for ${videoId} to cache...`)
  
  try {
    // Use .exec() to get the ChildProcess and stream real progress
    const subprocess = youtubedl.exec(url, {
      format: 'bestaudio/best',
      extractAudio: true,
      audioFormat: 'mp3',
      audioQuality: 0,
      output: cacheFile,
      noWarnings: true,
      noPlaylist: true,
      newline: true,
      progressTemplate: '%(progress)j',
    })

    let lastPercent = 0

    // Parse real-time progress from yt-dlp stdout
    subprocess.stdout?.on('data', (data: Buffer) => {
      const lines = data.toString().split('\n').filter((l: string) => l.trim())
      for (const line of lines) {
        try {
          const progress = JSON.parse(line)
          // yt-dlp progress object has _percent_str, downloaded_bytes, total_bytes, etc.
          let percent = 0
          if (progress._percent_str) {
            percent = parseFloat(progress._percent_str.replace('%', '').trim())
          } else if (progress.downloaded_bytes && progress.total_bytes) {
            percent = (progress.downloaded_bytes / progress.total_bytes) * 100
          }
          // Ensure percent never goes backward
          if (percent > lastPercent) {
            lastPercent = percent
          }
          mainWindow?.webContents.send('stream-download-progress', {
            videoId,
            percent: Math.min(lastPercent, 99.9), // Cap at 99.9 until truly done
            downloadedBytes: progress.downloaded_bytes || 0,
            totalBytes: progress.total_bytes || progress.total_bytes_estimate || 0,
          })
        } catch {
          // Not a JSON line (e.g. post-processing status), skip
        }
      }
    })

    // Wait for the process to complete
    await subprocess
    
    console.log(`✅ [Local yt-dlp] Cached successfully for ${videoId}`)
    
    // Send final 100% completion
    mainWindow?.webContents.send('stream-download-progress', {
      videoId, percent: 100, downloadedBytes: 0, totalBytes: 0
    })
    
    return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\\\/g, '/'))}`
  } catch (error: any) {
    console.error(`❌ [Local yt-dlp] Download failed for ${videoId}:`, error.message || error)
    // Clean up partial file
    if (fs.existsSync(cacheFile)) fs.unlinkSync(cacheFile)
    // Notify renderer of error
    mainWindow?.webContents.send('stream-download-error', {
      videoId,
      error: error.message || 'Download failed'
    })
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
