/**
 * Simple audio source resolver for mobile.
 *
 * Uses the laptop's local yt-dlp.exe server (overridable in Settings via AsyncStorage,
 * defaulting to EXPO_PUBLIC_LOCAL_STREAM_URL) when configured, falling back to the
 * backend `/player/stream/{video_id}` proxy.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getProxyStreamUrl } from '../api/player'

export const LOCAL_STREAM_URL_KEY = 'audixel_local_stream_url'
export const DEFAULT_LOCAL_STREAM_URL = (
  process.env.EXPO_PUBLIC_LOCAL_STREAM_URL || ''
).replace(/\/+$/, '')

let memoryOverride: string | null | undefined = undefined

export async function getLocalStreamUrl(): Promise<string> {
  if (memoryOverride !== undefined) {
    return memoryOverride ?? DEFAULT_LOCAL_STREAM_URL
  }
  try {
    const saved = await AsyncStorage.getItem(LOCAL_STREAM_URL_KEY)
    if (saved !== null) {
      const cleaned = saved.trim().replace(/\/+$/, '')
      memoryOverride = cleaned
      return cleaned
    }
  } catch {}
  return DEFAULT_LOCAL_STREAM_URL
}

export async function setLocalStreamUrl(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, '')
  memoryOverride = cleaned
  if (cleaned) {
    await AsyncStorage.setItem(LOCAL_STREAM_URL_KEY, cleaned)
  } else {
    await AsyncStorage.removeItem(LOCAL_STREAM_URL_KEY)
    memoryOverride = undefined
  }
  return cleaned || DEFAULT_LOCAL_STREAM_URL
}

export interface ResolvedAudioSource {
  uri: string
  headers?: Record<string, string>
  isHls?: boolean
}

export async function resolveAudioSource(
  videoId: string,
  _forceRefresh = false
): Promise<ResolvedAudioSource> {
  const localBase = await getLocalStreamUrl()
  if (localBase) {
    const uri = `${localBase}/stream/${videoId}`
    console.log(`[YT-LOCAL] Using laptop yt-dlp server: ${uri}`)
    return { uri }
  }

  console.log(`[YT-LOCAL] Falling back to backend proxy for ${videoId}`)
  return { uri: getProxyStreamUrl(videoId) }
}
