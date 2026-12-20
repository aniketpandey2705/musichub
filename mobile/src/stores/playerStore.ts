import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { playerApi } from '../api/player'
import { extractArtworkColor, type ArtworkPalette } from '../utils/artworkColor'
import { resolveStreamUrl } from '../utils/streamResolver'

export type RepeatMode = 'none' | 'one' | 'all'
export type PlaybackStatus = 'idle' | 'loading' | 'buffering' | 'ready' | 'error'

export interface Track {
  tempId: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  palette?: ArtworkPalette
}

let activeBlobUrl: string | null = null

function revokeActiveBlob() {
  if (activeBlobUrl) {
    URL.revokeObjectURL(activeBlobUrl)
    activeBlobUrl = null
  }
}

async function resolvePlayableAudioSrc(rawUrl: string): Promise<string> {
  if (!rawUrl.includes('ngrok')) {
    return rawUrl
  }
  const fetchUrl = rawUrl.includes('?') ? `${rawUrl}&full=1` : `${rawUrl}?full=1`
  const res = await fetch(fetchUrl, {
    headers: { 'ngrok-skip-browser-warning': 'true' },
  })
  if (!res.ok) {
    throw new Error(`Stream server HTTP ${res.status}`)
  }
  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('text/html')) {
    throw new Error('Blocked by ngrok browser warning')
  }
  const blob = await res.blob()
  revokeActiveBlob()
  activeBlobUrl = URL.createObjectURL(blob)
  return activeBlobUrl
}

export const audio = new Audio()
audio.preload = 'auto'

interface PlayerState {
  queue: Track[]
  currentIndex: number
  isPlaying: boolean
  currentTime: number
  duration: number
  shuffle: boolean
  repeat: RepeatMode
  isFullPlayerOpen: boolean
  playbackStatus: PlaybackStatus
  playbackError: string | null

  playTrack: (song: Omit<Track, 'tempId'>) => Promise<void>
  playList: (songs: Omit<Track, 'tempId'>[]) => Promise<void>
  addToQueue: (song: Omit<Track, 'tempId'>) => void
  insertNext: (song: Omit<Track, 'tempId'>) => void
  jumpToIndex: (i: number, forceReload?: boolean) => Promise<void>
  retryCurrentTrack: () => Promise<void>
  playNext: () => void
  playPrev: () => void
  togglePlayPause: () => void
  seek: (t: number) => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  removeFromQueue: (i: number) => void
  clearQueue: () => void
  openFullPlayer: () => void
  closeFullPlayer: () => void
}

function makeTrack(song: Omit<Track, 'tempId'>): Track {
  return {
    ...song,
    tempId: `${Date.now()}-${Math.random()}`,
  }
}

function updateMediaSession(track: Track | null) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
  if (!track) {
    navigator.mediaSession.metadata = null
    return
  }
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.channel,
      artwork: track.thumbnail_url
        ? [{ src: track.thumbnail_url, sizes: '512x512', type: 'image/jpeg' }]
        : [],
    })
  } catch {}
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      queue: [],
      currentIndex: -1,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      shuffle: false,
      repeat: 'none',
      isFullPlayerOpen: false,
      playbackStatus: 'idle',
      playbackError: null,

      playTrack: async (song) => {
        const existing = get().queue.findIndex((t) => t.video_id === song.video_id)
        if (existing >= 0) {
          await get().jumpToIndex(existing, true)
          return
        }
        const track = makeTrack(song)
        const nextIdx = get().queue.length
        set((s) => ({
          queue: [...s.queue, track],
          currentIndex: nextIdx,
        }))
        await get().jumpToIndex(nextIdx, true)
      },

      playList: async (songs) => {
        if (!songs.length) return
        const tracks = songs.map(makeTrack)
        set({ queue: tracks, currentIndex: 0 })
        await get().jumpToIndex(0, true)
      },

      addToQueue: (song) => {
        const track = makeTrack(song)
        const empty = get().currentIndex < 0
        set((s) => ({
          queue: [...s.queue, track],
          currentIndex: empty ? 0 : s.currentIndex,
        }))
        if (empty) {
          get().jumpToIndex(0, true)
        }
      },

      insertNext: (song) => {
        const track = makeTrack(song)
        const { queue, currentIndex } = get()
        if (queue.length === 0) {
          set({ queue: [track], currentIndex: 0 })
          get().jumpToIndex(0, true)
          return
        }
        const copy = [...queue]
        copy.splice(currentIndex >= 0 ? currentIndex + 1 : 0, 0, track)
        set({ queue: copy })
      },

      jumpToIndex: async (i, forceReload = false) => {
        const { queue, currentIndex } = get()
        const track = queue[i]
        if (!track) return
        if (i === currentIndex && !forceReload) {
          if (audio.paused) {
            audio.play().catch(() => {})
            set({ isPlaying: true })
          }
          return
        }

        audio.pause()
        audio.currentTime = 0
        set({
          currentIndex: i,
          currentTime: 0,
          duration: track.duration || 0,
          isPlaying: true,
          playbackStatus: 'loading',
          playbackError: null,
        })

        updateMediaSession(track)

        extractArtworkColor(track.thumbnail_url)
          .then((palette) => {
            set((s) => {
              const q = [...s.queue]
              const idx = q.findIndex((t) => t.video_id === track.video_id)
              if (idx < 0) return {}
              q[idx] = { ...q[idx], palette }
              return { queue: q }
            })
          })
          .catch(() => {})

        playerApi
          .startPlay({
            video_id: track.video_id,
            title: track.title,
            channel: track.channel,
            thumbnail_url: track.thumbnail_url,
            duration: track.duration,
          })
          .catch(() => {})

        try {
          const rawUrl = resolveStreamUrl(track.video_id)
          const playableSrc = await resolvePlayableAudioSrc(rawUrl)
          // Guard against user switching tracks while ngrok fetch was in-flight
          if (get().queue[get().currentIndex]?.tempId !== track.tempId) return
          audio.src = playableSrc
          audio.load()
          await audio.play()
          set({ playbackStatus: 'ready' })
        } catch (err: any) {
          set({
            isPlaying: false,
            playbackStatus: 'error',
            playbackError: err?.message || 'Playback failed',
          })
        }
      },

      retryCurrentTrack: async () => {
        const { currentIndex } = get()
        if (currentIndex >= 0) {
          await get().jumpToIndex(currentIndex, true)
        }
      },

      playNext: () => {
        const { queue, currentIndex, shuffle, repeat } = get()
        if (!queue.length) return
        if (repeat === 'one' && currentIndex >= 0) {
          get().jumpToIndex(currentIndex, true)
          return
        }
        if (shuffle && queue.length > 1) {
          const candidates = queue.map((_, idx) => idx).filter((idx) => idx !== currentIndex)
          const next = candidates[Math.floor(Math.random() * candidates.length)]
          get().jumpToIndex(next, true)
          return
        }
        const next = currentIndex + 1
        if (next < queue.length) {
          get().jumpToIndex(next, true)
        } else if (repeat === 'all') {
          get().jumpToIndex(0, true)
        } else {
          set({ isPlaying: false })
        }
      },

      playPrev: () => {
        const { currentTime, currentIndex, queue } = get()
        if (!queue.length) return
        if (currentTime > 3) {
          audio.currentTime = 0
          set({ currentTime: 0 })
          return
        }
        const prev = (currentIndex - 1 + queue.length) % queue.length
        get().jumpToIndex(prev, true)
      },

      togglePlayPause: () => {
        const { queue, currentIndex } = get()
        const track = queue[currentIndex]
        if (!track) return
        if (!audio.src) {
          get().jumpToIndex(currentIndex, true)
          return
        }
        if (audio.paused) {
          audio.play().catch(() => {})
          set({ isPlaying: true })
        } else {
          audio.pause()
          set({ isPlaying: false })
        }
      },

      seek: (t) => {
        audio.currentTime = t
        set({ currentTime: t })
      },

      toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
      cycleRepeat: () =>
        set((s) => ({
          repeat: s.repeat === 'none' ? 'all' : s.repeat === 'all' ? 'one' : 'none',
        })),

      removeFromQueue: (i) => {
        set((s) => {
          const copy = s.queue.filter((_, idx) => idx !== i)
          let nextIdx = s.currentIndex
          if (i < s.currentIndex) nextIdx -= 1
          else if (i === s.currentIndex && nextIdx >= copy.length) nextIdx = copy.length - 1
          return { queue: copy, currentIndex: nextIdx }
        })
      },

      clearQueue: () => {
        audio.pause()
        audio.src = ''
        updateMediaSession(null)
        set({
          queue: [],
          currentIndex: -1,
          isPlaying: false,
          currentTime: 0,
          playbackStatus: 'idle',
          isFullPlayerOpen: false,
        })
      },

      openFullPlayer: () => set({ isFullPlayerOpen: true }),
      closeFullPlayer: () => set({ isFullPlayerOpen: false }),
    }),
    {
      name: 'audixel-mobile-player',
      partialize: (s) => ({
        queue: s.queue,
        currentIndex: s.currentIndex,
        shuffle: s.shuffle,
        repeat: s.repeat,
      }),
    }
  )
)

// Wire HTML5 Audio events -> store
audio.addEventListener('timeupdate', () => {
  usePlayerStore.setState({
    currentTime: audio.currentTime || 0,
    duration: Number.isFinite(audio.duration) ? audio.duration : usePlayerStore.getState().duration,
  })
})
audio.addEventListener('waiting', () => {
  usePlayerStore.setState({ playbackStatus: 'buffering' })
})
audio.addEventListener('playing', () => {
  usePlayerStore.setState({ isPlaying: true, playbackStatus: 'ready', playbackError: null })
})
audio.addEventListener('pause', () => {
  usePlayerStore.setState({ isPlaying: false })
})
audio.addEventListener('ended', () => {
  usePlayerStore.getState().playNext()
})
audio.addEventListener('error', () => {
  usePlayerStore.setState({
    isPlaying: false,
    playbackStatus: 'error',
    playbackError: 'Stream failed to load',
  })
})

// Wire Media Session API for Android/iOS lock-screen controls
if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
  try {
    navigator.mediaSession.setActionHandler('play', () => usePlayerStore.getState().togglePlayPause())
    navigator.mediaSession.setActionHandler('pause', () => usePlayerStore.getState().togglePlayPause())
    navigator.mediaSession.setActionHandler('nexttrack', () => usePlayerStore.getState().playNext())
    navigator.mediaSession.setActionHandler('previoustrack', () => usePlayerStore.getState().playPrev())
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) usePlayerStore.getState().seek(details.seekTime)
    })
  } catch {}
}
