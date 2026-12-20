import { Play, Pause, SkipForward, Loader2, RotateCw } from 'lucide-react'
import { usePlayerStore } from '../stores/playerStore'
import { getHighResImageUrl } from '../utils/format'

export function MiniPlayer() {
  const queue = usePlayerStore((s) => s.queue)
  const currentIndex = usePlayerStore((s) => s.currentIndex)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const playbackStatus = usePlayerStore((s) => s.playbackStatus)
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause)
  const retryCurrentTrack = usePlayerStore((s) => s.retryCurrentTrack)
  const playNext = usePlayerStore((s) => s.playNext)
  const openFullPlayer = usePlayerStore((s) => s.openFullPlayer)

  const track = currentIndex >= 0 ? queue[currentIndex] : null
  if (!track) return null

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
  const isBuffering = playbackStatus === 'loading' || playbackStatus === 'buffering'
  const isError = playbackStatus === 'error'

  return (
    <div className="fixed left-3 right-3 bottom-[68px] z-30">
      <div
        onClick={openFullPlayer}
        className="relative overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0c0c12]/80 backdrop-blur-xl shadow-2xl cursor-pointer"
      >
        <div className="flex items-center gap-3 px-3 py-2">
          <img
            src={getHighResImageUrl(track.thumbnail_url)}
            alt={track.title}
            className="w-11 h-11 rounded-xl object-cover bg-white/5 flex-shrink-0"
          />

          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-bold text-white truncate">{track.title}</p>
            <p className={`text-[11px] truncate ${isError ? 'text-red-400' : 'text-white/55'}`}>
              {isError
                ? 'Stream failed · Tap retry'
                : isBuffering
                  ? 'Loading stream...'
                  : track.channel}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                if (isError) retryCurrentTrack()
                else togglePlayPause()
              }}
              className="w-9 h-9 rounded-full bg-accent text-white flex items-center justify-center active:scale-95 transition-transform"
              aria-label={isError ? 'Retry' : isPlaying ? 'Pause' : 'Play'}
            >
              {isBuffering ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isError ? (
                <RotateCw className="h-4 w-4" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 ml-0.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                playNext()
              }}
              className="w-9 h-9 rounded-full text-white/80 hover:text-white flex items-center justify-center active:scale-95"
              aria-label="Next track"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>
        </div>

        {/* Progress hairline */}
        <div className="h-[2px] w-full bg-white/[0.08]">
          <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  )
}
