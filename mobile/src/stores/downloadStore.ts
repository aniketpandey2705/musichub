import { create } from 'zustand'
import { downloadApi } from '../api/download'
import type { Download, DownloadRequest } from '../types'

interface DownloadStore {
  activeDownloads: Map<string, Download>
  startDownload: (req: DownloadRequest) => Promise<string>
  cancelDownload: (id: string) => Promise<void>
  removeDownload: (id: string) => void
  updateDownload: (id: string, data: Download) => void
}

export const useDownloadStore = create<DownloadStore>((set, get) => ({
  activeDownloads: new Map(),

  startDownload: async (req) => {
    const dl = await downloadApi.start(req)
    set((s) => ({
      activeDownloads: new Map(s.activeDownloads).set(dl.id, dl),
    }))
    // Poll for progress since React Native doesn't have EventSource natively
    pollProgress(dl.id, set)
    return dl.id
  },

  cancelDownload: async (id) => {
    await downloadApi.cancel(id)
    set((s) => {
      const m = new Map(s.activeDownloads)
      const d = m.get(id)
      if (d) m.set(id, { ...d, status: 'cancelled' })
      return { activeDownloads: m }
    })
  },

  removeDownload: (id) => {
    set((s) => {
      const m = new Map(s.activeDownloads)
      m.delete(id)
      return { activeDownloads: m }
    })
  },

  updateDownload: (id, data) => {
    set((s) => ({
      activeDownloads: new Map(s.activeDownloads).set(id, data),
    }))
  },
}))

/** Poll the download status endpoint every 500 ms until terminal state. */
async function pollProgress(
  id: string,
  set: (fn: (s: DownloadStore) => Partial<DownloadStore>) => void
) {
  const TERMINAL = ['done', 'error', 'cancelled']
  while (true) {
    try {
      const status = await downloadApi.getStatus(id)
      set((s) => ({
        activeDownloads: new Map(s.activeDownloads).set(id, status),
      }))
      if (TERMINAL.includes(status.status)) break
    } catch {
      break
    }
    await new Promise((r) => setTimeout(r, 500))
  }
}
