import { apiClient } from './client'

export interface PlayRequest {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
}

export function getProxyStreamUrl(video_id: string): string {
  const base = (apiClient.defaults.baseURL || '').replace(/\/+$/, '')
  return `${base}/player/stream/${video_id}`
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


