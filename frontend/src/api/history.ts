import { apiClient } from './client'
import type { HistoryItem } from '@/types'

export async function getDownloadHistory(
  limit = 50,
  offset = 0
): Promise<HistoryItem[]> {
  const { data } = await apiClient.get<HistoryItem[]>('/history/downloads', {
    params: { limit, offset }
  })
  return data
}

export async function clearDownloadHistory(): Promise<void> {
  await apiClient.delete('/history/downloads')
}

export async function getSearchHistory(limit = 10): Promise<string[]> {
  const { data } = await apiClient.get<string[]>('/history/searches', {
    params: { limit }
  })
  return data
}

export async function clearSearchHistory(): Promise<void> {
  await apiClient.delete('/history/searches')
}

export async function getPlayHistory(limit = 20, offset = 0): Promise<HistoryItem[]> {
  const { data } = await apiClient.get<any[]>('/history/plays', {
    params: { limit, offset }
  })
  return data.map((item) => ({
    ...item,
    created_at: item.played_at,
    status: 'done',
    format: 'stream'
  }))
}

export async function clearPlayHistory(): Promise<void> {
  await apiClient.delete('/history/plays')
}
