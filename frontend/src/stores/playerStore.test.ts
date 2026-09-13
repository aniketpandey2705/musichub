import { beforeEach, describe, expect, it, vi } from 'vitest'
import { audio, usePlayerStore } from './playerStore'

vi.mock('@/api/player', () => ({
  startPlay: vi.fn(),
  getPlayFileUrl: (id: string) => `/api/v1/player/${id}/file`,
  getPlayStreamUrl: (id: string) => `/api/v1/player/${id}/stream`,
}))

describe('playerStore playback controls', () => {
  beforeEach(() => {
    const track = {
      tempId: 'track-1',
      playId: 'play-1',
      video_id: 'video-1',
      title: 'Track',
      channel: 'Artist',
      thumbnail_url: '',
      duration: 120,
      status: 'ready' as const,
      audioUrl: '/api/v1/player/play-1/file',
      errorMessage: null,
      loadProgress: 100,
    }
    usePlayerStore.setState({
      activeTrack: track,
      context: { type: 'none', id: null, tracks: [track], index: 0 },
      userQueue: [],
      history: [],
      isPlaying: false,
      currentTime: 42,
    })
    Object.defineProperty(audio, 'src', { value: new URL('/api/v1/player/play-1/file', window.location.href).href, writable: true })
    Object.defineProperty(audio, 'currentTime', { value: 42, writable: true })
    vi.spyOn(audio, 'play').mockResolvedValue(undefined)
    vi.spyOn(audio, 'pause').mockImplementation(() => undefined)
  })

  it('resumes the existing audio element without resetting currentTime', async () => {
    await usePlayerStore.getState().togglePlayPause()

    expect(audio.play).toHaveBeenCalledOnce()
    expect(audio.currentTime).toBe(42)
    expect(audio.src).toBe(new URL('/api/v1/player/play-1/file', window.location.href).href)
  })

  it('does not restart when toggling play', async () => {
    await usePlayerStore.getState().togglePlayPause()

    expect(audio.currentTime).toBe(42)
    expect(audio.play).toHaveBeenCalledOnce()
  })
})
