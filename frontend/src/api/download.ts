import { apiClient } from './client'
import type { Download, DownloadRequest } from '@/types'

export async function startDownload(
  request: DownloadRequest
): Promise<Download> {
  const { data } = await apiClient.post<Download>('/download', request)
  return data
}

export async function getDownloadStatus(id: string): Promise<Download> {
  const { data } = await apiClient.get<Download>(`/download/${id}/status`)
  return data
}

export async function cancelDownload(id: string): Promise<void> {
  await apiClient.delete(`/download/${id}`)
}

export function getFileUrl(id: string): string {
  return `/api/v1/download/${id}/file`
}

export function getDownloadStreamUrl(id: string): string {
  return `/api/v1/download/${id}/stream`
}
