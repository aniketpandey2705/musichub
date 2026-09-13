import type { HistoryItem, SearchResult } from '@/types'
import { useHistoryStore } from '@/stores/historyStore'

export async function getDownloadHistory(
  limit = 50,
  offset = 0
): Promise<HistoryItem[]> {
  const all = useHistoryStore.getState().downloadHistory
  return all.slice(offset, offset + limit)
}

export async function clearDownloadHistory(): Promise<void> {
  useHistoryStore.getState().clearDownloadHistory()
}

export async function getSearchHistory(limit = 10): Promise<string[]> {
  const all = useHistoryStore.getState().searchHistory
  return all.slice(0, limit)
}

export async function clearSearchHistory(): Promise<void> {
  useHistoryStore.getState().clearSearchHistory()
}

export async function getPlayHistory(limit = 20, offset = 0): Promise<HistoryItem[]> {
  const all = useHistoryStore.getState().playHistory
  return all.slice(offset, offset + limit)
}

export async function clearPlayHistory(): Promise<void> {
  useHistoryStore.getState().clearPlayHistory()
}

// Add these helpers to mimic the old `startPlay` backend logic
export async function addPlayHistoryItem(song: SearchResult): Promise<void> {
  useHistoryStore.getState().addPlay(song)
}
export async function addSearchHistoryItem(query: string): Promise<void> {
  useHistoryStore.getState().addSearch(query)
}
export async function addDownloadHistoryItem(song: SearchResult): Promise<void> {
  useHistoryStore.getState().addDownload(song)
}
