import { apiClient } from './client'

export interface PlayRequest {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
}

const BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000'

export function getProxyStreamUrl(video_id: string): string {
  return `${BASE}/api/v1/player/stream/${video_id}`
}

export const playerApi = {
  startPlay: (req: PlayRequest) =>
    apiClient.post('/player', req).then((r) => r.data),

  getLyrics: (video_id: string, title?: string, artist?: string) =>
    apiClient
      .get<{ lyrics: string | null; source: string | null; synced?: boolean }>(
        `/player/lyrics/${video_id}`,
        { params: { title, artist } }
      )
      .then((r) => r.data),
}


