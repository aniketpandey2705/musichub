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
  status: string // pending | downloading | converting | ready | error
  progress: number
  error_message: string | null
  created_at: string
}

export async function startPlay(request: PlayRequest): Promise<PlayStatusResponse> {
  const { data } = await apiClient.post<PlayStatusResponse>('/player', request)
  return data
}

export async function getPlayStatus(id: string): Promise<PlayStatusResponse> {
  const { data } = await apiClient.get<PlayStatusResponse>(`/player/${id}/status`)
  return data
}

export function getPlayFileUrl(id: string): string {
  return `/api/v1/player/${id}/file`
}

export function getPlayStreamUrl(id: string): string {
  return `/api/v1/player/${id}/stream`
}
