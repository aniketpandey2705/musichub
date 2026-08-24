import { apiClient } from './client'

export interface QuotaStatus {
  configured: boolean
  used: number
  limit: number
  cost_per_search: number
  fallback_active: boolean
  date: string
}

export interface YtdlpHealthStatus {
  status: string
  bot_detection: boolean
  reason?: string
}

export async function getQuotaStatus(): Promise<QuotaStatus> {
  const { data } = await apiClient.get<QuotaStatus>('/system/quota')
  return data
}

export async function checkYtdlpHealth(): Promise<YtdlpHealthStatus> {
  const { data } = await apiClient.get<YtdlpHealthStatus>('/system/ytdlp-health')
  return data
}
