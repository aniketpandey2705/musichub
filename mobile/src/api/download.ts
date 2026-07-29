import { apiClient } from './client'
import type { Download, DownloadRequest } from '../types'

export const downloadApi = {
  start: (req: DownloadRequest) =>
    apiClient.post<Download>('/download', req).then((r) => r.data),

  getStatus: (id: string) =>
    apiClient.get<Download>(`/download/${id}/status`).then((r) => r.data),

  cancel: (id: string) =>
    apiClient.delete(`/download/${id}`).then((r) => r.data),

  /** Returns the direct URL to download the completed file to device storage */
  getFileUrl: (id: string): string => {
    const base = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000'
    return `${base}/api/v1/download/${id}/file`
  },
}
