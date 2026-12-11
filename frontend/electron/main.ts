import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeImage, protocol, screen, session } from 'electron'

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
const YT_COOKIES_PATH = join(app.getPath('userData'), 'yt-cookies.txt')

fs.ensureDirSync(DOWNLOADS_DIR)
fs.ensureDirSync(CACHE_DIR)

function getValidCookiesPath(): string | null {
  try {
    if (fs.existsSync(YT_COOKIES_PATH) && fs.statSync(YT_COOKIES_PATH).size > 32) {
      return YT_COOKIES_PATH
    }
  } catch {}
  return null
}

async function exportYoutubeCookiesToNetscape(ses: Electron.Session): Promise<boolean> {
  const allCookies = await ses.cookies.get({})
  const ytCookies = allCookies.filter((c) => {
    const d = (c.domain || '').toLowerCase()
    return d.endsWith('youtube.com') || d.endsWith('google.com') || d.endsWith('googlevideo.com')
  })

  // Require actual YouTube-domain auth cookies (not just google.com) so yt-dlp's youtube.com requests are authenticated
  const ytDomainAuthNames = new Set([
    'LOGIN_INFO',
    'SAPISID',
    '__Secure-1PSID',
    '__Secure-3PSID',
    'SID',
  ])
  const hasYoutubeDomainAuth = ytCookies.some((c) => {
    const d = (c.domain || '').toLowerCase()
    return d.endsWith('youtube.com') && ytDomainAuthNames.has(c.name) && Boolean(c.value)
  })
  if (!hasYoutubeDomainAuth) return false

  const lines = ['# Netscape HTTP Cookie File']
  for (const c of ytCookies) {
    const domain = c.domain || ''
    const includeSubdomains = domain.startsWith('.') ? 'TRUE' : 'FALSE'
    const path = c.path || '/'
    const secure = c.secure ? 'TRUE' : 'FALSE'
    const expires = c.expirationDate ? Math.floor(c.expirationDate) : Math.floor(Date.now() / 1000) + 86400 * 180
    lines.push(`${domain}\t${includeSubdomains}\t${path}\t${secure}\t${expires}\t${c.name}\t${c.value}`)
  }

  await fs.writeFile(YT_COOKIES_PATH, lines.join('\n') + '\n', 'utf8')
  return true
}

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
  const cacheCookies = getValidCookiesPath()
  youtubedl(url, {
    format: 'bestaudio[ext=webm]/bestaudio/best',
    socketTimeout: 10,
    retries: 3,
    fragmentRetries: 3,
    output: cacheFile,
    noWarnings: true,
    quiet: true,
    noPlaylist: true,
    ...(cacheCookies ? { cookies: cacheCookies } : {}),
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
let miniWidgetWindow: BrowserWindow | null = null
let lastWidgetState: any = null
let miniWidgetExpanded = false

function createMiniWidgetWindow() {
  if (miniWidgetWindow && !miniWidgetWindow.isDestroyed()) return miniWidgetWindow

  const { workArea } = screen.getPrimaryDisplay()
  const width = 232
  const height = 56
  const x = Math.round(workArea.x + (workArea.width - width) / 2)
  const y = Math.round(workArea.y + 14)

  miniWidgetWindow = new BrowserWindow({
    title: 'Audixel Mini',
    width,
    height,
    x,
    y,
    frame: false,
    transparent: false,
    backgroundColor: '#00000000',
    backgroundMaterial: 'acrylic',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: true,
    roundedCorners: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
      sandbox: false,
    },
  })

  miniWidgetWindow.setAlwaysOnTop(true, 'floating')

  if (isDev) {
    miniWidgetWindow.loadURL('http://localhost:5173/?miniWidget=1#/mini-widget')
  } else {
    miniWidgetWindow.loadFile(join(__dirname, '../dist/index.html'), {
      search: 'miniWidget=1',
      hash: '/mini-widget',
    })
  }

  miniWidgetWindow.webContents.on('did-finish-load', () => {
    if (lastWidgetState && miniWidgetWindow && !miniWidgetWindow.isDestroyed()) {
      miniWidgetWindow.webContents.send('mini-widget-state', lastWidgetState)
    }
  })

  miniWidgetWindow.on('closed', () => {
    miniWidgetWindow = null
  })

  return miniWidgetWindow
}

function destroyMiniWidgetWindow() {
  if (miniWidgetWindow && !miniWidgetWindow.isDestroyed()) {
    miniWidgetWindow.destroy()
  }
  miniWidgetWindow = null
  miniWidgetExpanded = false
}

function createWindow() {
  const { x: waX, y: waY, width: waW, height: waH } = screen.getPrimaryDisplay().workArea
  const winWidth = Math.min(1200, Math.max(640, waW - 32))
  const winHeight = Math.min(800, Math.max(480, waH - 32))
  const winX = Math.round(waX + (waW - winWidth) / 2)
  const winY = Math.round(waY + (waH - winHeight) / 2)

  mainWindow = new BrowserWindow({
    title: 'Audixel',
    x: winX,
    y: winY,
    width: winWidth,
    height: winHeight,
    minWidth: Math.min(760, waW - 32),
    minHeight: Math.min(520, waH - 32),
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

  mainWindow.on('minimize', () => {
    const widget = createMiniWidgetWindow()
    if (lastWidgetState) {
      widget.webContents.send('mini-widget-state', lastWidgetState)
    }
    widget.showInactive()
  })

  mainWindow.on('restore', () => {
    destroyMiniWidgetWindow()
  })

  mainWindow.on('show', () => {
    destroyMiniWidgetWindow()
  })

  mainWindow.on('closed', () => {
    destroyMiniWidgetWindow()
    mainWindow = null
  })
}

// Cap renderer V8 heap & Chromium disk cache to keep RAM low
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512')
app.commandLine.appendSwitch('disk-cache-size', String(50 * 1024 * 1024))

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

const inFlightStreams = new Map<string, Promise<string | null>>()

// IPC Handlers
ipcMain.handle('getStreamUrl', async (_, videoId: string) => {
  // 1. Check if we already have the audio locally (downloads or cache)
  const localUrl = findLocalAudio(videoId)
  if (localUrl) {
    console.log(`⚡ [Cache] Found local audio for ${videoId}`)
    mainWindow?.webContents.send('stream-download-progress', {
      videoId, percent: 100, downloadedBytes: 0, totalBytes: 0
    })
    return localUrl
  }

  // Deduplicate concurrent requests for the same videoId (e.g. preload + play)
  const existing = inFlightStreams.get(videoId)
  if (existing) {
    return existing
  }

  const downloadPromise = (async (): Promise<string | null> => {
    const url = `https://www.youtube.com/watch?v=${videoId}`
    const cacheFile = join(CACHE_DIR, `${videoId}.webm`)

    console.log(`\n🎵 [Local yt-dlp] Downloading audio for ${videoId} to cache...`)

    // Refresh cookies from persistent auth session in case YouTube cookies settled after login
    try {
      await exportYoutubeCookiesToNetscape(session.fromPartition('persist:yt-auth'))
    } catch {}

    const streamCookies = getValidCookiesPath()
    const maxRetries = 3
    const retryIntervalMs = 1000
    const attemptTimeoutMs = 45_000
    // Use cookie-compatible clients (web, mweb, default) when signed in; android_vr ignores cookies
    const clientFallbackArgs: Array<string | undefined> = streamCookies
      ? [
          'youtube:player_client=web,mweb',
          undefined,
          'youtube:player_client=tv,web',
        ]
      : [
          undefined,
          'youtube:player_client=tv,web',
          'youtube:player_client=android_vr',
        ]

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      let stderrLog = ''
      let subprocess: any = null
      let timeoutId: ReturnType<typeof setTimeout> | null = null
      const extractorArgs = clientFallbackArgs[attempt - 1]
      try {
        const ytdlpOpts: Record<string, any> = {
          format: attempt === 1 ? 'bestaudio[ext=webm]/bestaudio/best' : 'bestaudio/best',
          socketTimeout: 10,
          retries: 2,
          fragmentRetries: 2,
          output: cacheFile,
          noWarnings: true,
          noPlaylist: true,
          newline: true,
          progressTemplate: '%(progress)j',
        }
        if (extractorArgs) {
          ytdlpOpts.extractorArgs = extractorArgs
        }
        if (streamCookies) {
          ytdlpOpts.cookies = streamCookies
        }
        subprocess = youtubedl.exec(url, ytdlpOpts)

        let lastPercent = 0

        subprocess.stderr?.on('data', (data: Buffer) => {
          stderrLog += data.toString()
        })

        subprocess.stdout?.on('data', (data: Buffer) => {
          const lines = data.toString().split('\n').filter((l: string) => l.trim())
          for (const line of lines) {
            try {
              const progress = JSON.parse(line)
              let percent = 0
              if (progress._percent_str) {
                percent = parseFloat(progress._percent_str.replace('%', '').trim())
              } else if (progress.downloaded_bytes && progress.total_bytes) {
                percent = (progress.downloaded_bytes / progress.total_bytes) * 100
              }
              if (percent > lastPercent) {
                lastPercent = percent
              }
              mainWindow?.webContents.send('stream-download-progress', {
                videoId,
                percent: Math.min(lastPercent, 99.9),
                downloadedBytes: progress.downloaded_bytes || 0,
                totalBytes: progress.total_bytes || progress.total_bytes_estimate || 0,
              })
            } catch {
              // Not a JSON line, skip
            }
          }
        })

        await Promise.race([
          subprocess,
          new Promise((_, reject) => {
            timeoutId = setTimeout(() => {
              try {
                subprocess?.kill('SIGTERM')
              } catch {}
              reject(new Error(`yt-dlp timed out after ${attemptTimeoutMs / 1000}s`))
            }, attemptTimeoutMs)
          }),
        ])
        if (timeoutId) clearTimeout(timeoutId)

        console.log(`✅ [Local yt-dlp] Cached successfully for ${videoId}`)

        mainWindow?.webContents.send('stream-download-progress', {
          videoId, percent: 100, downloadedBytes: 0, totalBytes: 0
        })

        return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\/g, '/'))}`
      } catch (error: any) {
        if (timeoutId) clearTimeout(timeoutId)
        try { subprocess?.kill('SIGTERM') } catch {}

        console.error(`❌ [Local yt-dlp] Download failed for ${videoId} (Attempt ${attempt}/${maxRetries})`)
        console.error(`[yt-dlp Exit Code]: ${error.exitCode ?? error.code ?? 'unknown'}`)

        const actualStderr = stderrLog || error.stderr || ''
        if (actualStderr) {
          console.error(`[yt-dlp STDERR]:\n${actualStderr.trim()}`)
        }
        if (error.message && !actualStderr.includes(error.message)) {
          console.error(`[execa MESSAGE]:\n${error.message}`)
        }

        let userFriendlyError = "Song didn't load. Please try again."
        if (actualStderr.includes('Video unavailable') || actualStderr.includes('Private video')) {
          userFriendlyError = 'This video is unavailable (it might be private or deleted).'
        } else if (actualStderr.includes('HTTP Error 403')) {
          userFriendlyError = 'YouTube blocked the request (HTTP 403).'
        } else if (actualStderr.includes('Sign in to confirm your age')) {
          userFriendlyError = 'This video is age-restricted and requires authentication.'
        } else if (error.message?.includes('timed out')) {
          userFriendlyError = 'Stream timed out while loading.'
        }

        for (const p of [cacheFile, `${cacheFile}.part`, `${cacheFile}.ytdl`]) {
          try {
            if (fs.existsSync(p)) fs.unlinkSync(p)
          } catch {}
        }

        if (attempt === maxRetries) {
          mainWindow?.webContents.send('stream-download-error', {
            videoId,
            error: userFriendlyError
          })
          return null
        }

        console.log(`⏳ Waiting ${retryIntervalMs}ms before retrying...`)
        await new Promise(resolve => setTimeout(resolve, retryIntervalMs))
      }
    }
    return null
  })().finally(() => {
    inFlightStreams.delete(videoId)
  })

  inFlightStreams.set(videoId, downloadPromise)
  return downloadPromise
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

    const dlCookies = getValidCookiesPath()
    await youtubedl(url, {
      format: 'bestaudio/best',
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
      ...(dlCookies ? { cookies: dlCookies } : {}),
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

ipcMain.handle('saveImageFile', async (_, { dataUrl, defaultName }: { dataUrl: string; defaultName: string }) => {
  try {
    const win = mainWindow ?? BrowserWindow.getFocusedWindow() ?? undefined
    const defaultDir = app.getPath('pictures') || app.getPath('downloads')
    const result = await dialog.showSaveDialog(win as BrowserWindow, {
      title: 'Save Profile Card',
      defaultPath: join(defaultDir, defaultName || 'audixel-profile.png'),
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    })
    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true }
    }
    const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, '')
    await fs.writeFile(result.filePath, Buffer.from(base64Data, 'base64'))
    return { success: true, filePath: result.filePath }
  } catch (err: any) {
    console.error('Failed to save image file:', err)
    return { success: false, error: err?.message || 'Failed to save file' }
  }
})

ipcMain.handle('copyImageToClipboard', async (_, { dataUrl }: { dataUrl: string }) => {
  try {
    const image = nativeImage.createFromDataURL(dataUrl)
    if (image.isEmpty()) {
      return { success: false, error: 'Empty image' }
    }
    clipboard.writeImage(image)
    return { success: true }
  } catch (err: any) {
    console.error('Failed to copy image to clipboard:', err)
    return { success: false, error: err?.message || 'Failed to copy image' }
  }
})

// ── Floating Mini Widget IPC ───────────────────────────────────────────────
ipcMain.on('mini-widget-state', (_event, state) => {
  lastWidgetState = state
  if (miniWidgetWindow && !miniWidgetWindow.isDestroyed()) {
    miniWidgetWindow.webContents.send('mini-widget-state', state)
  }
})

ipcMain.on('mini-widget-command', (_event, cmd) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('mini-widget-command', cmd)
  }
})

ipcMain.on('mini-widget-move', (_event, { dx, dy }: { dx: number; dy: number }) => {
  if (!miniWidgetWindow || miniWidgetWindow.isDestroyed()) return
  const bounds = miniWidgetWindow.getBounds()
  const lockedW = miniWidgetExpanded ? 360 : 232
  const lockedH = miniWidgetExpanded ? 184 : 56
  miniWidgetWindow.setBounds({
    x: Math.round(bounds.x + dx),
    y: Math.round(bounds.y + dy),
    width: lockedW,
    height: lockedH,
  })
})

ipcMain.on('mini-widget-resize', (_event, { expanded }: { expanded: boolean }) => {
  miniWidgetExpanded = expanded
  if (!miniWidgetWindow || miniWidgetWindow.isDestroyed()) return
  const bounds = miniWidgetWindow.getBounds()
  const { workArea } = screen.getDisplayMatching(bounds)
  const newW = expanded ? 360 : 232
  const newH = expanded ? 184 : 56
  // Keep centered horizontally and anchored to top edge, clamped inside workArea
  const centerX = bounds.x + bounds.width / 2
  const nextX = Math.max(workArea.x + 8, Math.min(Math.round(centerX - newW / 2), workArea.x + workArea.width - newW - 8))
  const nextY = Math.max(workArea.y + 8, Math.min(bounds.y, workArea.y + workArea.height - newH - 8))
  miniWidgetWindow.setBounds({ x: nextX, y: nextY, width: newW, height: newH })
})

ipcMain.on('mini-widget-restore', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
  destroyMiniWidgetWindow()
})

// ── YouTube Account Cookie Auth (for age-restricted tracks) ─────────────
ipcMain.handle('getYoutubeAuthStatus', async () => {
  return { connected: Boolean(getValidCookiesPath()) }
})

ipcMain.handle('disconnectYoutubeAccount', async () => {
  try {
    if (fs.existsSync(YT_COOKIES_PATH)) {
      await fs.unlink(YT_COOKIES_PATH)
    }
    const authSes = session.fromPartition('persist:yt-auth')
    await authSes.clearStorageData()
  } catch (err) {
    console.error('Failed to disconnect YouTube cookies:', err)
  }
  return { connected: false }
})

ipcMain.handle('connectYoutubeAccount', async () => {
  return await new Promise<{ connected: boolean; canceled?: boolean }>((resolve) => {
    const authWin = new BrowserWindow({
      title: 'Sign in to YouTube',
      width: 520,
      height: 680,
      parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined,
      modal: Boolean(mainWindow && !mainWindow.isDestroyed()),
      autoHideMenuBar: true,
      backgroundColor: '#0f0f12',
      webPreferences: {
        partition: 'persist:yt-auth',
        nodeIntegration: false,
        contextIsolation: true,
      },
    })

    let settled = false
    let exportTimer: ReturnType<typeof setTimeout> | null = null
    const finish = (result: { connected: boolean; canceled?: boolean }) => {
      if (settled) return
      settled = true
      if (exportTimer) clearTimeout(exportTimer)
      if (!authWin.isDestroyed()) authWin.close()
      resolve(result)
    }

    const tryExport = (urlStr: string) => {
      if (settled) return
      if (!urlStr.includes('youtube.com')) return
      if (exportTimer) clearTimeout(exportTimer)
      // Wait briefly after YouTube loads so Set-Cookie headers finish writing
      exportTimer = setTimeout(async () => {
        if (settled) return
        try {
          const ok = await exportYoutubeCookiesToNetscape(authWin.webContents.session)
          if (ok) {
            finish({ connected: true })
          }
        } catch (err) {
          console.error('Cookie export failed:', err)
        }
      }, 900)
    }

    authWin.webContents.on('did-finish-load', () => {
      tryExport(authWin.webContents.getURL())
    })
    authWin.on('closed', () => {
      if (exportTimer) clearTimeout(exportTimer)
      if (!settled) {
        settled = true
        resolve({ connected: Boolean(getValidCookiesPath()), canceled: true })
      }
    })

    authWin.loadURL('https://accounts.google.com/ServiceLogin?service=youtube&continue=https://www.youtube.com/')
  })
})
