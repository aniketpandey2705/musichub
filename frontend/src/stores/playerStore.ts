import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getPlayFileUrl, getPlayStreamUrl, startPlay } from '@/api/player'
import type { PlayRequest } from '@/api/player'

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
  errorMessage: string | null
  loadProgress: number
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
  jumpToIndex: (i: number) => void
  playNext: () => void
  playPrev: () => void
  togglePlayPause: () => void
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
    status: 'loading',
    audioUrl: null,
    errorMessage: null,
    loadProgress: 0,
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
        try {
          const resp = await startPlay(song)
          set((s) => ({ queue: s.queue.map((t) => (t.tempId === track.tempId ? { ...t, playId: resp.id } : t)) }))
          streamPlay(track.tempId, resp.id, set, get)
        } catch (err) {
          set((s) => ({
            queue: s.queue.map((t) =>
              t.tempId === track.tempId ? { ...t, status: 'error', errorMessage: String(err) } : t
            ),
          }))
        }
      },

      addToQueue: async (song) => {
        const track = createTrack(song)
        set((s) => ({ queue: [...s.queue, track] }))
        try {
          const resp = await startPlay(song)
          set((s) => ({ queue: s.queue.map((t) => (t.tempId === track.tempId ? { ...t, playId: resp.id } : t)) }))
          streamPlay(track.tempId, resp.id, set, get)
        } catch (err) {
          set((s) => ({
            queue: s.queue.map((t) =>
              t.tempId === track.tempId ? { ...t, status: 'error', errorMessage: String(err) } : t
            ),
          }))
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
          if (!isSameSrc(audio.src, track.audioUrl)) audio.src = track.audioUrl
          audio.play().catch(console.error)
          set({ isPlaying: true })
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

      togglePlayPause: () => {
        const { isPlaying, queue, currentIndex } = get()
        const track = queue[currentIndex]
        if (!track || track.status !== 'ready' || !track.audioUrl) return
        if (isPlaying) {
          audio.pause()
          return
        }
        if (!audio.src) audio.src = track.audioUrl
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
        queue: s.queue.map((track) => ({
          ...track,
          status: track.status === 'ready' ? 'ready' : 'error',
          errorMessage: track.status === 'ready' ? null : 'Playback preparation was interrupted. Start the track again.',
          loadProgress: track.status === 'ready' ? 100 : track.loadProgress,
        })),
        currentIndex: s.currentIndex,
        volume: s.volume,
        isMuted: s.isMuted,
        shuffle: s.shuffle,
        repeat: s.repeat,
      }),
    }
  )
)

function streamPlay(
  tempId: string,
  playId: string,
  set: (fn: (s: PlayerStore) => Partial<PlayerStore>) => void,
  get: () => PlayerStore
): void {
  const source = new EventSource(getPlayStreamUrl(playId))
  source.onmessage = (event) => {
    try {
      const status = JSON.parse(event.data)
      const isReady = status.status === 'ready'
      const isError = status.status === 'error' || status.status === 'cancelled'
      set((s) => ({
        queue: s.queue.map((t) =>
          t.tempId === tempId
            ? {
                ...t,
                status: isReady ? 'ready' : isError ? 'error' : 'loading',
                loadProgress: status.progress,
                errorMessage: status.error_message ?? null,
                audioUrl: isReady ? getPlayFileUrl(playId) : null,
              }
            : t
        ),
      }))
      if (isReady) {
        source.close()
        const { queue, currentIndex } = get()
        const current = queue[currentIndex]
        if (current?.tempId === tempId) {
          const url = getPlayFileUrl(playId)
          if (!isSameSrc(audio.src, url)) audio.src = url
          audio.play().catch(console.error)
          set(() => ({ isPlaying: true }))
        }
      } else if (isError) {
        source.close()
      }
    } catch {
      source.close()
    }
  }
  source.onerror = () => source.close()
}
