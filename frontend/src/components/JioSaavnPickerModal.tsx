import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, Play, Search, X } from 'lucide-react'
import { searchJioSaavnCandidates, type JioSaavnCandidate } from '@/api/jiosaavn'
import { usePlayerStore } from '@/stores/playerStore'
import { playUiSound } from '@/utils/soundEffects'

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

export function JioSaavnPickerModal() {
  const picker = usePlayerStore((s) => s.jiosaavnPicker)
  const selectCandidate = usePlayerStore((s) => s.selectJioSaavnCandidate)
  const closePicker = usePlayerStore((s) => s.closeJioSaavnPicker)
  const playNext = usePlayerStore((s) => s.playNext)

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<JioSaavnCandidate[]>([])
  const [isSearching, setIsSearching] = useState(false)

  useEffect(() => {
    if (picker?.isOpen) {
      setQuery(picker.track.title)
      setResults(picker.candidates)
    }
  }, [picker?.track?.tempId, picker?.isOpen])

  useEffect(() => {
    if (!picker?.isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playUiSound('close')
        closePicker()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [picker?.isOpen, closePicker])

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) return
    setIsSearching(true)
    playUiSound('tap')
    try {
      const next = await searchJioSaavnCandidates(trimmed, '', undefined, 10)
      setResults(next)
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <AnimatePresence>
      {picker?.isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          onClick={() => {
            playUiSound('close')
            closePicker()
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#121218]/95 text-white shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
          >
            <div className="px-6 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
                  yt-dlp unavailable · JioSaavn backup
                </p>
                <h2 className="text-lg font-bold truncate mt-1">
                  Pick the right audio for “{picker.track.title}”
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  playUiSound('close')
                  closePicker()
                }}
                className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center flex-shrink-0 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSearch} className="px-6 pt-4 pb-3">
              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2 focus-within:border-white/30 transition-colors">
                <Search className="h-4 w-4 text-white/45 flex-shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Refine song name or artist…"
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 outline-none"
                />
                <button
                  type="submit"
                  disabled={isSearching}
                  className="rounded-full bg-white text-[#0A0A0F] px-3 py-1 text-xs font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {isSearching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Search'}
                </button>
              </div>
            </form>

            <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
              {isSearching ? (
                <div className="py-12 flex flex-col items-center gap-2 text-white/50 text-sm">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Searching JioSaavn…</span>
                </div>
              ) : results.length === 0 ? (
                <p className="py-10 text-center text-sm text-white/50">
                  No matches found. Try editing the search above.
                </p>
              ) : (
                results.map((item) => (
                  <button
                    key={item.id || item.url}
                    type="button"
                    onClick={() => {
                      playUiSound('tap')
                      selectCandidate(item)
                    }}
                    className="w-full flex items-center gap-3.5 px-3 py-2.5 rounded-2xl hover:bg-white/[0.09] text-left group transition-colors"
                  >
                    <div className="relative h-12 w-12 rounded-xl overflow-hidden bg-white/10 flex-shrink-0">
                      {item.image && (
                        <img src={item.image} alt={item.title} className="h-full w-full object-cover" />
                      )}
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Play className="h-4 w-4 fill-white text-white" />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold truncate">{item.title}</p>
                      <p className="text-xs text-white/55 truncate">
                        {item.artist}
                        {item.album ? ` · ${item.album}` : ''}
                      </p>
                    </div>
                    <span className="text-xs text-white/45 tabular-nums flex-shrink-0">
                      {formatDuration(item.duration)}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="px-6 py-3 border-t border-white/10 flex items-center justify-between gap-3">
              <span className="text-xs text-white/40">Click a match to play & cache</span>
              <button
                type="button"
                onClick={() => {
                  playUiSound('tap')
                  closePicker()
                  playNext()
                }}
                className="text-xs font-semibold text-white/65 hover:text-white transition-colors"
              >
                Skip song
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
