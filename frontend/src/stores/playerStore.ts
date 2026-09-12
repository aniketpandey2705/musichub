import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getProxyStreamUrl, startPlay } from '@/api/player'
import type { PlayRequest } from '@/api/player'
import { cacheAudio, getCachedAudio } from '@/utils/audioCache'
import type { TrackPalette } from '@/types'

export const audio = new Audio()
audio.preload = 'auto'

export type TrackStatus = 'loading' | 'ready' | 'error'
export type RepeatMode = 'none' | 'one' | 'all'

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
  errorMessage: string | null
  loadProgress: number
  palette?: TrackPalette | null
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
  queue: Track[]
  currentIndex: number
  isPlaying: boolean
  currentTime: number
  volume: number
  isMuted: boolean
  shuffle: boolean
  repeat: RepeatMode
  isQueueOpen: boolean
  isFullPlayerOpen: boolean

  setCurrentTime: (t: number) => void
  setIsPlaying: (v: boolean) => void
  onTrackEnded: () => void

  playTrack: (song: PlayRequest) => Promise<void>
  addToQueue: (song: PlayRequest) => Promise<void>
  insertNext: (song: PlayRequest) => Promise<void>
  jumpToIndex: (i: number) => void
  playNext: () => void
  playPrev: () => void
  togglePlayPause: () => Promise<void>
  seek: (t: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  removeFromQueue: (i: number) => void
  moveQueueItem: (from: number, to: number) => void
  toggleQueue: () => void
  clearQueue: () => void
  openFullPlayer: () => void
  closeFullPlayer: () => void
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
    status: 'ready', // Ready immediately since we stream
    audioUrl: getProxyStreamUrl(song.video_id),
    blobUrl: null,
    errorMessage: null,
    loadProgress: 100,
    palette: (song as any).palette ?? null,
  }
}

export const usePlayerStore = create<PlayerStore>()(
  persist(
    (set, get) => ({
      queue: [],
      currentIndex: -1,
      isPlaying: false,
      currentTime: 0,
      volume: 0.8,
      isMuted: false,
      shuffle: false,
      repeat: 'none',
      isQueueOpen: false,
      isFullPlayerOpen: false,

      setCurrentTime: (t) => set({ currentTime: t }),
      setIsPlaying: (v) => set({ isPlaying: v }),

      onTrackEnded: () => {
        const { queue, currentIndex, repeat, shuffle } = get()
        if (repeat === 'one') {
          audio.currentTime = 0
          audio.play().catch(console.error)
          return
        }
        if (shuffle) {
          const indices = queue.map((_, i) => i).filter((i) => i !== currentIndex)
          if (indices.length > 0) get().jumpToIndex(indices[Math.floor(Math.random() * indices.length)])
          return
        }
        const next = currentIndex + 1
        if (next < queue.length) get().jumpToIndex(next)
        else if (repeat === 'all' && queue.length > 0) get().jumpToIndex(0)
        else set({ isPlaying: false })
      },

      playTrack: async (song) => {
        const existingIndex = get().queue.findIndex((track) => track.video_id === song.video_id)
        if (existingIndex >= 0) {
          get().jumpToIndex(existingIndex)
          return
        }
        const track = createTrack(song)
        const newIndex = get().queue.length
        audio.pause()
        set((s) => ({ queue: [...s.queue, track], currentIndex: newIndex, isPlaying: false, currentTime: 0 }))
        applyPalette(track.palette)
        
        // Check cache first
        const cachedBlob = await getCachedAudio(song.video_id)
        if (cachedBlob) {
          const blobUrl = URL.createObjectURL(cachedBlob)
          set((s) => ({ queue: s.queue.map((t) => t.tempId === track.tempId ? { ...t, blobUrl } : t) }))
          track.blobUrl = blobUrl
        } else {
          // Fire and forget caching
          cacheAudio(song.video_id, track.audioUrl!).catch(console.error)
        }
        
        const srcToPlay = track.blobUrl || track.audioUrl!
        if (!isSameSrc(audio.src, srcToPlay)) audio.src = srcToPlay
        audio.play().catch(console.error)
        set({ isPlaying: true })

        try {
          // Record history in the background
          const resp = await startPlay(song)
          set((s) => ({ queue: s.queue.map((t) => (t.tempId === track.tempId ? { ...t, playId: resp.id } : t)) }))
        } catch (err) {
          console.error("Failed to record play history", err)
        }
      },

      addToQueue: async (song) => {
        const track = createTrack(song)
        set((s) => ({ queue: [...s.queue, track] }))
        // If nothing is playing, play this song
        if (get().queue.length === 1) {
          get().jumpToIndex(0)
        }
        
        try {
          // Record history in the background (we could delay this until playback actually starts)
          const resp = await startPlay(song)
          set((s) => ({ queue: s.queue.map((t) => (t.tempId === track.tempId ? { ...t, playId: resp.id } : t)) }))
        } catch (err) {
          console.error("Failed to record play history", err)
        }
      },

      insertNext: async (song) => {
        const track = createTrack(song)
        set((s) => {
          if (s.queue.length === 0) {
            return { queue: [track] }
          }
          const queue = [...s.queue]
          const targetIndex = s.currentIndex >= 0 ? s.currentIndex + 1 : 0
          queue.splice(targetIndex, 0, track)
          return { queue }
        })

        if (get().queue.length === 1) {
          get().jumpToIndex(0)
        }

        try {
          const resp = await startPlay(song)
          set((s) => ({ queue: s.queue.map((t) => (t.tempId === track.tempId ? { ...t, playId: resp.id } : t)) }))
        } catch (err) {
          console.error("Failed to record play history", err)
        }
      },

      jumpToIndex: (i) => {
        const { queue, currentIndex } = get()
        const track = queue[i]
        if (!track) return
        if (i === currentIndex) {
          if (track.status === 'ready' && audio.paused) audio.play().catch(console.error)
          return
        }
        audio.pause()
        audio.currentTime = 0
        set({ currentIndex: i, isPlaying: false, currentTime: 0 })
        if (track.status === 'ready' && track.audioUrl) {
          const tryPlay = async () => {
            applyPalette(track.palette)
            if (!track.blobUrl) {
              const cachedBlob = await getCachedAudio(track.video_id)
              if (cachedBlob) {
                const blobUrl = URL.createObjectURL(cachedBlob)
                set((s) => ({ queue: s.queue.map((t) => t.tempId === track.tempId ? { ...t, blobUrl } : t) }))
                track.blobUrl = blobUrl
              } else {
                cacheAudio(track.video_id, track.audioUrl!).catch(console.error)
              }
            }
            const srcToPlay = track.blobUrl || track.audioUrl!
            if (!isSameSrc(audio.src, srcToPlay)) audio.src = srcToPlay
            audio.play().catch(console.error)
            set({ isPlaying: true })
          }
          tryPlay()
        }
      },

      playNext: () => {
        const { queue, currentIndex, shuffle } = get()
        if (queue.length === 0) return
        get().jumpToIndex(shuffle ? Math.floor(Math.random() * queue.length) : (currentIndex + 1) % queue.length)
      },

      playPrev: () => {
        const { currentTime, currentIndex, queue } = get()
        if (queue.length === 0) return
        if (currentTime > 3) {
          audio.currentTime = 0
          set({ currentTime: 0 })
          return
        }
        get().jumpToIndex((currentIndex - 1 + queue.length) % queue.length)
      },

      togglePlayPause: async () => {
        const { isPlaying, queue, currentIndex } = get()
        const track = queue[currentIndex]
        if (!track || track.status !== 'ready' || !track.audioUrl) return
        if (isPlaying) {
          audio.pause()
          return
        }
        
        try {
          if (!track.blobUrl) {
            const cachedBlob = await getCachedAudio(track.video_id)
            if (cachedBlob) {
              const blobUrl = URL.createObjectURL(cachedBlob)
              set((s) => ({ queue: s.queue.map((t) => t.tempId === track.tempId ? { ...t, blobUrl } : t) }))
              track.blobUrl = blobUrl
            }
          }
        } catch (e) {
          console.error("Failed to check cache:", e)
        }

        const srcToPlay = track.blobUrl || track.audioUrl!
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
      toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
      cycleRepeat: () => set((s) => ({ repeat: s.repeat === 'none' ? 'all' : s.repeat === 'all' ? 'one' : 'none' })),

      removeFromQueue: (i) => {
        const { queue, currentIndex } = get()
        const newQueue = queue.filter((_, idx) => idx !== i)
        let newIndex = currentIndex
        if (i < currentIndex) newIndex -= 1
        else if (i === currentIndex) {
          audio.pause()
          newIndex = Math.min(currentIndex, newQueue.length - 1)
        }
        set({ queue: newQueue, currentIndex: newIndex })
      },

      moveQueueItem: (from, to) => {
        set((s) => {
          if (from === to || from < 0 || to < 0 || from >= s.queue.length || to >= s.queue.length) return {}
          const queue = [...s.queue]
          const [item] = queue.splice(from, 1)
          queue.splice(to, 0, item)
          let currentIndex = s.currentIndex
          if (s.currentIndex === from) currentIndex = to
          else if (from < s.currentIndex && to >= s.currentIndex) currentIndex -= 1
          else if (from > s.currentIndex && to <= s.currentIndex) currentIndex += 1
          return { queue, currentIndex }
        })
      },

      toggleQueue: () => set((s) => ({ isQueueOpen: !s.isQueueOpen })),
      clearQueue: () => {
        audio.pause()
        set({ queue: [], currentIndex: -1, isPlaying: false, currentTime: 0 })
      },
      openFullPlayer: () => set({ isFullPlayerOpen: true }),
      closeFullPlayer: () => set({ isFullPlayerOpen: false }),
    }),
    {
      name: 'musichub-player',
      partialize: (s) => ({
        queue: s.queue.map(t => ({ ...t, blobUrl: null })),
        currentIndex: s.currentIndex,
        volume: s.volume,
        isMuted: s.isMuted,
        shuffle: s.shuffle,
        repeat: s.repeat,
      }),
    }
  )
)
