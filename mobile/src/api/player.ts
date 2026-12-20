import { apiClient, getApiOrigin } from './client'

export function getProxyStreamUrl(videoId: string): string {
  return `${getApiOrigin()}/api/v1/player/stream/${videoId}`
}

export const playerApi = {
  startPlay: (song: { video_id: string; title: string; channel: string; thumbnail_url: string; duration: number }) =>
    apiClient.post('/player', song).then((r) => r.data),
  getLyrics: (videoId: string, title?: string, artist?: string) =>
    apiClient
      .get<{ lyrics: string | null; synced?: boolean; source?: string }>(`/player/lyrics/${videoId}`, {
        params: { ...(title ? { title } : {}), ...(artist ? { artist } : {}) },
      })
      .then((r) => r.data),
}
