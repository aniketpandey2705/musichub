import { useRef, useEffect, useCallback } from 'react'
import { audio } from '@/stores/playerStore'

/**
 * RAF-based playback time system that bypasses React's render cycle.
 *
 * Instead of updating Zustand state 4x/sec (via `timeupdate`), this hook:
 * 1. Reads `audio.currentTime` directly each animation frame
 * 2. Updates DOM elements via refs (progress bars, time displays)
 * 3. Calls optional subscriber callbacks (lyrics sync) only when values change
 * 4. Never triggers React re-renders for visual progress
 *
 * A single RAF loop is maintained — properly cancelled on unmount or
 * when `isPlaying` changes to false.
 */

/** Shared time ref that any component can read without subscribing */
export const playbackTimeRef = { current: 0 }
export const playbackDurationRef = { current: 0 }

type TimeSubscriber = (currentTime: number, duration: number) => void

const subscribers = new Set<TimeSubscriber>()
let rafId: number | null = null
let isLoopRunning = false

function tick() {
  const time = audio.currentTime
  const duration = audio.duration || 0

  playbackTimeRef.current = time
  playbackDurationRef.current = duration

  // Notify all subscribers (lyrics sync, progress bars, etc.)
  for (const sub of subscribers) {
    sub(time, duration)
  }

  if (isLoopRunning) {
    rafId = requestAnimationFrame(tick)
  }
}

function startLoop() {
  if (isLoopRunning) return
  isLoopRunning = true
  rafId = requestAnimationFrame(tick)
}

function stopLoop() {
  isLoopRunning = false
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

/**
 * Subscribe to playback time updates outside of React.
 * Returns an unsubscribe function.
 */
export function subscribeToPlaybackTime(callback: TimeSubscriber): () => void {
  subscribers.add(callback)
  return () => { subscribers.delete(callback) }
}

function syncOnceFromAudio() {
  const time = audio.currentTime || 0
  const duration = audio.duration || 0
  playbackTimeRef.current = time
  playbackDurationRef.current = duration
  for (const sub of subscribers) {
    sub(time, duration)
  }
}

// Listen to audio play/pause to start/stop the RAF loop
// This runs once at module init and stays forever (singleton audio element)
audio.addEventListener('play', startLoop)
audio.addEventListener('playing', startLoop)
audio.addEventListener('pause', stopLoop)
audio.addEventListener('ended', stopLoop)
audio.addEventListener('timeupdate', syncOnceFromAudio)
audio.addEventListener('seeked', syncOnceFromAudio)
audio.addEventListener('loadedmetadata', syncOnceFromAudio)
audio.addEventListener('emptied', syncOnceFromAudio)

/**
 * Hook: Attaches RAF-driven progress updates to DOM refs.
 *
 * @param progressRef - ref to the progress fill element (updated via scaleX transform)
 * @param timeRef - ref to the current time text element
 * @param durationRef - ref to the duration text element
 * @param thumbRef - ref to the scrubber thumb element
 * @param max - track duration in seconds
 */
export function usePlaybackProgress(
  progressRef: React.RefObject<HTMLDivElement | null>,
  timeRef: React.RefObject<HTMLSpanElement | null>,
  durationRef: React.RefObject<HTMLSpanElement | null>,
  thumbRef: React.RefObject<HTMLDivElement | null>,
  max: number,
) {
  const maxRef = useRef(max)
  maxRef.current = max

  useEffect(() => {
    const update = (currentTime: number) => {
      const m = maxRef.current
      const pct = m > 0 ? Math.min(1, Math.max(0, currentTime / m)) : 0

      // Update progress bar via compositor-friendly transform
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${pct})`
      }

      // Update thumb position
      if (thumbRef.current) {
        thumbRef.current.style.left = `${pct * 100}%`
      }

      // Update time display text (only when the second changes)
      if (timeRef.current) {
        const floored = Math.floor(currentTime)
        const prev = timeRef.current.dataset.sec
        if (prev !== String(floored)) {
          timeRef.current.dataset.sec = String(floored)
          timeRef.current.textContent = formatDurationFast(floored)
        }
      }
    }

    const unsub = subscribeToPlaybackTime(update)
    return unsub
  }, [progressRef, timeRef, durationRef, thumbRef])

  // Also do an initial sync
  useEffect(() => {
    if (durationRef.current && max > 0) {
      durationRef.current.textContent = formatDurationFast(Math.floor(max))
    }
  }, [max, durationRef])
}

/**
 * Hook: Subscribe to active lyrics line index changes.
 * Only calls setState when the active line actually changes.
 */
export function useLyricsSync(
  syncedLines: { time: number; text: string }[],
  onActiveLineChange: (index: number) => void,
  offsetSeconds: number = 0,
) {
  const linesRef = useRef(syncedLines)
  linesRef.current = syncedLines

  const offsetRef = useRef(offsetSeconds)
  offsetRef.current = offsetSeconds

  const prevIndexRef = useRef(-1)
  const callbackRef = useRef(onActiveLineChange)
  callbackRef.current = onActiveLineChange

  useEffect(() => {
    if (syncedLines.length === 0) return

    const update = (currentTime: number) => {
      const lines = linesRef.current
      if (lines.length === 0) return

      const effectiveTime = currentTime - offsetRef.current

      let active = 0
      for (let i = 0; i < lines.length; i++) {
        if (effectiveTime >= lines[i].time) {
          active = i
        } else {
          break
        }
      }

      if (active !== prevIndexRef.current) {
        prevIndexRef.current = active
        callbackRef.current(active)
      }
    }

    const unsub = subscribeToPlaybackTime(update)
    return () => {
      unsub()
      prevIndexRef.current = -1
    }
  }, [syncedLines])

  // Immediate evaluation when offset or lyrics change (use live audio.currentTime so stale ref never leaks from previous track)
  useEffect(() => {
    if (syncedLines.length === 0) return
    const lines = linesRef.current
    if (lines.length === 0) return

    const liveTime = audio.currentTime || 0
    playbackTimeRef.current = liveTime
    const effectiveTime = liveTime - offsetSeconds
    let active = 0
    for (let i = 0; i < lines.length; i++) {
      if (effectiveTime >= lines[i].time) {
        active = i
      } else {
        break
      }
    }

    if (active !== prevIndexRef.current) {
      prevIndexRef.current = active
      callbackRef.current(active)
    }
  }, [offsetSeconds, syncedLines])
}

/** Fast duration formatter — avoids allocations from formatDuration */
function formatDurationFast(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds < 0) return '0:00'
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const sPad = s < 10 ? `0${s}` : `${s}`
  if (h > 0) {
    const mPad = m < 10 ? `0${m}` : `${m}`
    return `${h}:${mPad}:${sPad}`
  }
  return `${m}:${sPad}`
}
