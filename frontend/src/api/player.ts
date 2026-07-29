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

export async function startPlay(request: PlayRequest): Promise<PlayStatusResponse> {
  const { data } = await apiClient.post<PlayStatusResponse>('/player', request)
  return data
}

export function getProxyStreamUrl(videoId: string): string {
  return `/api/v1/player/stream/${videoId}`
}
