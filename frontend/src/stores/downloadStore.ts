import { create } from 'zustand'
import type { Download, DownloadRequest } from '@/types'
import {
  cancelDownload as apiCancel,
  getDownloadStreamUrl,
  startDownload as apiStart,
} from '@/api/download'
import { addDownloadHistoryItem } from '@/api/history'

type SongMeta = {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
}

interface DownloadStore {
  activeDownloads: Map<string, Download>
  selectedSong: SongMeta | null
  isModalOpen: boolean
  openModal: (song: SongMeta) => void
  closeModal: () => void
  startDownload: (req: DownloadRequest) => Promise<string>
  cancelDownload: (id: string) => Promise<void>
  removeDownload: (id: string) => void
}

export const useDownloadStore = create<DownloadStore>((set, get) => ({
  activeDownloads: new Map(),
  selectedSong: null,
  isModalOpen: false,

  openModal: (song) => set({ selectedSong: song, isModalOpen: true }),
  closeModal: () => set({ isModalOpen: false, selectedSong: null }),

  startDownload: async (req) => {
    if (window.electronAPI) {
      const mockId = `local-${crypto.randomUUID()}`
      const mockDl: Download = {
        id: mockId,
        video_id: req.video_id,
        title: req.title,
        channel: req.channel,
        thumbnail_url: req.thumbnail_url,
        format: req.format,
        status: 'downloading',
        progress: 0,
        error_message: null,
        created_at: new Date().toISOString(),
        duration: 0,
        speed: null,
        eta: null,
        file_size: null,
        completed_at: null,
      }
      set((s) => ({
        activeDownloads: new Map(s.activeDownloads).set(mockId, mockDl),
        isModalOpen: false,
        selectedSong: null,
      }))
      
      window.electronAPI.downloadAudio(req.video_id, req.title).then((res) => {
        set((s) => {
          const m = new Map(s.activeDownloads)
          const d = m.get(mockId)
          if (d) {
            m.set(mockId, {
              ...d,
              status: res.success ? 'done' : 'error',
              error_message: res.error || null,
              progress: res.success ? 100 : d.progress
            })
            if (res.success) {
              addDownloadHistoryItem({
                video_id: req.video_id,
                title: req.title,
                channel: req.channel,
                thumbnail_url: req.thumbnail_url,
                duration: d.duration
              }).catch(console.error)
            }
          }
          return { activeDownloads: m }
        })
      })
      
      return mockId
    }

    const dl = await apiStart(req)
    set((s) => ({
      activeDownloads: new Map(s.activeDownloads).set(dl.id, dl),
      isModalOpen: false,
      selectedSong: null,
    }))
    streamDownload(dl.id, set)
    return dl.id
  },

  cancelDownload: async (id) => {
    await apiCancel(id)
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
}))

function streamDownload(
  id: string,
  set: (fn: (s: DownloadStore) => Partial<DownloadStore>) => void
): void {
  const source = new EventSource(getDownloadStreamUrl(id))
  source.onmessage = (event) => {
    try {
      const status = JSON.parse(event.data) as Download
      set((s) => ({
        activeDownloads: new Map(s.activeDownloads).set(id, status),
      }))
      if (['done', 'error', 'cancelled'].includes(status.status)) {
        source.close()
      }
    } catch {
      source.close()
    }
  }
  source.onerror = () => source.close()
}
