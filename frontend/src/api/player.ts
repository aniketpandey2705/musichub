import { apiClient, baseURL } from './client'

export interface PlayRequest {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  context?: string
  tz_offset_min?: number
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
  play_event_id?: number | null
  created_at: string | null
}

export async function startPlay(request: PlayRequest): Promise<PlayStatusResponse> {
  const { data } = await apiClient.post<PlayStatusResponse>('/player', request)
  return data
}

export async function updatePlayProgress(
  eventId: number,
  payload: { listened_seconds: number; completed?: boolean; skipped?: boolean },
): Promise<void> {
  await apiClient.patch(`/player/events/${eventId}`, payload)
}

export function getProxyStreamUrl(videoId: string): string {
  return `${baseURL}/player/stream/${videoId}`
}

export async function getLyrics(videoId: string, title: string = '', artist: string = ''): Promise<{ lyrics: string | null; synced: any[] | null }> {
  const { data } = await apiClient.get<{ lyrics: string | null; synced: any[] | null }>(`/player/lyrics/${videoId}`, {
    params: { title, artist }
  })
  return data
}

export interface HighlightResponse {
  timestamp: number
  count: number
  is_liked_by_me: boolean
}

export async function getHighlights(videoId: string): Promise<HighlightResponse[]> {
  const { data } = await apiClient.get<HighlightResponse[]>(`/player/${videoId}/highlights`)
  return data
}

export async function addHighlight(videoId: string, timestamp: number): Promise<{ success: boolean }> {
  const { data } = await apiClient.post<{ success: boolean }>(`/player/${videoId}/highlights`, { timestamp })
  return data
}

export async function deleteHighlight(videoId: string, timestamp: number): Promise<{ success: boolean }> {
  const { data } = await apiClient.delete<{ success: boolean }>(`/player/${videoId}/highlights/${timestamp}`)
  return data
}
