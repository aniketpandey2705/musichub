import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, Loader2, X } from 'lucide-react'
import { useDownloadStore } from '@/stores/downloadStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useToastStore } from '@/stores/toastStore'
import type { DownloadFormat } from '@/types'
import { formatDuration } from '@/utils/format'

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
            className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            key="modal"
            initial={{ opacity: 0, scale: 0.97, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 4 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="fixed left-1/2 top-1/2 z-[100] w-[calc(100vw-32px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-nb-xl border-4 border-nb-black bg-nb-white shadow-nb-xl"
            role="dialog"
            aria-modal="true"
            aria-label="Download song"
          >
            <div className="flex items-start gap-3 border-b-4 border-nb-black p-4">
              <img
                src={selectedSong.thumbnail_url}
                alt=""
                className="h-16 w-16 flex-shrink-0 rounded-nb border-3 border-nb-black shadow-nb bg-nb-white object-cover"
                onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
              />
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="line-clamp-2 text-sm font-extrabold leading-snug text-nb-black">
                  {selectedSong.title}
                </p>
                <p className="mt-1 truncate text-xs font-bold text-nb-black">
                  {selectedSong.channel}
                </p>
                <p className="mt-0.5 text-xs font-bold text-nb-black">
                  {formatDuration(selectedSong.duration)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close download dialog"
                className="rounded-nb p-1.5 border-3 border-transparent text-nb-black transition-colors hover:border-nb-black hover:bg-nb-black hover:text-nb-white focus:outline-none"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4">
              <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-nb-black">
                Format
              </p>
              <div className="grid grid-cols-2 gap-2">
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
                    className={`flex flex-col items-start rounded-nb border-3 px-3 py-2.5 text-left transition-all btn-press focus:outline-none ${
                      format === f
                        ? 'border-nb-black bg-nb-black text-nb-white shadow-nb'
                        : 'border-nb-black bg-nb-white text-nb-black shadow-nb hover:bg-nb-white hover:shadow-nb-lg'
                    }`}
                  >
                    <span className={`text-sm font-extrabold uppercase ${format === f ? 'text-nb-white' : 'text-nb-black'}`}>
                      {f}
                    </span>
                    <span className={`mt-0.5 text-xs font-bold ${format === f ? 'text-nb-white' : 'text-nb-black'}`}>
                      {f === 'mp3' ? '320 kbps - Universal' : 'Best quality - Apple'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="px-4 pb-4">
              <button
                id="start-download-btn"
                type="button"
                onClick={handleDownload}
                disabled={isStarting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-nb border-3 border-nb-black bg-nb-black text-nb-white text-sm font-extrabold transition-all btn-press hover:shadow-nb-lg focus:outline-none disabled:opacity-60 shadow-nb"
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
