import { apiClient } from './client'

export interface PlayRequest {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
}

export interface PlayStatusResponse {
  id: string
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  session_date: string
  status: string
  progress: number
  error_message: string | null
  created_at: string | null
}

import { addPlayHistoryItem } from './history'

export async function startPlay(request: PlayRequest): Promise<PlayStatusResponse> {
  await addPlayHistoryItem(request)
  return {
    id: crypto.randomUUID(),
    video_id: request.video_id,
    title: request.title,
    channel: request.channel,
    thumbnail_url: request.thumbnail_url,
    duration: request.duration,
    session_date: new Date().toISOString(),
    status: 'playing',
    progress: 0,
    error_message: null,
    created_at: new Date().toISOString()
  }
}

export function getProxyStreamUrl(videoId: string): string {
  return `/api/v1/player/stream/${videoId}`
}

export async function getLyrics(videoId: string, title: string = '', artist: string = ''): Promise<{ lyrics: string | null; synced: any[] | null }> {
  const { data } = await apiClient.get<{ lyrics: string | null; synced: any[] | null }>(`/player/lyrics/${videoId}`, {
    params: { title, artist }
  })
  return data
}

