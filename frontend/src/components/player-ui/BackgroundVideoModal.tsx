import { memo, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, Search, Upload, X } from 'lucide-react'
import { searchYouTube } from '@/api/search'
import { formatDuration } from '@/utils/format'
import { getProxyImageUrl } from '@/utils/image'
import { playUiSound } from '@/utils/soundEffects'
import type { SearchResult } from '@/types'

export interface BackgroundVideoModalProps {
  isOpen: boolean
  trackTitle: string
  trackArtist: string
  onClose: () => void
  onStartVideoDownload: (item: { video_id: string; title: string }) => void
  onSelectLocalFile: (file: File) => void
}

export const BackgroundVideoModal = memo(function BackgroundVideoModal({
  isOpen,
  trackTitle,
  trackArtist,
  onClose,
  onStartVideoDownload,
  onSelectLocalFile,
}: BackgroundVideoModalProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const runSearch = async (q: string) => {
    const clean = q.trim()
    if (!clean) return
    setLoading(true)
    setError(null)
    try {
      if (window.electronAPI?.searchYouTubeVideos) {
        const ytResults = await window.electronAPI.searchYouTubeVideos(clean, 12)
        setResults(ytResults as SearchResult[])
      } else {
        const res = await searchYouTube(clean, 12)
        setResults(res?.results ?? [])
      }
    } catch {
      setError('Could not search YouTube videos right now. Try again or pick a local file.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isOpen) return
    const defaultQuery = `${trackTitle} ${trackArtist} official video`.trim()
    setQuery(defaultQuery)
    setError(null)
    runSearch(defaultQuery)
  }, [isOpen, trackTitle, trackArtist])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  const handleSelectResult = (item: SearchResult) => {
    if (!window.electronAPI?.getBackgroundVideoUrl) {
      setError('YouTube video backgrounds require the desktop app (use Local File instead).')
      return
    }
    playUiSound('tap')
    onStartVideoDownload({ video_id: item.video_id, title: item.title })
    onClose()
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 select-none"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[82vh] flex flex-col rounded-2xl bg-[#0E0E12]/95 border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden text-white"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/[0.08]">
              <div>
                <h3 className="text-sm font-bold tracking-tight">Background Video</h3>
                <p className="text-[11px] text-white/45 mt-0.5">
                  Search a YouTube video for this song or choose a local file
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      playUiSound('toggleOn')
                      onSelectLocalFile(file)
                      onClose()
                    }
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap')
                    fileInputRef.current?.click()
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white/85 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" /> Local File
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('close')
                    onClose()
                  }}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                playUiSound('tap')
                runSearch(query)
              }}
              className="px-5 py-3 border-b border-white/[0.06]"
            >
              <div className="flex items-center gap-2.5 h-10 px-3.5 rounded-xl bg-black/50 border border-white/10 focus-within:border-white/30 transition-colors">
                <Search className="w-4 h-4 text-white/40 shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search YouTube videos..."
                  className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder:text-white/35 focus:outline-none select-text"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-3 py-1 rounded-lg bg-white text-neutral-950 text-xs font-bold hover:brightness-95 transition disabled:opacity-40"
                >
                  Search
                </button>
              </div>
            </form>

            {/* Error Banner */}
            {error && (
              <div className="mx-5 mt-3 px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                {error}
              </div>
            )}

            {/* Results Grid */}
            <div className="flex-1 overflow-y-auto p-5 no-scrollbar">
              {loading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-white/50">
                  <Loader2 className="w-6 h-6 animate-spin text-accent" />
                  <p className="text-xs font-medium">Searching videos...</p>
                </div>
              ) : results.length === 0 ? (
                <div className="py-16 text-center text-xs text-white/45">
                  No videos found. Try another search term or pick a local file.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {results.map((item) => (
                    <button
                      key={item.video_id}
                      type="button"
                      onClick={() => handleSelectResult(item)}
                      className="group flex items-start gap-3 p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/20 text-left transition-all"
                    >
                      <div className="relative w-28 aspect-video rounded-lg overflow-hidden bg-black shrink-0 border border-white/10">
                        <img
                          src={getProxyImageUrl(item.thumbnail_url)}
                          alt=""
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        {item.duration > 0 && (
                          <span className="absolute right-1 bottom-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-semibold text-white tabular-nums">
                            {formatDuration(item.duration)}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 py-0.5">
                        <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-white/45 truncate mt-1">
                          {item.channel}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
})
