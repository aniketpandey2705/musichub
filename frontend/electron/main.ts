import { app, BrowserWindow, ipcMain, protocol } from 'electron'

protocol.registerSchemesAsPrivileged([
  { scheme: 'projectsong-media', privileges: { bypassCSP: true, stream: true, supportFetchAPI: true, corsEnabled: true } }
])
import { join, dirname, delimiter } from 'path'
import { fileURLToPath } from 'url'
import os from 'os'
import fs from 'fs-extra'
import { create } from 'youtube-dl-exec'
import https from 'https'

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

  // 2. Check stream cache (webm first, then m4a, then mp3 fallback)
  const cacheFileWebm = join(CACHE_DIR, `${videoId}.webm`)
  if (fs.existsSync(cacheFileWebm)) {
    fs.utimesSync(cacheFileWebm, new Date(), new Date())
    return `projectsong-media://local?path=${encodeURIComponent(cacheFileWebm.replace(/\\/g, '/'))}`
  }

  const cacheFileM4a = join(CACHE_DIR, `${videoId}.m4a`)
  if (fs.existsSync(cacheFileM4a)) {
    // Touch file to update mtime
    fs.utimesSync(cacheFileM4a, new Date(), new Date())
    return `projectsong-media://local?path=${encodeURIComponent(cacheFileM4a.replace(/\\/g, '/'))}`
  }
  
  const cacheFileMp3 = join(CACHE_DIR, `${videoId}.mp3`)
  if (fs.existsSync(cacheFileMp3)) {
    // Touch file to update mtime
    fs.utimesSync(cacheFileMp3, new Date(), new Date())
    return `projectsong-media://local?path=${encodeURIComponent(cacheFileMp3.replace(/\\/g, '/'))}`
  }
  
  return null
}

function cacheStreamInBackground(videoId: string) {
  const url = `https://www.youtube.com/watch?v=${videoId}`
  const cacheFile = join(CACHE_DIR, `${videoId}.webm`)
  
  if (fs.existsSync(cacheFile) || fs.existsSync(join(CACHE_DIR, `${videoId}.m4a`)) || fs.existsSync(join(CACHE_DIR, `${videoId}.mp3`))) return;

  console.log(`\n⬇️ [Cache] Background caching stream for ${videoId}...`)
  youtubedl(url, {
    format: 'bestaudio/best',
    extractorArgs: 'youtube:player_client=android',
    socketTimeout: 10,
    retries: 3,
    fragmentRetries: 3,
    output: cacheFile,
    noWarnings: true,
    quiet: true,
    noPlaylist: true,
  } as any).then(() => {
    console.log(`✅ [Cache] Background cache finished for ${videoId}`)
  }).catch((err: any) => {
    console.error(`❌ [Cache] Background cache failed for ${videoId}`);
    console.error(`[yt-dlp Exit Code]: ${err.exitCode ?? err.code ?? 'unknown'}`);
    if (err.stderr) console.error(`[yt-dlp STDERR]:\n${err.stderr}`);
    if (err.stdout) console.error(`[yt-dlp STDOUT]:\n${err.stdout}`);
    if (err.message) console.error(`[MESSAGE]:\n${err.message}`);
    
    if (fs.existsSync(cacheFile)) fs.unlinkSync(cacheFile)
  })
}

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    title: 'Audixel',
    width: 1200,
    height: 800,
    icon: join(__dirname, '../dist/images/audixel-geometric-logo.svg'),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#00000000',
      symbolColor: '#ffffff',
      height: 32,
    },
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
      sandbox: false,
    },
  })

  // In production, handle root-relative public asset requests (e.g. /images/*)
  // so that even if a component references an asset via /images/... or public path,
  // Electron resolves it directly from the dist folder instead of failing at file:///C:/...
  if (!isDev) {
    const distDir = join(__dirname, '../dist')
    mainWindow.webContents.session.webRequest.onBeforeRequest(
      { urls: ['file:///*'] },
      (details, callback) => {
        try {
          const urlStr = details.url
          // If the request is already properly resolved inside dist, allow it
          if (urlStr.includes('/dist/')) {
            return callback({})
          }

          let pathname = ''
          try {
            const parsed = new URL(urlStr)
            pathname = decodeURIComponent(parsed.pathname)
          } catch {
            return callback({})
          }

          // Strip Windows drive letter (e.g. /C:/images/... -> images/...) and leading slashes
          const cleanPath = pathname.replace(/^\/?[a-zA-Z]:\//, '').replace(/^\/+/, '')
          if (cleanPath && !cleanPath.endsWith('.html')) {
            const candidate = join(distDir, cleanPath)
            if (fs.existsSync(candidate)) {
              return callback({ redirectURL: `file:///${candidate.replace(/\\/g, '/')}` })
            }
          }
        } catch (err) {
          console.error('Error redirecting public asset:', err)
        }
        callback({})
      }
    )
  }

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
  // Automatically clean cache older than 24 hours every hour
  setInterval(cleanOldCache, 60 * 60 * 1000)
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
  const cacheFile = join(CACHE_DIR, `${videoId}.webm`)
  
  console.log(`\n🎵 [Local yt-dlp] Downloading audio for ${videoId} to cache...`)
  
  const maxRetries = 3;
  const retryIntervalMs = 2000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    let stderrLog = ''
    try {
      // Use .exec() to get the ChildProcess and stream real progress
      const subprocess = youtubedl.exec(url, {
        format: 'bestaudio/best',
        extractorArgs: 'youtube:player_client=android',
        socketTimeout: 10,
        retries: 3,
        fragmentRetries: 3,
        output: cacheFile,
        noWarnings: true,
        noPlaylist: true,
        newline: true,
        progressTemplate: '%(progress)j',
      } as any)

      let lastPercent = 0

      subprocess.stderr?.on('data', (data: Buffer) => {
        stderrLog += data.toString()
      })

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

      // Wait for the entire process to complete so the browser gets the full Content-Length
      await subprocess
      
      console.log(`✅ [Local yt-dlp] Cached successfully for ${videoId}`)
      
      // Send final 100% completion
      mainWindow?.webContents.send('stream-download-progress', {
        videoId, percent: 100, downloadedBytes: 0, totalBytes: 0
      })
      
      return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\\\/g, '/'))}`
    } catch (error: any) {
      console.error(`❌ [Local yt-dlp] Download failed for ${videoId} (Attempt ${attempt}/${maxRetries})`);
      console.error(`[yt-dlp Exit Code]: ${error.exitCode ?? error.code ?? 'unknown'}`);
      
      const actualStderr = stderrLog || error.stderr || '';
      if (actualStderr) {
        console.error(`[yt-dlp STDERR]:\n${actualStderr.trim()}`);
      }
      if (error.stdout) {
        console.error(`[yt-dlp STDOUT]:\n${error.stdout.trim()}`);
      }
      if (error.message && !actualStderr.includes(error.message)) {
        console.error(`[execa MESSAGE]:\n${error.message}`);
      }

      // Identify common youtube-dl/yt-dlp errors for the frontend
      let userFriendlyError = "Song didn't load after 3 attempts. Please try again.";
      if (actualStderr.includes('Video unavailable') || actualStderr.includes('Private video')) {
         userFriendlyError = "This video is unavailable (it might be private or deleted).";
      } else if (actualStderr.includes('HTTP Error 403')) {
         userFriendlyError = "YouTube blocked the request (HTTP 403). A PO Token or authentication might be required.";
      } else if (actualStderr.includes('Sign in to confirm your age')) {
         userFriendlyError = "This video is age-restricted and requires authentication.";
      }

      // Clean up partial file (yt-dlp creates .part or .ytdl files too)
      if (fs.existsSync(cacheFile)) fs.unlinkSync(cacheFile);
      if (fs.existsSync(`${cacheFile}.part`)) fs.unlinkSync(`${cacheFile}.part`);
      if (fs.existsSync(`${cacheFile}.ytdl`)) fs.unlinkSync(`${cacheFile}.ytdl`);
      
      if (attempt === maxRetries) {
        // Notify renderer of error on final attempt
        mainWindow?.webContents.send('stream-download-error', {
          videoId,
          error: userFriendlyError
        })
        return null;
      }
      
      console.log(`⏳ Waiting ${retryIntervalMs}ms before retrying...`);
      await new Promise(resolve => setTimeout(resolve, retryIntervalMs));
    }
  }
})

ipcMain.handle('downloadAudio', async (_, { videoId, title }: { videoId: string, title: string }) => {
  const url = `https://www.youtube.com/watch?v=${videoId}`
  const safeTitle = title.replace(/[<>:"\/\\|?*]+/g, '_')
  const baseOutputPath = join(DOWNLOADS_DIR, `${safeTitle} [${videoId}]`);
  const outputPath = `${baseOutputPath}.mp3`;
  const imagePath = `${baseOutputPath}.jpg`;
  const lyricsPath = `${baseOutputPath}.txt`;

  if (fs.existsSync(outputPath)) {
    return { success: true, message: 'Already downloaded' }
  }

  console.log(`\n⬇️ [Local yt-dlp] Downloading ${title} to ${DOWNLOADS_DIR}...`)

  try {
    // 1. Attempt to download Lyrics
    try {
      const lrcUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}`;
      const lrcRes = await fetch(lrcUrl);
      if (lrcRes.ok) {
        const data = await lrcRes.json();
        if (data && (data.syncedLyrics || data.plainLyrics)) {
          fs.writeFileSync(lyricsPath, data.syncedLyrics || data.plainLyrics);
        }
      }
    } catch (err) {
      console.log('Could not download lyrics', err);
    }
    
    // 2. Attempt to download Thumbnail
    try {
      const imgUrl = `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
      const imgRes = await fetch(imgUrl);
      if (imgRes.ok) {
        const buffer = await imgRes.arrayBuffer();
        fs.writeFileSync(imagePath, Buffer.from(buffer));
      } else {
         const mqRes = await fetch(`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`);
         if (mqRes.ok) {
           const mqBuffer = await mqRes.arrayBuffer();
           fs.writeFileSync(imagePath, Buffer.from(mqBuffer));
         }
      }
    } catch (err) {
      console.log('Could not download thumbnail', err);
    }

    await youtubedl(url, {
      format: 'bestaudio/best',
      extractorArgs: 'youtube:player_client=android',
      extractAudio: true,
      audioFormat: 'mp3',
      audioQuality: 0,
      socketTimeout: 10,
      retries: 3,
      fragmentRetries: 3,
      output: outputPath,
      noWarnings: true,
      quiet: true,
      noPlaylist: true,
    } as any)
    
    console.log(`✅ [Local yt-dlp] Download finished successfully!`)
    return { success: true }
  } catch (error: any) {
    console.error(`❌ [Local yt-dlp] Error downloading audio:`);
    console.error(`[yt-dlp Exit Code]: ${error.exitCode ?? error.code ?? 'unknown'}`);
    if (error.stderr) console.error(`[yt-dlp STDERR]:\n${error.stderr}`);
    if (error.message) console.error(`[MESSAGE]:\n${error.message}`);

    // Clean up partial files
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    if (fs.existsSync(`${outputPath}.part`)) fs.unlinkSync(`${outputPath}.part`);

    let errorMsg = error.message;
    if (error.stderr) {
      if (error.stderr.includes('Video unavailable')) errorMsg = "Video is unavailable (private/deleted).";
      else if (error.stderr.includes('HTTP Error 403')) errorMsg = "YouTube blocked the download (HTTP 403).";
    }

    return { success: false, error: errorMsg }
  }
})

ipcMain.handle('cacheImage', async (_, { videoId, url }: { videoId: string, url: string }) => {
  const cacheFile = join(CACHE_DIR, `${videoId}.jpg`);
  if (fs.existsSync(cacheFile)) return;
  
  try {
    const file = fs.createWriteStream(cacheFile);
    https.get(url, (response) => {
      response.pipe(file);
      file.on('finish', () => {
        file.close();
      });
    }).on('error', (err) => {
      fs.unlink(cacheFile, () => {});
    });
  } catch (err) {
    console.error('Failed to cache image', err);
  }
});

ipcMain.handle('getCachedImage', async (_, videoId: string) => {
  const cacheFile = join(CACHE_DIR, `${videoId}.jpg`);
  if (fs.existsSync(cacheFile)) {
    fs.utimesSync(cacheFile, new Date(), new Date());
    return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\/g, '/'))}`;
  }
  return null;
});

ipcMain.handle('getStreamCacheStats', async () => {
  try {
    cleanOldCache();
    const files = fs.readdirSync(CACHE_DIR);
    let totalBytes = 0;
    let audioCount = 0;
    let imageCount = 0;
    for (const file of files) {
      try {
        const stats = fs.statSync(join(CACHE_DIR, file));
        totalBytes += stats.size;
        if (file.endsWith('.webm') || file.endsWith('.m4a') || file.endsWith('.mp3')) {
          audioCount++;
        } else if (file.endsWith('.jpg') || file.endsWith('.png') || file.endsWith('.webp')) {
          imageCount++;
        }
      } catch (e) {}
    }
    return {
      count: files.length,
      audioCount,
      imageCount,
      sizeBytes: totalBytes,
    };
  } catch (err: any) {
    return { count: 0, audioCount: 0, imageCount: 0, sizeBytes: 0 };
  }
});

ipcMain.handle('clearStreamCache', async () => {
  try {
    const files = fs.readdirSync(CACHE_DIR);
    let deletedCount = 0;
    for (const file of files) {
      const filePath = join(CACHE_DIR, file);
      try {
        fs.unlinkSync(filePath);
        deletedCount++;
      } catch (e) {}
    }
    console.log(`🗑️ [Cache] Cleared all stream cache (${deletedCount} files deleted, permanent downloads kept safe)`);
    return { success: true, count: deletedCount };
  } catch (err: any) {
    console.error('Failed to clear stream cache:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('clearAllLocalData', async () => {
  try {
    fs.emptyDirSync(CACHE_DIR);
    fs.emptyDirSync(DOWNLOADS_DIR);
    return { success: true };
  } catch (err: any) {
    console.error('Failed to clear local data:', err);
    return { success: false, error: err.message };
  }
});
