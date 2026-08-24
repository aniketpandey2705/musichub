/**
 * Player store — React Native version using expo-audio (SDK 57).
 *
 * Architecture mirrors the web app's playerStore, adapted for expo-audio's
 * imperative API. The AudioPlayer instance is a module singleton (created once).
 *
 * Lock-screen controls: Expo Go does not support full native media sessions
 * without a custom dev client. Basic in-app playback is fully functional.
 * Full lock-screen controls are a follow-up requiring a custom build.
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useAudioPlayer, AudioPlayer, useAudioPlayerStatus } from 'expo-audio'
import { getProxyStreamUrl, playerApi } from '../api/player'
import { getCachedAudioUri, cacheAudioFile } from '../utils/audioCache'
import { extractArtworkColor } from '../utils/artworkColor'

export type RepeatMode = 'none' | 'one' | 'all'
export type TrackStatus = 'loading' | 'ready' | 'error'

export interface Track {
  tempId: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  audioUrl: string
  palette?: any
}

interface PlayerState {
  queue: Track[]
  currentIndex: number
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  isMuted: boolean
  shuffle: boolean
  repeat: RepeatMode
  isFullPlayerOpen: boolean
  isQueueVisible: boolean

  // Actions
  playTrack: (song: Omit<Track, 'tempId' | 'audioUrl'>) => Promise<void>
  addToQueue: (song: Omit<Track, 'tempId' | 'audioUrl'>) => Promise<void>
  insertNext: (song: Omit<Track, 'tempId' | 'audioUrl'>) => Promise<void>
  jumpToIndex: (i: number) => Promise<void>
  playNext: () => void
  playPrev: () => void
  togglePlayPause: () => void
  seek: (t: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  removeFromQueue: (i: number) => Promise<void>
  moveQueueItem: (from: number, to: number) => void
  clearQueue: () => void
  openFullPlayer: () => void
  closeFullPlayer: () => void
  toggleQueueVisible: () => void
  // Internal setters driven by the audio player hook
  _setCurrentTime: (t: number) => void
  _setIsPlaying: (v: boolean) => void
  _onTrackEnded: () => void
  pause: () => void
}

// Module-level reference to the player instance — set by the hook bridge component
let _playerRef: AudioPlayer | null = null

export function setPlayerRef(player: AudioPlayer) {
  _playerRef = player
}

function makeTrack(song: Omit<Track, 'tempId' | 'audioUrl'>): Track {
  return {
    ...song,
    tempId: `${Date.now()}-${Math.random()}`,
    audioUrl: getProxyStreamUrl(song.video_id),
  }
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      queue: [],
      currentIndex: -1,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 0.8,
      isMuted: false,
      shuffle: false,
      repeat: 'none',
      isFullPlayerOpen: false,
      isQueueVisible: false,

      _setCurrentTime: (t) => set({ currentTime: t }),
      _setIsPlaying: (v) => set({ isPlaying: v }),

      _onTrackEnded: async () => {
        const { queue, currentIndex, repeat, shuffle } = get()
        if (repeat === 'one' && currentIndex >= 0) {
          const track = queue[currentIndex]
          if (track && _playerRef) {
            const cachedUri = await getCachedAudioUri(track.video_id)
            set({ currentTime: 0, isPlaying: true })
            _playerRef.replace({ uri: cachedUri || track.audioUrl })
            _playerRef.play()
          }
          return
        }
        if (shuffle && queue.length > 1) {
          const candidates = queue.map((_, i) => i).filter((i) => i !== currentIndex)
          const next = candidates[Math.floor(Math.random() * candidates.length)]
          get().jumpToIndex(next)
          return
        }
        const next = currentIndex + 1
        if (next < queue.length) {
          get().jumpToIndex(next)
        } else if (repeat === 'all' && queue.length > 0) {
          get().jumpToIndex(0)
        } else {
          set({ isPlaying: false })
        }
      },


      playTrack: async (song) => {
        const freshAudioUrl = getProxyStreamUrl(song.video_id)
        const existing = get().queue.findIndex((t) => t.video_id === song.video_id)
        if (existing >= 0) {
          set((s) => {
            const newQueue = [...s.queue]
            newQueue[existing] = { ...newQueue[existing], audioUrl: freshAudioUrl }
            return { queue: newQueue }
          })
          await get().jumpToIndex(existing, true)
          return
        }
        const track = makeTrack(song)
        const cachedUri = await getCachedAudioUri(song.video_id)

        set((s) => ({ queue: [...s.queue, track], currentIndex: s.queue.length, currentTime: 0, isPlaying: true }))
        if (_playerRef) {
          _playerRef.replace({ uri: cachedUri || track.audioUrl })
          _playerRef.play()
        }

        // Extract artwork color and update palette on the track (background)
        extractArtworkColor(song.thumbnail_url).then((palette) => {
          set((s) => {
            const idx = s.queue.findIndex((t) => t.video_id === song.video_id)
            if (idx < 0) return {}
            const newQueue = [...s.queue]
            newQueue[idx] = { ...newQueue[idx], palette }
            return { queue: newQueue }
          })
        }).catch(() => {})

        // Cache the audio file in the background
        cacheAudioFile(song.video_id, track.audioUrl).catch(console.warn)
        // Record history in background
        playerApi.startPlay({
          video_id: song.video_id,
          title: song.title,
          channel: song.channel,
          thumbnail_url: song.thumbnail_url,
          duration: song.duration,
        }).catch(console.warn)
      },

      addToQueue: async (song) => {
        const track = makeTrack(song)
        if (get().currentIndex < 0) {
          const cachedUri = await getCachedAudioUri(song.video_id)
          set((s) => ({ queue: [...s.queue, track], currentIndex: 0, isPlaying: true }))
          if (_playerRef) {
            _playerRef.replace({ uri: cachedUri || track.audioUrl })
            _playerRef.play()
          }
        } else {
          set((s) => ({ queue: [...s.queue, track] }))
          cacheAudioFile(song.video_id, track.audioUrl).catch(console.warn)
        }
      },

      insertNext: async (song) => {
        const track = makeTrack(song)
        if (get().queue.length === 0) {
          const cachedUri = await getCachedAudioUri(song.video_id)
          set(() => ({ queue: [track], currentIndex: 0, isPlaying: true, currentTime: 0 }))
          if (_playerRef) {
            _playerRef.replace({ uri: cachedUri || track.audioUrl })
            _playerRef.play()
          }
        } else {
          set((s) => {
            const queue = [...s.queue]
            const targetIndex = s.currentIndex >= 0 ? s.currentIndex + 1 : 0
            queue.splice(targetIndex, 0, track)
            return { queue }
          })
          cacheAudioFile(song.video_id, track.audioUrl).catch(console.warn)
        }
      },

      jumpToIndex: async (i, forceReload = false) => {
        const { queue, currentIndex } = get()
        const track = queue[i]
        if (!track) return
        if (i === currentIndex && !forceReload) {
          if (_playerRef?.playing === false) _playerRef.play()
          return
        }
        const freshAudioUrl = getProxyStreamUrl(track.video_id)
        const cachedUri = await getCachedAudioUri(track.video_id)
        set({ currentIndex: i, currentTime: 0, isPlaying: true })
        if (_playerRef) {
          _playerRef.replace({ uri: cachedUri || freshAudioUrl || track.audioUrl })
          _playerRef.play()
        }
      },

      playNext: async () => {
        const { queue, currentIndex, shuffle, repeat } = get()
        if (!queue.length) return
        if (repeat === 'one' && currentIndex >= 0) {
          const track = queue[currentIndex]
          if (track && _playerRef) {
            const cachedUri = await getCachedAudioUri(track.video_id)
            set({ currentTime: 0, isPlaying: true })
            _playerRef.replace({ uri: cachedUri || track.audioUrl })
            _playerRef.play()
          }
          return
        }
        if (shuffle && queue.length > 1) {
          const candidates = queue.map((_, i) => i).filter((i) => i !== currentIndex)
          const next = candidates[Math.floor(Math.random() * candidates.length)]
          get().jumpToIndex(next)
          return
        }
        const next = (currentIndex + 1) % queue.length
        get().jumpToIndex(next)
      },


      playPrev: () => {
        const { currentTime, currentIndex, queue } = get()
        if (!queue.length) return
        if (currentTime > 3) {
          _playerRef?.seekTo(0)
          set({ currentTime: 0 })
          return
        }
        get().jumpToIndex((currentIndex - 1 + queue.length) % queue.length)
      },

      togglePlayPause: () => {
        const { isPlaying, queue, currentIndex } = get()
        const track = queue[currentIndex]
        if (!track) return
        if (isPlaying) {
          _playerRef?.pause()
        } else {
          _playerRef?.play()
        }
      },

      seek: (t) => {
        _playerRef?.seekTo(t)
        set({ currentTime: t })
      },

      setVolume: (v) => {
        const clamped = Math.max(0, Math.min(1, v))
        if (_playerRef) _playerRef.volume = clamped
        set({ volume: clamped, isMuted: clamped === 0 })
      },

      toggleMute: () => {
        const { isMuted } = get()
        if (_playerRef) _playerRef.muted = !isMuted
        set({ isMuted: !isMuted })
      },

      toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),

      cycleRepeat: () =>
        set((s) => ({
          repeat:
            s.repeat === 'none' ? 'all' : s.repeat === 'all' ? 'one' : 'none',
        })),

      removeFromQueue: async (i) => {
        const { queue, currentIndex } = get()
        const newQueue = queue.filter((_, idx) => idx !== i)
        let newIndex = currentIndex
        if (i < currentIndex) {
          newIndex -= 1
        } else if (i === currentIndex) {
          _playerRef?.pause()
          newIndex = Math.min(currentIndex, newQueue.length - 1)
          if (newIndex >= 0 && newQueue[newIndex]) {
            const next = newQueue[newIndex]
            const cachedUri = await getCachedAudioUri(next.video_id)
            set({ queue: newQueue, currentIndex: newIndex })
            if (_playerRef) {
              _playerRef.replace({ uri: cachedUri || next.audioUrl })
              _playerRef.play()
            }
            return
          }
        }
        set({ queue: newQueue, currentIndex: newIndex })
      },

      moveQueueItem: (from, to) => {
        set((s) => {
          if (
            from === to || from < 0 || to < 0 ||
            from >= s.queue.length || to >= s.queue.length
          ) return {}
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

      clearQueue: () => {
        _playerRef?.pause()
        set({ queue: [], currentIndex: -1, isPlaying: false, currentTime: 0 })
      },

      openFullPlayer: () => set({ isFullPlayerOpen: true }),
      closeFullPlayer: () => set({ isFullPlayerOpen: false }),
      toggleQueueVisible: () => set((s) => ({ isQueueVisible: !s.isQueueVisible })),

      pause: () => {
        _playerRef?.pause()
        set({ isPlaying: false })
      },
    }),
    {
      name: 'musichub-player-mobile',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        queue: s.queue,
        currentIndex: s.currentIndex,
        volume: s.volume,
        isMuted: s.isMuted,
        shuffle: s.shuffle,
        repeat: s.repeat,
      }),
    }
  )
)
