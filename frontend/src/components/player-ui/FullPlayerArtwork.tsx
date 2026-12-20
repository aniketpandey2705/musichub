import { memo, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { getProxyImageUrl } from '@/utils/image'
import type { FullPlayerArtworkProps } from './types'

function seededCenterOffset(seedStr: string): { cx: number; cy: number } {
  let h = 0
  for (let i = 0; i < seedStr.length; i++) {
    h = (h * 31 + seedStr.charCodeAt(i)) | 0
  }
  const cx = 50 + ((Math.abs(h) % 21) - 10) // 40%..60%
  const cy = 50 + ((Math.abs(h >> 4) % 21) - 10) // 40%..60%
  return { cx, cy }
}

/** Album artwork — only re-renders on track/loading change */
export const FullPlayerArtwork = memo(function FullPlayerArtwork({
  track,
  isStreamError,
  showLyrics,
  isTransitioning,
  isImmersive,
}: FullPlayerArtworkProps) {
  const retryStream = usePlayerStore(s => s.retryStream)
  const { cx, cy } = useMemo(() => seededCenterOffset(track.video_id || track.title), [track.video_id, track.title])

  return (
    <div className={`flex-1 w-full min-h-0 flex flex-col justify-center items-center transition-[padding] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'py-2 sm:py-6' : 'py-1 sm:py-2'}`}>
      <div 
        className={`relative h-full aspect-square max-w-full rounded-3xl overflow-hidden border border-glass-border bg-black/40 shadow-float transition-all duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] flex-shrink ${
          showLyrics 
            ? 'max-h-[450px]' 
            : (isImmersive ? 'max-h-[65vh] lg:max-h-[65vh]' : 'max-h-[75vh]')
        } ${isTransitioning ? 'blur-[4px]' : 'blur-0'}`}
      >
        <AnimatePresence mode="sync" initial={false}>
          <motion.img
            key={track.video_id}
            src={getProxyImageUrl(track.thumbnail_url)}
            alt={track.title}
            initial={{
              opacity: 0,
              scale: 0.92,
              filter: 'blur(16px)',
              WebkitMaskImage: `radial-gradient(circle at ${cx}% ${cy}%, black 100%, black 100%)`,
              maskImage: `radial-gradient(circle at ${cx}% ${cy}%, black 100%, black 100%)`,
            }}
            animate={{
              opacity: 1,
              scale: 1,
              filter: 'blur(0px)',
              WebkitMaskImage: `radial-gradient(circle at ${cx}% ${cy}%, black 100%, black 100%)`,
              maskImage: `radial-gradient(circle at ${cx}% ${cy}%, black 100%, black 100%)`,
              transition: { duration: 0.85, delay: 0.12, ease: [0.22, 1, 0.36, 1] },
            }}
            exit={{
              opacity: 0,
              scale: 0.94,
              filter: 'blur(22px)',
              WebkitMaskImage: `radial-gradient(circle at ${cx}% ${cy}%, transparent 82%, black 115%)`,
              maskImage: `radial-gradient(circle at ${cx}% ${cy}%, transparent 82%, black 115%)`,
              transition: { duration: 0.78, ease: [0.22, 1, 0.36, 1] },
            }}
            style={{ zIndex: 1 }}
            className="absolute inset-0 h-full w-full object-cover will-change-[transform,filter,opacity]"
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
        </AnimatePresence>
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
