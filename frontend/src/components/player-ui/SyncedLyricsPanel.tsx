import { memo, useRef, useState, useEffect } from 'react'
import { useLyricsSync } from '@/utils/usePlaybackTime'
import type { SyncedLyricsPanelProps } from './types'

/** Synced lyrics panel — manages its own time subscription via RAF without parent re-renders */
export const SyncedLyricsPanel = memo(function SyncedLyricsPanel({
  syncedLines,
  seek,
  isImmersive,
  lyricsOffset = 0,
}: SyncedLyricsPanelProps) {
  const lyricsContainerRef = useRef<HTMLDivElement>(null)
  const [activeLineIndex, setActiveLineIndex] = useState(-1)

  // RAF-driven lyrics sync — never causes parent re-render
  useLyricsSync(syncedLines, setActiveLineIndex, lyricsOffset)

  // Auto-scroll to active line
  useEffect(() => {
    if (activeLineIndex >= 0 && lyricsContainerRef.current) {
      const activeEl = lyricsContainerRef.current.children[activeLineIndex] as HTMLElement | undefined
      if (activeEl) {
        const container = lyricsContainerRef.current
        const containerHeight = container.clientHeight
        const elementOffset = activeEl.offsetTop
        const elementHeight = activeEl.offsetHeight
        
        container.scrollTo({
          top: elementOffset - containerHeight / 2 + elementHeight / 2,
          behavior: 'smooth'
        })
      }
    }
  }, [activeLineIndex])

  return (
    <div
      ref={lyricsContainerRef}
      className={`overflow-y-auto space-y-6 py-16 scroll-smooth no-scrollbar mask-image-vertical-fade ${
        isImmersive 
          ? 'flex flex-col items-center text-center w-full max-w-4xl mx-auto h-full px-4' 
          : 'flex-1 pr-4 max-h-[60vh] lg:max-h-[600px]'
      }`}
      style={{ WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)' }}
      onWheel={(e) => e.stopPropagation()}
    >
      {syncedLines.map((line, index) => {
        const isActive = index === activeLineIndex
        return (
          <p
            key={index}
            onClick={() => seek(line.time)}
            className={`cursor-pointer transition-[color,opacity,transform,filter] duration-700 ease-out transform-gpu ${
              isImmersive ? 'origin-center' : 'origin-left'
            } text-2xl sm:text-[32px] sm:leading-[1.4] font-extrabold ${
              isActive
                ? `text-white ${isImmersive ? 'scale-110' : 'translate-x-2 scale-100'} opacity-100 drop-shadow-2xl blur-0`
                : index < activeLineIndex 
                  ? `text-white/30 hover:text-white/70 opacity-50 ${isImmersive ? 'scale-100' : 'scale-90 -translate-y-1'} blur-[2px]`
                  : `text-white/30 hover:text-white/70 opacity-40 ${isImmersive ? 'scale-100' : 'scale-90 translate-y-1'} blur-[3px]`
            }`}
          >
            {line.text}
          </p>
        )
      })}
    </div>
  )
})
