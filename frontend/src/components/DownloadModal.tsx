import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, Loader2, X } from 'lucide-react'
import { useDownloadStore } from '@/stores/downloadStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useToastStore } from '@/stores/toastStore'
import type { DownloadFormat } from '@/types'
import { formatDuration } from '@/utils/format'
import { getProxyImageUrl } from '@/utils/image'

export function DownloadModal() {
  const { isModalOpen, selectedSong, closeModal, startDownload } = useDownloadStore()
  const { defaultFormat, setDefaultFormat } = useLibraryStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const [format, setFormat] = useState<DownloadFormat>(defaultFormat)
  const [isStarting, setIsStarting] = useState(false)

  const handleDownload = async () => {
    if (!selectedSong) return
    setIsStarting(true)
    try {
      await startDownload({
        video_id: selectedSong.video_id,
        title: selectedSong.title,
        channel: selectedSong.channel,
        thumbnail_url: selectedSong.thumbnail_url,
        duration: selectedSong.duration,
        format,
      })
      pushToast('success', `Started ${format.toUpperCase()} download.`)
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to start download.')
    } finally {
      setIsStarting(false)
    }
  }

  return (
    <AnimatePresence>
      {isModalOpen && selectedSong && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={closeModal}
            className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-md"
          />

          <motion.div
            key="modal"
            initial={{ opacity: 0, scale: 0.97, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 4 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="fixed left-1/2 top-1/2 z-[100] w-[calc(100vw-32px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-glass-border bg-bg-sheet/95 backdrop-blur-2xl shadow-float"
            role="dialog"
            aria-modal="true"
            aria-label="Download song"
          >
            <div className="flex items-start gap-3.5 border-b border-glass-border p-5">
              <img
                src={getProxyImageUrl(selectedSong.thumbnail_url)}
                alt=""
                className="h-14 w-14 flex-shrink-0 rounded-xl border border-glass-border bg-black/40 object-cover"
                onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
              />
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="line-clamp-2 text-sm font-bold text-text-primary leading-snug">
                  {selectedSong.title}
                </p>
                <p className="mt-1 truncate text-xs text-text-tertiary">
                  {selectedSong.channel} &middot; {formatDuration(selectedSong.duration)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close download dialog"
                className="rounded-full p-1.5 text-text-tertiary hover:bg-white/10 hover:text-text-primary transition-colors focus:outline-none"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-text-tertiary">
                Audio Format
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(['mp3', 'm4a'] as DownloadFormat[]).map((f) => (
                  <button
                    key={f}
                    id={`format-${f}`}
                    type="button"
                    onClick={() => {
                      setFormat(f)
                      setDefaultFormat(f)
                    }}
                    aria-pressed={format === f}
                    className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all btn-press focus:outline-none ${
                      format === f
                        ? 'border-accent/40 bg-accent/15 text-text-primary shadow-accent-glow'
                        : 'border-glass-border bg-white/[0.04] text-text-secondary hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className={`text-sm font-extrabold uppercase ${format === f ? 'text-accent' : 'text-text-primary'}`}>
                      {f}
                    </span>
                    <span className="mt-1 text-xs text-text-tertiary">
                      {f === 'mp3' ? '320 kbps High Quality' : 'AAC Original Stream'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                id="start-download-btn"
                type="button"
                onClick={handleDownload}
                disabled={isStarting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-accent-ink text-sm font-extrabold shadow-accent-glow transition-all btn-press hover:scale-[1.02] focus:outline-none disabled:opacity-60"
              >
                {isStarting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Starting...
                  </>
                ) : (
                  <>
                    <Download className="h-5 w-5" />
                    Download {format.toUpperCase()}
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

