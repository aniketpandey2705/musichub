/**
 * YouTube IFrame API Player Wrapper
 * 
 * Embeds the official YouTube IFrame Player in a 1px hidden container (opacity: 0)
 * to provide client-side audio playback directly from Google/YouTube edge CDNs.
 */

declare global {
  interface Window {
    YT?: any
    onYouTubeIframeAPIReady?: () => void
  }
}

export type PlayerStateString =
  | 'unstarted'
  | 'ended'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'cued'
  | 'unknown'

export interface YouTubePlayerEvents {
  onReady?: () => void
  onTitle?: (title: string) => void
  onTime?: (current: number, duration: number) => void
  onStateChange?: (state: PlayerStateString) => void
  onError?: (errorCode: number, message: string) => void
}

let iframeApiPromise: Promise<void> | null = null

/**
 * Dynamically loads https://www.youtube.com/iframe_api once.
 */
export function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT && window.YT.Player) {
    return Promise.resolve()
  }
  if (iframeApiPromise) {
    return iframeApiPromise
  }

  iframeApiPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src*="youtube.com/iframe_api"]')
    const prevReady = window.onYouTubeIframeAPIReady

    window.onYouTubeIframeAPIReady = () => {
      if (prevReady) {
        try {
          prevReady()
        } catch {}
      }
      resolve()
    }

    if (!existing) {
      const tag = document.createElement('script')
      tag.src = 'https://www.youtube.com/iframe_api'
      tag.async = true
      document.head.appendChild(tag)
    }
  })

  return iframeApiPromise
}

/**
 * Extracts 11-character video ID from watch?v=, youtu.be/, shorts/, embed/, live/, or bare IDs.
 */
export function parseYouTubeVideoId(input: string): { videoId: string | null; error?: string } {
  const trimmed = (input || '').trim()
  if (!trimmed) {
    return { videoId: null, error: 'Please enter a YouTube video URL or ID.' }
  }

  // Bare 11-character video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return { videoId: trimmed }
  }

  try {
    const urlStr = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`
    const url = new URL(urlStr)
    const host = url.hostname.toLowerCase()

    if (host.includes('youtu.be')) {
      // e.g. https://youtu.be/dQw4w9WgXcQ
      const id = url.pathname.slice(1).split(/[?#&/]/)[0]
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
        return { videoId: id }
      }
    } else if (host.includes('youtube.com')) {
      // e.g. https://www.youtube.com/watch?v=dQw4w9WgXcQ
      const v = url.searchParams.get('v')
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) {
        return { videoId: v }
      }

      // /shorts/<id>, /embed/<id>, /live/<id>
      const match = url.pathname.match(/\/(shorts|embed|live|v)\/([a-zA-Z0-9_-]{11})/i)
      if (match && match[2]) {
        return { videoId: match[2] }
      }
    }
  } catch {}

  return {
    videoId: null,
    error: 'Invalid YouTube link or ID. Format must be watch?v=, youtu.be/, shorts/, embed/, live/, or an 11-character ID.',
  }
}

/**
 * Maps YouTube IFrame error codes to clear, human-readable messages.
 */
export function getErrorMessage(code: number): string {
  switch (code) {
    case 2:
      return 'Invalid parameter value or video ID syntax.'
    case 5:
      return 'HTML5 player playback error occurred.'
    case 100:
      return 'Video not found, removed, or marked as private.'
    case 101:
      return 'Embedding disabled by the uploader (cannot be played in embedded players).'
    case 150:
      return 'Embedding disabled by the copyright owner (cannot be played in embedded players).'
    case 153:
      return 'Playback restricted or bot verification required by YouTube.'
    default:
      return `YouTube player encountered error code ${code}.`
  }
}

function mapPlayerState(stateCode: number): PlayerStateString {
  switch (stateCode) {
    case -1:
      return 'unstarted'
    case 0:
      return 'ended'
    case 1:
      return 'playing'
    case 2:
      return 'paused'
    case 3:
      return 'buffering'
    case 5:
      return 'cued'
    default:
      return 'unknown'
  }
}

export class YouTubeIframePlayer {
  private player: any = null
  private containerElement: HTMLElement | null = null
  private playerDivId: string
  private events: YouTubePlayerEvents
  private timePollInterval: number | null = null
  private isReady: boolean = false
  private currentVideoId: string | null = null
  private currentTitle: string = ''
  private currentDuration: number = 0

  constructor(events: YouTubePlayerEvents = {}, containerId?: string) {
    this.events = events
    this.playerDivId = containerId || `yt-iframe-${Math.random().toString(36).substring(2, 9)}`
    this.ensureHiddenContainer()
    this.setupMediaSession()
  }

  /**
   * Creates a 1px hidden container with opacity: 0 (not display: none).
   */
  private ensureHiddenContainer(): void {
    let container = document.getElementById('yt-player-hidden-wrapper')
    if (!container) {
      container = document.createElement('div')
      container.id = 'yt-player-hidden-wrapper'
      container.style.position = 'fixed'
      container.style.bottom = '0px'
      container.style.right = '0px'
      container.style.width = '1px'
      container.style.height = '1px'
      container.style.opacity = '0'
      container.style.pointerEvents = 'none'
      container.style.overflow = 'hidden'
      container.style.zIndex = '-9999'
      document.body.appendChild(container)
    }

    let playerEl = document.getElementById(this.playerDivId)
    if (!playerEl) {
      playerEl = document.createElement('div')
      playerEl.id = this.playerDivId
      container.appendChild(playerEl)
    }
    this.containerElement = container
  }

  /**
   * Initializes or loads a video by ID or URL.
   */
  public async load(idOrUrl: string, autoPlay: boolean = true): Promise<{ success: boolean; error?: string }> {
    const { videoId, error } = parseYouTubeVideoId(idOrUrl)
    if (!videoId) {
      if (this.events.onError) {
        this.events.onError(2, error || 'Invalid YouTube ID')
      }
      return { success: false, error }
    }

    this.currentVideoId = videoId
    await loadYouTubeIframeApi()

    return new Promise((resolve) => {
      if (!this.player) {
        this.player = new window.YT.Player(this.playerDivId, {
          height: '1',
          width: '1',
          videoId: videoId,
          playerVars: {
            autoplay: autoPlay ? 1 : 0,
            controls: 0,
            disablekb: 1,
            enablejsapi: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            origin: window.location.origin,
            widget_referrer: window.location.href,
            playsinline: 1,
            rel: 0,
          },
          events: {
            onReady: () => {
              this.isReady = true
              this.startTimePolling()
              if (this.events.onReady) this.events.onReady()
              this.syncMetadata()
              if (autoPlay) {
                this.play()
              }
              resolve({ success: true })
            },
            onStateChange: (event: any) => {
              const state = mapPlayerState(event.data)
              if (this.events.onStateChange) {
                this.events.onStateChange(state)
              }
              this.syncMetadata()
              this.updateMediaSessionState(state)
            },
            onError: (event: any) => {
              const code = event.data
              const message = getErrorMessage(code)
              if (this.events.onError) {
                this.events.onError(code, message)
              }
              resolve({ success: false, error: message })
            },
          },
        })
      } else {
        if (autoPlay) {
          this.player.loadVideoById(videoId)
        } else {
          this.player.cueVideoById(videoId)
        }
        resolve({ success: true })
      }
    })
  }

  public play(): void {
    if (this.player && typeof this.player.playVideo === 'function') {
      try {
        this.player.playVideo()
      } catch (err) {
        console.error('YouTube play error:', err)
      }
    }
  }

  public pause(): void {
    if (this.player && typeof this.player.pauseVideo === 'function') {
      try {
        this.player.pauseVideo()
      } catch (err) {
        console.error('YouTube pause error:', err)
      }
    }
  }

  public seek(seconds: number): void {
    if (this.player && typeof this.player.seekTo === 'function') {
      try {
        this.player.seekTo(Math.max(0, seconds), true)
      } catch (err) {
        console.error('YouTube seek error:', err)
      }
    }
  }

  public skip(deltaSeconds: number): void {
    const current = this.getCurrentTime()
    this.seek(current + deltaSeconds)
  }

  public setSpeed(rate: number): void {
    if (this.player && typeof this.player.setPlaybackRate === 'function') {
      try {
        this.player.setPlaybackRate(rate)
      } catch (err) {
        console.error('YouTube setPlaybackRate error:', err)
      }
    }
  }

  public getSpeed(): number {
    if (this.player && typeof this.player.getPlaybackRate === 'function') {
      try {
        return this.player.getPlaybackRate() || 1
      } catch {}
    }
    return 1
  }

  public getAvailableSpeeds(): number[] {
    if (this.player && typeof this.player.getAvailablePlaybackRates === 'function') {
      try {
        const rates = this.player.getAvailablePlaybackRates()
        if (Array.isArray(rates) && rates.length > 0) return rates
      } catch {}
    }
    return [0.5, 0.75, 1, 1.25, 1.5, 2]
  }

  public getState(): PlayerStateString {
    if (this.player && typeof this.player.getPlayerState === 'function') {
      try {
        return mapPlayerState(this.player.getPlayerState())
      } catch {}
    }
    return 'unknown'
  }

  public getCurrentTime(): number {
    if (this.player && typeof this.player.getCurrentTime === 'function') {
      try {
        return this.player.getCurrentTime() || 0
      } catch {}
    }
    return 0
  }

  public getDuration(): number {
    if (this.player && typeof this.player.getDuration === 'function') {
      try {
        return this.player.getDuration() || this.currentDuration
      } catch {}
    }
    return this.currentDuration
  }

  public setVolume(volume: number): void {
    // volume: 0 to 100
    if (this.player && typeof this.player.setVolume === 'function') {
      try {
        const clamped = Math.max(0, Math.min(100, Math.round(volume)))
        this.player.setVolume(clamped)
        if (clamped > 0 && typeof this.player.unMute === 'function') {
          this.player.unMute()
        }
      } catch (err) {
        console.error('YouTube setVolume error:', err)
      }
    }
  }

  public mute(): void {
    if (this.player && typeof this.player.mute === 'function') {
      try {
        this.player.mute()
      } catch {}
    }
  }

  public unMute(): void {
    if (this.player && typeof this.player.unMute === 'function') {
      try {
        this.player.unMute()
      } catch {}
    }
  }

  public updateMetadata(title: string, artist?: string, artworkUrl?: string): void {
    this.currentTitle = title
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title || 'YouTube Track',
        artist: artist || 'MusicHub',
        album: 'YouTube Music',
        artwork: artworkUrl
          ? [{ src: artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      })
    }
  }

  private syncMetadata(): void {
    if (!this.player) return
    try {
      const data = this.player.getVideoData ? this.player.getVideoData() : null
      if (data && data.title && data.title !== this.currentTitle) {
        this.currentTitle = data.title
        if (this.events.onTitle) {
          this.events.onTitle(data.title)
        }
        this.updateMetadata(data.title, data.author)
      }

      const dur = this.getDuration()
      if (dur > 0 && dur !== this.currentDuration) {
        this.currentDuration = dur
      }
    } catch {}
  }

  private startTimePolling(): void {
    if (this.timePollInterval !== null) {
      window.clearInterval(this.timePollInterval)
    }

    this.timePollInterval = window.setInterval(() => {
      if (!this.player) return
      const current = this.getCurrentTime()
      const duration = this.getDuration()
      if (this.events.onTime) {
        this.events.onTime(current, duration)
      }
    }, 250)
  }

  private setupMediaSession(): void {
    if (!('mediaSession' in navigator)) return

    try {
      navigator.mediaSession.setActionHandler('play', () => this.play())
      navigator.mediaSession.setActionHandler('pause', () => this.pause())
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime !== undefined) {
          this.seek(details.seekTime)
        }
      })
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        this.skip(details.seekOffset || 10)
      })
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        this.skip(-(details.seekOffset || 10))
      })
    } catch (e) {
      console.warn('Failed to register mediaSession handlers:', e)
    }
  }

  private updateMediaSessionState(state: PlayerStateString): void {
    if (!('mediaSession' in navigator)) return
    try {
      if (state === 'playing') {
        navigator.mediaSession.playbackState = 'playing'
      } else if (state === 'paused') {
        navigator.mediaSession.playbackState = 'paused'
      } else {
        navigator.mediaSession.playbackState = 'none'
      }
    } catch {}
  }

  public destroy(): void {
    if (this.timePollInterval !== null) {
      window.clearInterval(this.timePollInterval)
      this.timePollInterval = null
    }

    if (this.player && typeof this.player.destroy === 'function') {
      try {
        this.player.destroy()
      } catch {}
    }
    this.player = null
    this.isReady = false

    const el = document.getElementById(this.playerDivId)
    if (el) {
      el.remove()
    }
  }
}
