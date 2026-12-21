import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getProxyStreamUrl, startPlay, updatePlayProgress, getHighlights, addHighlight, deleteHighlight } from '@/api/player'
import { searchJioSaavnCandidates, type JioSaavnCandidate } from '@/api/jiosaavn'
import { getRecommendations } from '@/api/search'
import type { PlayRequest, HighlightResponse } from '@/api/player'
import { cacheAudio, getCachedAudio } from '@/utils/audioCache'
import type { TrackPalette } from '@/types'
import { useToastStore } from '@/stores/toastStore'
import { resumeAudioAnalyser } from '@/utils/audioAnalyser'

export type StreamStatus = 'idle' | 'downloading' | 'playing' | 'error'

// Real listening-time tracker for accurate Monthly Recap & Wrapped stats
let activePlayEventId: number | null = null
let activeListenedSeconds = 0
let lastFlushedSeconds = 0
let listeningTicker: ReturnType<typeof setInterval> | null = null

function flushListeningProgress(opts?: { completed?: boolean; skipped?: boolean; reset?: boolean }) {
  const eventId = activePlayEventId
  const seconds = Math.floor(activeListenedSeconds)
  const completed = Boolean(opts?.completed)
  const skipped = Boolean(opts?.skipped)

  if (eventId && (seconds > lastFlushedSeconds || completed || skipped)) {
    lastFlushedSeconds = seconds
    updatePlayProgress(eventId, {
      listened_seconds: seconds,
      completed,
      skipped,
    }).catch(() => {})
  }

  if (opts?.reset) {
    activePlayEventId = null
    activeListenedSeconds = 0
    lastFlushedSeconds = 0
  }
}

function ensureListeningTicker() {
  if (listeningTicker) return
  listeningTicker = setInterval(() => {
    if (audio && !audio.paused && !audio.ended) {
      activeListenedSeconds += 1
      if (activeListenedSeconds - lastFlushedSeconds >= 30) {
        flushListeningProgress()
      }
    }
  }, 1000)
}

let skipTimerInterval: ReturnType<typeof setInterval> | null = null
function clearSkipTimer() {
  if (skipTimerInterval) {
    clearInterval(skipTimerInterval)
    skipTimerInterval = null
  }
}

export const LOADING_MESSAGES = [
  'Grabbing your song…',
  'Fetching the vibes…',
  'Waking the beat…',
  'Cueing the magic…',
  'Bringing the beat over…',
  'Getting your jam ready…',
  'Calling the music…',
  'Putting the beat together…',
  'Loading the good stuff…',
  'Almost music…',
  'Music incoming…',
  'Beat incoming…',
  'Vibes incoming…',
  'Your song is on its way…',
  "Just a sec, music's coming…",
  "Hang tight, it's vibing…",
  'The beat is booting up…',
  'The song is stretching…',
  'The song is waking up…',
  'The beat is getting ready…',
  'Giving the song a moment…',
  'Making some musical magic…',
  'Shaking the speakers awake…',
  'Dusting off the beat…',
  'Polishing the vibes…',
  'Warming up the rhythm…',
  'Getting those speakers ready…',
  'Sending good vibes…',
  'Preparing your ear candy…',
  'Serving up some sound…',
  'Cooking up the beat…',
  'Fresh vibes, coming right up…',
  'Your ears ordered this…',
  'One beat, coming up…',
  'A little musical pit stop…',
  'Hold that thought…',
  'Almost ready to bop…',
  'Just about ready to groove…',
  'Bopping soon…',
  'Vibe check in progress…',
  'Making room for music…',
  'Turning silence into sound…',
  "Silence won't last long…",
  'Shhh… something\'s loading…',
  'Shhh… music incoming…',
  "Don't blink…",
  'Wait for the drop…',
  'The good part is loading…',
  'Worth the tiny wait…',
  'Your soundtrack is arriving…',
  'Incoming: good taste…',
  'Stealing this song from the internet…',
  'Borrowing some bytes…',
  'Putting the pixels to music…',
  'Negotiating with the beat…',
  'Convincing the song to show up…',
  'Reeling in the rhythm…',
  'Catching the next beat…',
  'Sneaking the song onto your phone…',
  'Teleporting music…',
  'Transporting the vibes…',
  'Downloading happiness…',
  'Importing good taste…',
  'Installing the mood…',
  'Loading your main character moment…',
  'Summoning your soundtrack…',
]

const globalAudio = (window as any).__APP_AUDIO__ || new Audio()
if (!(window as any).__APP_AUDIO__) {
  globalAudio.preload = 'auto'
  globalAudio.crossOrigin = 'anonymous'
  ;(window as any).__APP_AUDIO__ = globalAudio
}
export const audio = globalAudio

if (typeof window !== 'undefined') {
  ensureListeningTicker()
  audio.addEventListener('pause', () => {
    if (activeListenedSeconds - lastFlushedSeconds >= 5) {
      flushListeningProgress()
    }
  })
  window.addEventListener('beforeunload', () => {
    flushListeningProgress()
  })
}

/** Read current playback time directly from audio — no React re-render */
export function getCurrentTime(): number {
  return audio.currentTime
}

export type TrackStatus = 'loading' | 'ready' | 'error'
export type RepeatMode = 'none' | 'one' | 'all'
export type ContextType = 'none' | 'playlist' | 'liked' | 'album' | 'search' | 'artist'

export interface Track {
  tempId: string
  playId: string | null
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  status: TrackStatus
  audioUrl: string | null
  blobUrl?: string | null
  resolvedUrl?: string | null
  errorMessage: string | null
  loadProgress: number
  palette?: TrackPalette | null
}

export interface PlayContext {
  type: ContextType
  id: string | null
  tracks: Track[]
  index: number
}

/** Apply track palette as CSS variables on :root for the accent system. */
export function applyPalette(palette: TrackPalette | null | undefined) {
  const root = document.documentElement
  if (!palette) {
    root.style.setProperty('--accent-primary',       '#FF4747')
    root.style.setProperty('--accent-secondary',     '#000000')
    root.style.setProperty('--accent-primary-hover', '#E53E3E')
    root.style.setProperty('--accent-muted',         'rgba(255,71,71,0.15)')
    return
  }
  root.style.setProperty('--accent-primary',       palette.primary)
  root.style.setProperty('--accent-secondary',     palette.secondary)
  root.style.setProperty('--accent-primary-hover', _darken(palette.primary, 0.15))
  root.style.setProperty('--accent-muted',         _hexToRgba(palette.primary, 0.15))
}

function _hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '')
  const r = parseInt(h.substring(0, 2), 16)
  const g = parseInt(h.substring(2, 4), 16)
  const b = parseInt(h.substring(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

function _darken(hex: string, amount: number): string {
  const h = hex.replace('#', '')
  const r = Math.max(0, Math.round(parseInt(h.substring(0, 2), 16) * (1 - amount)))
  const g = Math.max(0, Math.round(parseInt(h.substring(2, 4), 16) * (1 - amount)))
  const b = Math.max(0, Math.round(parseInt(h.substring(4, 6), 16) * (1 - amount)))
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`
}

interface PlayerStore {
  context: PlayContext
  userQueue: Track[]
  history: Track[]
  activeTrack: Track | null

  isPlaying: boolean
  currentTime: number
  volume: number
  isMuted: boolean
  shuffle: boolean
  repeat: RepeatMode
  autoplay: boolean
  isLoadingAutoplay: boolean
  isQueueOpen: boolean
  isFullPlayerOpen: boolean

  // Download progress state
  streamStatus: StreamStatus
  downloadPercent: number
  downloadedBytes: number
  totalBytes: number
  downloadError: string | null
  skipCountdown: number | null

  highlights: HighlightResponse[]

  jiosaavnPicker: {
    track: Track
    candidates: JioSaavnCandidate[]
    isOpen: boolean
  } | null
  selectJioSaavnCandidate: (candidate: JioSaavnCandidate) => Promise<void>
  closeJioSaavnPicker: () => void

  setCurrentTime: (t: number) => void
  setIsPlaying: (v: boolean) => void
  onTrackEnded: () => void
  handlePlaybackFailure: (reason: string, trackTempId?: string) => void

  playContext: (type: ContextType, id: string | null, tracks: PlayRequest[]) => void
  playTrack: (song: PlayRequest) => Promise<void>
  addToQueue: (song: PlayRequest) => Promise<void>
  addTracksToQueue: (songs: PlayRequest[]) => void
  insertNext: (song: PlayRequest) => Promise<void>
  jumpTo: (source: 'userQueue' | 'context', index: number) => void
  
  removeUserQueueItem: (i: number) => void
  moveUserQueueItem: (from: number, to: number) => void
  removeContextTrack: (tempId: string) => void
  moveContextTrack: (fromUnplayedIdx: number, toUnplayedIdx: number) => void
  playFromHistory: (historyIndex: number) => void
  clearUserQueue: () => void
  
  playNext: () => Promise<void>
  playPrev: () => void
  togglePlayPause: () => Promise<void>
  seek: (t: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  toggleAutoplay: () => void
  toggleQueue: () => void
  clearQueue: () => void
  openFullPlayer: () => void
  closeFullPlayer: () => void
  retryStream: () => void
  preloadNextTrack: () => Promise<void>

  _play: (track: Track, recordHistory?: boolean) => Promise<void>
  fetchHighlights: (videoId: string) => Promise<void>
  markHighlight: (timestamp: number) => Promise<void>
  removeHighlight: (timestamp: number) => Promise<void>
}

function isSameSrc(src: string | null, url: string): boolean {
  if (!src) return false
  return src === new URL(url, window.location.href).href
}

function createTrack(song: PlayRequest): Track {
  return {
    tempId: crypto.randomUUID(),
    playId: null,
    video_id: song.video_id,
    title: song.title,
    channel: song.channel,
    thumbnail_url: song.thumbnail_url,
    duration: song.duration,
    status: 'ready',
    audioUrl: getProxyStreamUrl(song.video_id),
    blobUrl: null,
    resolvedUrl: null,
    errorMessage: null,
    loadProgress: 100,
    palette: (song as any).palette ?? null,
  }
}

export const usePlayerStore = create<PlayerStore>()(
  persist(
    (set, get) => ({
      context: { type: 'none', id: null, tracks: [], index: 0 },
      userQueue: [],
      history: [],
      activeTrack: null,

      isPlaying: false,
      currentTime: 0,
      volume: 0.8,
      isMuted: false,
      shuffle: false,
      repeat: 'none',
      autoplay: true,
      isLoadingAutoplay: false,
      isQueueOpen: false,
      isFullPlayerOpen: false,

      // Download progress state
      streamStatus: 'idle',
      downloadPercent: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      downloadError: null,
      skipCountdown: null,

      highlights: [],

      jiosaavnPicker: null,

      closeJioSaavnPicker: () => set({ jiosaavnPicker: null }),

      selectJioSaavnCandidate: async (candidate: JioSaavnCandidate) => {
        const picker = get().jiosaavnPicker
        const track = picker?.track
        if (!track) return
        set({ jiosaavnPicker: null, streamStatus: 'downloading', downloadError: null, skipCountdown: null })

        let srcToPlay = candidate.url
        if (window.electronAPI?.cacheExternalAudio) {
          const cachedUrl = await window.electronAPI.cacheExternalAudio(track.video_id, candidate.url).catch(() => null)
          if (cachedUrl) srcToPlay = cachedUrl
        }

        if (get().activeTrack?.tempId !== track.tempId) return

        track.resolvedUrl = srcToPlay
        set((s) => ({
          activeTrack: s.activeTrack?.tempId === track.tempId ? { ...s.activeTrack, resolvedUrl: srcToPlay } : s.activeTrack,
          downloadPercent: 100,
        }))

        if (!isSameSrc(audio.src, srcToPlay)) audio.src = srcToPlay
        try {
          resumeAudioAnalyser()
          await audio.play()
          if (get().activeTrack?.tempId !== track.tempId) return
          set({ isPlaying: true, streamStatus: 'playing', downloadPercent: 100 })
          useToastStore.getState().pushToast('success', `Playing "${candidate.title}" via JioSaavn`)
        } catch (err: any) {
          if (get().activeTrack?.tempId !== track.tempId) return
          if (err?.name === 'AbortError') return
          get().handlePlaybackFailure('Failed to play selected JioSaavn audio', track.tempId)
        }
      },

      setCurrentTime: (t) => set({ currentTime: t }),
      setIsPlaying: (v) => set({ isPlaying: v }),

      handlePlaybackFailure: (reason: string, trackTempId?: string) => {
        const state = get()
        if (trackTempId && state.activeTrack?.tempId !== trackTempId) return
        if (!state.activeTrack) return

        clearSkipTimer()
        audio.pause()

        const { userQueue, context, repeat, activeTrack } = state
        const hasNextTrack =
          userQueue.length > 0 ||
          context.index + 1 < context.tracks.length ||
          (repeat === 'all' && context.tracks.length > 1)

        if (!hasNextTrack) {
          set({
            isPlaying: false,
            streamStatus: 'error',
            downloadError: reason,
            skipCountdown: null,
          })
          useToastStore
            .getState()
            .pushToast('error', `Failed to play "${activeTrack.title}". No next song in queue.`)
          return
        }

        const failedTempId = activeTrack.tempId
        set({
          isPlaying: false,
          streamStatus: 'error',
          downloadError: reason,
          skipCountdown: 3,
        })
        useToastStore
          .getState()
          .pushToast('error', `Failed to play "${activeTrack.title}" — playing next song in 3s...`)

        let remaining = 3
        skipTimerInterval = setInterval(() => {
          const current = get()
          if (current.activeTrack?.tempId !== failedTempId) {
            clearSkipTimer()
            return
          }
          remaining -= 1
          if (remaining <= 0) {
            clearSkipTimer()
            set({ skipCountdown: null })
            get().playNext()
          } else {
            set({ skipCountdown: remaining })
          }
        }, 1000)
      },

      preloadNextTrack: async () => {
        const { userQueue, context, repeat } = get()
        let nextTrack: Track | null = null
        
        if (userQueue.length > 0) {
          nextTrack = userQueue[0]
        } else {
          const nextIndex = context.index + 1
          if (nextIndex < context.tracks.length) {
            nextTrack = context.tracks[nextIndex]
          } else if (repeat === 'all' && context.tracks.length > 0) {
            nextTrack = context.tracks[0]
          }
        }

        if (!nextTrack) return
        
        try {
          const cached = await getCachedAudio(nextTrack.video_id)
          if (cached) return

          let streamUrl: string | null = null
          if (window.electronAPI) {
            streamUrl = await window.electronAPI.getStreamUrl(nextTrack.video_id)
          } else {
            streamUrl = nextTrack.audioUrl
          }
          
          if (streamUrl) {
             await cacheAudio(nextTrack.video_id, streamUrl)
          }
        } catch (e) {
          console.error("Failed to preload next track:", e)
        }
      },

      _play: async (track: Track, recordHistory: boolean = false) => {
        clearSkipTimer()
        audio.pause()
        audio.currentTime = 0
        set({
          activeTrack: track,
          isPlaying: false,
          currentTime: 0,
          streamStatus: 'idle',
          downloadPercent: 0,
          downloadError: null,
          skipCountdown: null,
          highlights: [],
        })
        
        get().fetchHighlights(track.video_id)
        
        applyPalette(track.palette)
        
        if (!track.blobUrl) {
          const cachedBlob = await getCachedAudio(track.video_id)
          if (get().activeTrack?.tempId !== track.tempId) return // Abort if a new song was played
          if (cachedBlob) {
            const blobUrl = URL.createObjectURL(cachedBlob)
            track.blobUrl = blobUrl
            set((s) => ({ activeTrack: s.activeTrack?.tempId === track.tempId ? { ...s.activeTrack, blobUrl } : s.activeTrack }))
          }
        }
        
        let srcToPlay = track.blobUrl
        if (!srcToPlay) {
          if (track.resolvedUrl) {
            srcToPlay = track.resolvedUrl
          } else if (window.electronAPI) {
            // Enter downloading state and listen for real progress
            set({ streamStatus: 'downloading', downloadPercent: 0, downloadedBytes: 0, totalBytes: 0, downloadError: null })

            // Register per-track listeners so we don't wipe other requests' listeners
            let maxPercent = 0
            const unsubProgress = window.electronAPI.onStreamProgress((data) => {
              if (data.videoId !== track.video_id) return
              if (get().activeTrack?.tempId !== track.tempId) return
              if (data.percent > maxPercent) maxPercent = data.percent
              set({
                downloadPercent: maxPercent,
                downloadedBytes: data.downloadedBytes,
                totalBytes: data.totalBytes,
              })
            })
            const unsubError = window.electronAPI.onStreamError((data) => {
              if (data.videoId !== track.video_id) return
              if (get().activeTrack?.tempId !== track.tempId) return
              set({ downloadError: data.error })
            })

            let localUrl: string | null = null
            try {
              localUrl = await window.electronAPI.getStreamUrl(track.video_id)
            } finally {
              if (typeof unsubProgress === 'function') unsubProgress()
              if (typeof unsubError === 'function') unsubError()
            }

            if (get().activeTrack?.tempId !== track.tempId) return // Abort if a new song was played

            if (!localUrl) {
              console.warn('[Fallback] Local yt-dlp failed — searching JioSaavn options for user...')
              const candidates = await searchJioSaavnCandidates(track.title, track.channel, track.duration, 8)
              if (get().activeTrack?.tempId !== track.tempId) return
              if (candidates.length > 0) {
                set({
                  isPlaying: false,
                  streamStatus: 'idle',
                  downloadError: null,
                  skipCountdown: null,
                  jiosaavnPicker: { track, candidates, isOpen: true },
                })
                return
              } else {
                console.error('Local yt-dlp failed and no JioSaavn candidates found.')
                get().handlePlaybackFailure(get().downloadError || 'Failed to download audio', track.tempId)
                return
              }
            }
            srcToPlay = localUrl
            track.resolvedUrl = srcToPlay
            set((s) => ({
              activeTrack: s.activeTrack?.tempId === track.tempId ? { ...s.activeTrack, resolvedUrl: srcToPlay } : s.activeTrack,
              downloadPercent: 100,
            }))
          } else {
            srcToPlay = track.audioUrl!
          }
          
          if (srcToPlay) {
            cacheAudio(track.video_id, srcToPlay).catch(console.error)
          }
        }

        if (get().activeTrack?.tempId !== track.tempId) return // Final check before setting src

        if (!isSameSrc(audio.src, srcToPlay)) audio.src = srcToPlay
        try {
          resumeAudioAnalyser()
          await audio.play()
          if (get().activeTrack?.tempId !== track.tempId) return
          set({ isPlaying: true, streamStatus: 'playing', downloadPercent: 100 })
        } catch (err: any) {
          if (get().activeTrack?.tempId !== track.tempId) return
          if (err?.name === 'AbortError') return
          console.error('audio.play() failed:', err)
          get().handlePlaybackFailure('Failed to play audio', track.tempId)
          return
        }

        if (recordHistory) {
          // Finalize the previous track's real listening time before starting a new event
          if (activePlayEventId !== null) {
            flushListeningProgress({
              skipped: activeListenedSeconds < 20,
              reset: true,
            })
          }
          try {
            const ctxType = get().context?.type
            const playContextLabel = ctxType && ctxType !== 'none' ? ctxType : 'direct'
            const resp = await startPlay({
              video_id: track.video_id,
              title: track.title,
              channel: track.channel,
              thumbnail_url: track.thumbnail_url,
              duration: track.duration,
              context: playContextLabel,
              tz_offset_min: -new Date().getTimezoneOffset(),
            })
            if (get().activeTrack?.tempId === track.tempId) {
              activePlayEventId = resp.play_event_id ?? null
              activeListenedSeconds = 0
              lastFlushedSeconds = 0
              set((s) => ({ activeTrack: s.activeTrack?.tempId === track.tempId ? { ...s.activeTrack, playId: resp.id } : s.activeTrack }))
            }
          } catch (err) {
            console.error("Failed to record play history", err)
          }
        }
        
        // Trigger preload of the next track
        get().preloadNextTrack()
      },

      onTrackEnded: () => {
        flushListeningProgress({ completed: true, reset: true })
        const { repeat } = get()
        if (repeat === 'one') {
          audio.currentTime = 0
          audio.play().catch(console.error)
          return
        }
        get().playNext()
      },

      playContext: (type, id, songs) => {
        const tracks = songs.map(createTrack)
        if (tracks.length === 0) return
        
        let initialTracks = tracks
        if (get().shuffle) {
           const first = tracks[0]
           const unplayed = tracks.slice(1)
           for (let i = unplayed.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [unplayed[i], unplayed[j]] = [unplayed[j], unplayed[i]];
           }
           initialTracks = [first, ...unplayed]
        }
        
        const ctx: PlayContext = { type, id, tracks: initialTracks, index: 0 }
        set({ context: ctx })
        get()._play(ctx.tracks[0], true)
      },

      playTrack: async (song) => {
        const track = createTrack(song)
        const ctx: PlayContext = { type: 'none', id: null, tracks: [track], index: 0 }
        set({ context: ctx })
        get()._play(track, true)
      },

      addToQueue: async (song) => {
        const track = createTrack(song)
        set((s) => ({ userQueue: [...s.userQueue, track] }))
        if (!get().activeTrack) {
          get().playNext()
        } else {
          get().preloadNextTrack()
        }
      },

      addTracksToQueue: (songs) => {
        const tracks = songs.map(createTrack)
        set((s) => ({ userQueue: [...s.userQueue, ...tracks] }))
        if (!get().activeTrack) {
          get().playNext()
        } else {
          get().preloadNextTrack()
        }
      },

      insertNext: async (song) => {
        const track = createTrack(song)
        set((s) => ({ userQueue: [track, ...s.userQueue] }))
        if (!get().activeTrack) {
          get().playNext()
        } else {
          get().preloadNextTrack()
        }
      },

      jumpTo: (source, index) => {
        const state = get()
        let nextTrack: Track | undefined
        
        let newHistory = state.activeTrack ? [...state.history, state.activeTrack] : [...state.history]
        let newUserQueue = [...state.userQueue]
        let newContext = { ...state.context }
        
        if (source === 'userQueue') {
          nextTrack = state.userQueue[index]
          if (nextTrack) {
            // Simply pluck the track out. The rest of the queue stays exactly as is.
            newUserQueue.splice(index, 1)
          }
        } else if (source === 'context') {
          const actualIndex = state.context.index + 1 + index
          nextTrack = state.context.tracks[actualIndex]
          if (nextTrack) {
            // Just advance the context index. Do not clear the userQueue!
            newContext.index = actualIndex
          }
        }

        if (nextTrack) {
          set({
            history: newHistory,
            userQueue: newUserQueue,
            context: newContext
          })
          get()._play(nextTrack, true)
        }
      },

      playNext: async () => {
        clearSkipTimer()
        set({ skipCountdown: null })
        const { activeTrack, userQueue, context, history, repeat, autoplay, isLoadingAutoplay } = get()

        const nextHistory = activeTrack
          ? [...history, activeTrack].slice(-50)
          : history

        if (userQueue.length > 0) {
          const next = userQueue[0]
          set({ userQueue: userQueue.slice(1), history: nextHistory })
          get()._play(next, true)
          return
        }

        const nextIndex = context.index + 1
        if (nextIndex < context.tracks.length) {
          set({ context: { ...context, index: nextIndex }, history: nextHistory })
          get()._play(context.tracks[nextIndex], true)
          return
        }

        if (repeat === 'all' && context.tracks.length > 0) {
          set({ context: { ...context, index: 0 }, history: nextHistory })
          get()._play(context.tracks[0], true)
          return
        }

        // Autoplay Radio when queue finishes cleanly
        if (autoplay && activeTrack && !isLoadingAutoplay) {
          set({ isLoadingAutoplay: true })
          try {
            const res = await getRecommendations(activeTrack.video_id, 15)
            const recentIds = new Set(
              [activeTrack.video_id, ...nextHistory.slice(-15).map((t) => t.video_id)]
            )
            const candidates = (res?.tracks ?? [])
              .filter((t: any) => !recentIds.has(t.id ?? t.video_id))
              .slice(0, 12)
              .map((t: any) =>
                createTrack({
                  video_id: t.id ?? t.video_id,
                  title: t.title,
                  channel: t.channel ?? t.artist_name ?? '',
                  thumbnail_url: t.thumbnail_url,
                  duration: Number(t.duration) || 0,
                })
              )

            if (candidates.length > 0) {
              const appended = [...context.tracks, ...candidates]
              set({
                context: { ...context, tracks: appended, index: context.tracks.length },
                history: nextHistory,
                isLoadingAutoplay: false,
              })
              get()._play(candidates[0], true)
              return
            }
          } catch (err) {
            console.warn('Autoplay recommendations failed:', err)
          } finally {
            set({ isLoadingAutoplay: false })
          }
        }

        // Clean stop: never leave FullPlayer open/blurred with activeTrack === null
        audio.pause()
        audio.currentTime = 0
        set({
          isPlaying: false,
          activeTrack: null,
          isFullPlayerOpen: false,
          isQueueOpen: false,
          currentTime: 0,
          streamStatus: 'idle',
          history: nextHistory,
        })
      },

      playPrev: () => {
        const { currentTime, history, activeTrack, context } = get()
        if (currentTime > 3 || history.length === 0) {
          audio.currentTime = 0
          set({ currentTime: 0 })
          return
        }

        const prev = history[history.length - 1]
        
        let newContextIndex = context.index
        let newUserQueue = [...get().userQueue]
        
        if (activeTrack) {
          const isContextTrack = activeTrack.tempId === context.tracks[context.index]?.tempId
          if (!isContextTrack) {
            newUserQueue.unshift(activeTrack)
          }
        }

        const isPrevContextTrack = prev.tempId === context.tracks[context.index - 1]?.tempId
        if (isPrevContextTrack) {
          newContextIndex = context.index - 1
        }

        set({ 
          history: history.slice(0, -1),
          userQueue: newUserQueue,
          context: { ...context, index: newContextIndex }
        })
        
        get()._play(prev, true)
      },

      togglePlayPause: async () => {
        const { isPlaying, activeTrack, streamStatus } = get()
        if (!activeTrack || activeTrack.status !== 'ready' || !activeTrack.audioUrl) return

        if (streamStatus === 'error' || audio.error) {
          get().retryStream()
          return
        }

        if (isPlaying) {
          audio.pause()
          return
        }

        if (audio.src && audio.src !== window.location.href) {
          try {
            resumeAudioAnalyser()
            await audio.play()
          } catch (err: any) {
            if (err?.name !== 'AbortError') {
              get().handlePlaybackFailure('Failed to play audio', activeTrack.tempId)
            }
          }
          return
        }
        
        try {
          if (!activeTrack.blobUrl) {
            const cachedBlob = await getCachedAudio(activeTrack.video_id)
            if (cachedBlob) {
              const blobUrl = URL.createObjectURL(cachedBlob)
              set({ activeTrack: { ...activeTrack, blobUrl } })
              activeTrack.blobUrl = blobUrl
            }
          }
        } catch (e) {
          console.error("Failed to check cache:", e)
        }

        let srcToPlay = activeTrack.blobUrl
        if (!srcToPlay) {
          if (activeTrack.resolvedUrl) {
            srcToPlay = activeTrack.resolvedUrl
          } else if (window.electronAPI) {
            srcToPlay = await window.electronAPI.getStreamUrl(activeTrack.video_id) || activeTrack.audioUrl!
            set({ activeTrack: { ...activeTrack, resolvedUrl: srcToPlay } })
          } else {
            srcToPlay = activeTrack.audioUrl!
          }
        }

        if (!audio.src || !isSameSrc(audio.src, srcToPlay)) audio.src = srcToPlay
        audio.play().catch(console.error)
      },

      seek: (t) => {
        audio.currentTime = t
        set({ currentTime: t })
      },

      setVolume: (v) => {
        const clamped = Math.max(0, Math.min(1, v))
        audio.volume = clamped
        if (clamped > 0) audio.muted = false
        set({ volume: clamped, isMuted: clamped === 0 })
      },

      toggleMute: () => {
        const { isMuted } = get()
        audio.muted = !isMuted
        set({ isMuted: !isMuted })
      },

      toggleShuffle: () => {
        set((s) => {
          if (s.shuffle) {
            return { shuffle: false }
          } else {
            const played = s.context.tracks.slice(0, s.context.index + 1)
            const unplayed = s.context.tracks.slice(s.context.index + 1)
            for (let i = unplayed.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [unplayed[i], unplayed[j]] = [unplayed[j], unplayed[i]];
            }
            return {
              shuffle: true,
              context: { ...s.context, tracks: [...played, ...unplayed] }
            }
          }
        })
        get().preloadNextTrack()
      },

      cycleRepeat: () => {
        set((s) => ({ repeat: s.repeat === 'none' ? 'all' : s.repeat === 'all' ? 'one' : 'none' }))
        get().preloadNextTrack()
      },

      toggleAutoplay: () => set((s) => ({ autoplay: !s.autoplay })),
      
      removeUserQueueItem: (i) => {
        set((s) => ({ userQueue: s.userQueue.filter((_, idx) => idx !== i) }))
        get().preloadNextTrack()
      },

      moveUserQueueItem: (from, to) => {
        set((s) => {
          if (from === to || from < 0 || to < 0 || from >= s.userQueue.length || to >= s.userQueue.length) {
            return {}
          }
          const next = [...s.userQueue]
          const [moved] = next.splice(from, 1)
          next.splice(to, 0, moved)
          return { userQueue: next }
        })
        get().preloadNextTrack()
      },
      
      removeContextTrack: (tempId) => {
         set((s) => {
            const trackIndex = s.context.tracks.findIndex(t => t.tempId === tempId)
            if (trackIndex === -1) return {}
            
            const newTracks = [...s.context.tracks]
            newTracks.splice(trackIndex, 1)
            
            let newIndex = s.context.index
            if (trackIndex < s.context.index) {
               newIndex--
            }
            
            return { context: { ...s.context, tracks: newTracks, index: newIndex } }
         })
         get().preloadNextTrack()
      },

      moveContextTrack: (fromUnplayedIdx, toUnplayedIdx) => {
        set((s) => {
          const offset = s.context.index + 1
          const from = offset + fromUnplayedIdx
          const to = offset + toUnplayedIdx
          if (from === to || from < offset || to < offset || from >= s.context.tracks.length || to >= s.context.tracks.length) {
            return {}
          }
          const next = [...s.context.tracks]
          const [moved] = next.splice(from, 1)
          next.splice(to, 0, moved)
          return { context: { ...s.context, tracks: next } }
        })
        get().preloadNextTrack()
      },

      playFromHistory: (historyIndex) => {
        const { history, activeTrack } = get()
        const target = history[historyIndex]
        if (!target) return
        const nextHistory = history.filter((_, i) => i !== historyIndex)
        if (activeTrack) nextHistory.push(activeTrack)
        set({ history: nextHistory.slice(-50) })
        get()._play(target, true)
      },
      
      clearUserQueue: () => {
        set({ userQueue: [] })
        get().preloadNextTrack()
      },
      
      toggleQueue: () => set((s) => ({ isQueueOpen: !s.isQueueOpen })),
      
      clearQueue: () => {
        clearSkipTimer()
        audio.pause()
        audio.currentTime = 0
        if (window.electronAPI) window.electronAPI.removeStreamListeners()
        set({ 
          context: { type: 'none', id: null, tracks: [], index: 0 },
          userQueue: [],
          history: [],
          activeTrack: null,
          isPlaying: false,
          isFullPlayerOpen: false,
          isQueueOpen: false,
          currentTime: 0,
          streamStatus: 'idle',
          downloadPercent: 0,
          downloadedBytes: 0,
          totalBytes: 0,
          downloadError: null,
          skipCountdown: null,
        })
      },
      
      openFullPlayer: () => {
        if (get().activeTrack) set({ isFullPlayerOpen: true })
      },
      closeFullPlayer: () => set({ isFullPlayerOpen: false }),

      retryStream: () => {
        clearSkipTimer()
        const { activeTrack } = get()
        if (activeTrack) {
          set({ streamStatus: 'idle', downloadPercent: 0, downloadError: null, skipCountdown: null })
          get()._play(activeTrack, true)
        }
      },

      fetchHighlights: async (videoId: string) => {
        try {
          const highlights = await getHighlights(videoId)
          set({ highlights })
        } catch (e) {
          console.error('Failed to fetch highlights', e)
        }
      },
      
      markHighlight: async (timestamp: number) => {
        const { activeTrack, highlights } = get()
        if (!activeTrack) return
        
        const existingIndex = highlights.findIndex((h) => h.timestamp === timestamp)
        let newHighlights = [...highlights]
        if (existingIndex >= 0) {
          newHighlights[existingIndex].count += 1
          newHighlights[existingIndex].is_liked_by_me = true
        } else {
          newHighlights.push({ timestamp, count: 1, is_liked_by_me: true })
          newHighlights.sort((a, b) => a.timestamp - b.timestamp)
        }
        
        set({ highlights: newHighlights })
        
        try {
          await addHighlight(activeTrack.video_id, timestamp)
        } catch (e) {
          console.error('Failed to mark highlight', e)
        }
      },
      
      removeHighlight: async (timestamp: number) => {
        const { activeTrack, highlights } = get()
        if (!activeTrack) return
        
        const existingIndex = highlights.findIndex((h) => h.timestamp === timestamp)
        if (existingIndex < 0) return
        
        let newHighlights = [...highlights]
        newHighlights[existingIndex].count -= 1
        newHighlights[existingIndex].is_liked_by_me = false
        
        if (newHighlights[existingIndex].count <= 0) {
          newHighlights.splice(existingIndex, 1)
        }
        
        set({ highlights: newHighlights })
        
        try {
          await deleteHighlight(activeTrack.video_id, timestamp)
        } catch (e) {
          console.error('Failed to remove highlight', e)
        }
      },
    }),
    {
      name: 'musichub-player',
      partialize: (s) => ({
        context: { ...s.context, tracks: s.context.tracks.map(t => ({ ...t, blobUrl: null })) },
        userQueue: s.userQueue.map(t => ({ ...t, blobUrl: null })),
        history: s.history.map(t => ({ ...t, blobUrl: null })),
        activeTrack: s.activeTrack ? { ...s.activeTrack, blobUrl: null } : null,
        volume: s.volume,
        isMuted: s.isMuted,
        shuffle: s.shuffle,
        repeat: s.repeat,
        autoplay: s.autoplay,
      }),
    }
  )
)
