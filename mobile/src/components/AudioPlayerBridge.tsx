/**
 * AudioPlayerBridge — mounts once at the app root.
 *
 * expo-audio requires hooks to be called inside React components, but our
 * Zustand store is outside React. This bridge:
 *  1. Configures AudioMode for foreground/background playback & Android audio focus
 *  2. Creates the AudioPlayer instance via useAudioPlayer
 *  3. Registers it with the store's module-level _playerRef
 *  4. Forwards player events (time, play/pause, end) back into the store
 */
import { useEffect, useRef } from 'react'
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio'
import { setPlayerRef, usePlayerStore } from '../stores/playerStore'
import { resolveAudioSource } from '../utils/youtubeClient'
import { getCachedAudioUri } from '../utils/audioCache'

export function AudioPlayerBridge() {
  const player = useAudioPlayer(null, { updateInterval: 250 })
  const status = useAudioPlayerStatus(player)
  const setCurrentTime = usePlayerStore((s) => s._setCurrentTime)
  const setIsPlaying = usePlayerStore((s) => s._setIsPlaying)
  const onTrackEnded = usePlayerStore((s) => s._onTrackEnded)
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)
  const lastStateLog = useRef('')
  const handledFinishRef = useRef(false)

  // Configure audio session for music playback (Android audio focus & silent mode)
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch((e) => console.warn('[AUDIO] Failed to set audio mode:', e))
  }, [])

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
      ;(async () => {
        const cachedUri = await getCachedAudioUri(track.video_id)
        const source = cachedUri ? { uri: cachedUri } : await resolveAudioSource(track.video_id)
        player.replace(source)
        if (currentTime > 0) {
          player.seekTo(currentTime)
        }
      })().catch(console.warn)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Forward status to store & ensure playback starts once source finishes loading
  useEffect(() => {
    if (!status) return

    const summary = `${status.playbackState}|loaded=${status.isLoaded}|buf=${status.isBuffering}|play=${status.playing}|why=${status.reasonForWaitingToPlay}`
    if (summary !== lastStateLog.current) {
      lastStateLog.current = summary
      console.log(`[AUDIO STATUS] ${summary}`)
    }

    setCurrentTime(status.currentTime ?? 0)

    const storeWantsPlay = usePlayerStore.getState().isPlaying
    if (status.isLoaded && !status.playing && !status.isBuffering && !status.didJustFinish) {
      if (storeWantsPlay) {
        try {
          player.play()
        } catch {}
      }
    }

    if (status.didJustFinish) {
      if (!handledFinishRef.current) {
        handledFinishRef.current = true
        onTrackEnded()
      }
    } else {
      handledFinishRef.current = false
    }
  }, [status, player, setCurrentTime, setIsPlaying, onTrackEnded])

  return null // renders nothing
}
