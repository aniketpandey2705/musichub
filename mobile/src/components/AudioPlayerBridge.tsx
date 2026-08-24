/**
 * AudioPlayerBridge — mounts once at the app root.
 *
 * expo-audio requires hooks to be called inside React components, but our
 * Zustand store is outside React. This bridge:
 *  1. Creates the AudioPlayer instance via useAudioPlayer (SDK 57 API)
 *  2. Registers it with the store's module-level _playerRef
 *  3. Forwards player events (time, play/pause, end) back into the store
 *
 * ⚠ Lock-screen controls / background audio require a custom dev client
 *   with expo-audio's native capabilities outside Expo Go.
 *   In-app playback is fully functional in Expo Go.
 */
import { useEffect } from 'react'
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio'
import { setPlayerRef, usePlayerStore } from '../stores/playerStore'
import { getProxyStreamUrl } from '../api/player'

export function AudioPlayerBridge() {
  const player = useAudioPlayer()
  const status = useAudioPlayerStatus(player, 100)
  const setCurrentTime = usePlayerStore((s) => s._setCurrentTime)
  const setIsPlaying = usePlayerStore((s) => s._setIsPlaying)
  const onTrackEnded = usePlayerStore((s) => s._onTrackEnded)
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)

  // Register player instance with store
  useEffect(() => {
    setPlayerRef(player)
  }, [player])

  // Sync volume/mute and initial track from restored persisted state
  useEffect(() => {
    player.volume = volume
    player.muted = isMuted
    
    // Only set initial state on mount, do not auto-play
    const { queue, currentIndex, currentTime } = usePlayerStore.getState()
    if (currentIndex >= 0 && queue[currentIndex]) {
      const track = queue[currentIndex]
      const freshUri = getProxyStreamUrl(track.video_id)
      player.replace({ uri: freshUri })
      if (currentTime > 0) {
        player.seekTo(currentTime)
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Forward status to store
  useEffect(() => {
    if (!status) return
    setCurrentTime(status.currentTime ?? 0)
    setIsPlaying(status.playing ?? false)
    if (status.didJustFinish) {
      onTrackEnded()
    }
  }, [status, setCurrentTime, setIsPlaying, onTrackEnded])

  return null // renders nothing
}
