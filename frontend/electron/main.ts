import { app, BrowserWindow, ipcMain } from 'electron'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import os from 'os'
import { create } from 'youtube-dl-exec'

// Explicitly provide binary path to avoid bundler path resolution issues
const ytDlpPath = join(__dirname, '../node_modules/youtube-dl-exec/bin/yt-dlp.exe')
const youtubedl = create(ytDlpPath)

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false, // Easier for streaming from external sources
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
    return output.url || null;
  } catch (error) {
    console.error('Error extracting stream:', error)
    return null;
  }
})

ipcMain.handle('downloadAudio', async (_, { videoId, title }: { videoId: string, title: string }) => {
  const url = `https://www.youtube.com/watch?v=${videoId}`
  const downloadsPath = join(os.homedir(), 'Downloads')
  
  // Basic sanitization
  const safeTitle = title.replace(/[<>:"\/\\|?*]+/g, '_')
  const outputPath = join(downloadsPath, `${safeTitle}.%(ext)s`)

  console.log(`\n⬇️ [Local yt-dlp] Downloading ${title} to ${downloadsPath}...`)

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
