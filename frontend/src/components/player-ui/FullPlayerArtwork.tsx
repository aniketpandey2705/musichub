import { memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { getProxyImageUrl } from '@/utils/image'
import type { FullPlayerArtworkProps } from './types'

/** Album artwork — only re-renders on track/loading change */
export const FullPlayerArtwork = memo(function FullPlayerArtwork({
  track,
  isStreamError,
  showLyrics,
  isTransitioning,
  isImmersive,
}: FullPlayerArtworkProps) {
  const retryStream = usePlayerStore(s => s.retryStream)

  return (
    <div className={`flex-1 w-full min-h-0 flex flex-col justify-center items-center transition-[padding] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'py-2 sm:py-6' : 'py-1 sm:py-2'}`}>
      <div 
        className={`relative h-full aspect-square max-w-full rounded-3xl overflow-hidden border border-glass-border bg-black/40 shadow-float transition-all duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] flex-shrink ${
          showLyrics 
            ? 'max-h-[450px]' 
            : (isImmersive ? 'max-h-[65vh] lg:max-h-[65vh]' : 'max-h-[75vh]')
        } ${isTransitioning ? 'blur-[4px]' : 'blur-0'}`}
      >
        <img
          src={getProxyImageUrl(track.thumbnail_url)}
          alt={track.title}
          className="h-full w-full object-cover"
          onError={(e) => {
            const target = e.target as HTMLImageElement
            if (!target.dataset.fallbackTried && track.video_id) {
              target.dataset.fallbackTried = 'true'
              const fallbackUrl = `https://i.ytimg.com/vi/${track.video_id}/mqdefault.jpg`
              target.src = fallbackUrl
              usePlayerStore.setState(s => ({
                activeTrack: (s.activeTrack?.tempId === track.tempId ? { ...s.activeTrack, thumbnail_url: fallbackUrl } : s.activeTrack) as any
              }))
            } else {
              target.style.display = 'none'
            }
          }}
        />
        <AnimatePresence>
          {isStreamError && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeInOut' }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm gap-3"
            >
              <p className="text-sm font-bold text-danger text-center px-4">Download failed</p>
              <button
                onClick={retryStream}
                className="flex items-center gap-1.5 text-sm font-bold text-accent hover:text-white transition-colors"
              >
                <RotateCcw className="h-4 w-4" /> Retry
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
})
