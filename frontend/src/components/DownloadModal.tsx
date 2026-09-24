import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, Loader2, X, Music, Headphones } from 'lucide-react'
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
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 pointer-events-auto">
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeModal}
            className="absolute inset-0 bg-black/80 backdrop-blur-xl"
          />

          <motion.div
            key="modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-[380px] overflow-hidden rounded-3xl border border-white/[0.08] bg-black/50 backdrop-blur-[60px] shadow-[0_40px_80px_rgba(0,0,0,0.8),0_0_120px_rgba(255,45,85,0.15)]"
            role="dialog"
            aria-modal="true"
            aria-label="Download song"
          >
            {/* Header / Info Section */}
            <div className="relative overflow-hidden p-6 pb-6">
              {/* Decorative blurred background based on cover */}
              <div 
                className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat blur-[40px] opacity-40 scale-150 transform-gpu"
                style={{ backgroundImage: `url(${getProxyImageUrl(selectedSong.thumbnail_url)})` }}
              />
              <div className="absolute inset-0 z-0 bg-gradient-to-b from-black/20 via-black/60 to-black/90" />

              <div className="relative z-10 flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-xl overflow-hidden shadow-2xl flex-shrink-0 border border-white/10 relative">
                    <img
                      src={getProxyImageUrl(selectedSong.thumbnail_url)}
                      alt=""
                      className="w-full h-full object-cover bg-white/5"
                      onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
                    />
                    <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-xl" />
                  </div>
                  <div>
                    <h3 className="line-clamp-2 text-[18px] font-black text-white leading-tight tracking-tight drop-shadow-md">
                      {selectedSong.title}
                    </h3>
                    <p className="mt-0.5 truncate text-[13px] font-semibold text-white/60 drop-shadow-sm">
                      {selectedSong.channel} &middot; {formatDuration(selectedSong.duration)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close download dialog"
                  className="rounded-full h-8 w-8 flex items-center justify-center bg-black/20 backdrop-blur-md text-white/60 hover:bg-white/20 hover:text-white transition-all btn-press shadow-sm -mr-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Formats Section */}
            <div className="px-6 pb-6">
              <p className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-text-tertiary">
                Choose Audio Format
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(['mp3', 'm4a'] as DownloadFormat[]).map((f) => {
                  const isActive = format === f;
                  return (
                    <button
                      key={f}
                      id={`format-${f}`}
                      type="button"
                      onClick={() => {
                        setFormat(f)
                        setDefaultFormat(f)
                      }}
                      aria-pressed={isActive}
                      className={`group relative flex flex-col items-start overflow-hidden rounded-xl p-4 text-left transition-all duration-200 btn-press focus:outline-none border ${
                        isActive
                          ? 'bg-white/[0.05] border-accent/30 shadow-[0_2px_10px_rgba(0,0,0,0.2)]'
                          : 'bg-white/[0.02] border-transparent hover:bg-white/[0.06] hover:border-white/10 text-white/60'
                      }`}
                    >
                      <div className="relative z-10 flex items-center justify-between w-full mb-1">
                        <span className={`text-sm font-extrabold uppercase tracking-wide transition-colors ${isActive ? 'text-accent' : 'text-white/60 group-hover:text-white'}`}>
                          {f}
                        </span>
                        {f === 'mp3' ? <Headphones className={`h-4 w-4 transition-colors ${isActive ? 'text-accent' : 'text-white/30 group-hover:text-white/50'}`} /> : <Music className={`h-4 w-4 transition-colors ${isActive ? 'text-accent' : 'text-white/30 group-hover:text-white/50'}`} />}
                      </div>
                      <span className={`relative z-10 mt-1 text-[12px] font-medium transition-colors ${isActive ? 'text-white/80' : 'text-white/40 group-hover:text-white/60'}`}>
                        {f === 'mp3' ? '320 kbps HQ' : 'AAC Original'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Action Section */}
            <div className="px-6 pb-6 pt-2">
              <button
                id="start-download-btn"
                type="button"
                onClick={handleDownload}
                disabled={isStarting}
                className="relative flex h-[50px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-accent text-accent-ink text-[15px] font-bold shadow-[0_0_20px_rgba(255,45,85,0.4)] transition-all btn-press hover:scale-[1.03] focus:outline-none disabled:opacity-60 disabled:hover:scale-100"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
                {isStarting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Starting Download...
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
        </div>
      )}
    </AnimatePresence>
  )
}

