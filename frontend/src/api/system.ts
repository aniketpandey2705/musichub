import { apiClient } from './client'

export interface QuotaStatus {
  configured: boolean
  used: number
  limit: number
  cost_per_search: number
  fallback_active: boolean
  date: string
}

export async function getQuotaStatus(): Promise<QuotaStatus> {
  const { data } = await apiClient.get<QuotaStatus>('/system/quota')
  return data
}
