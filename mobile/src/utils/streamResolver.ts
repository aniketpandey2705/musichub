import { getProxyStreamUrl } from '../api/player'

const LOCAL_STREAM_KEY = 'audixel_local_stream_url'
export const DEFAULT_LOCAL_STREAM_URL = String(
  (import.meta as any).env?.EXPO_PUBLIC_LOCAL_STREAM_URL ||
    (import.meta as any).env?.VITE_LOCAL_STREAM_URL ||
    ''
).replace(/\/+$/, '')

export function getLocalStreamUrl(): string {
  try {
    const saved = localStorage.getItem(LOCAL_STREAM_KEY)?.trim()
    if (saved) return saved.replace(/\/+$/, '')
  } catch {}
  return DEFAULT_LOCAL_STREAM_URL
}

export function setLocalStreamUrl(url: string): string {
  const cleaned = url.trim().replace(/\/+$/, '')
  try {
    if (cleaned) {
      localStorage.setItem(LOCAL_STREAM_KEY, cleaned)
    } else {
      localStorage.removeItem(LOCAL_STREAM_KEY)
    }
  } catch {}
  return getLocalStreamUrl()
}

export function resolveStreamUrl(videoId: string): string {
  const base = getLocalStreamUrl()
  if (base) return `${base}/stream/${videoId}`
  return getProxyStreamUrl(videoId)
}
