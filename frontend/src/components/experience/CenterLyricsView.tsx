import { memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { ProcessedLine } from './types'
import { cleanText } from './lyricsUtils'

export interface CenterLyricsViewProps {
  processedLines: ProcessedLine[]
  activeLineIdx: number
  activeWordIdx: number
  seek: (time: number) => void
  textColor?: string
  songColor?: string
}

/**
 * Center-Stage Lyrics View for Aura Mode
 * Displays the full active lyric line centered in large typography and
 * highlights progress smoothly word-by-word across the line.
 */
export const CenterLyricsView = memo(function CenterLyricsView({
  processedLines,
  activeLineIdx,
  activeWordIdx,
  seek,
  textColor = '#ffffff',
  songColor = '#ff9e00',
}: CenterLyricsViewProps) {
  const currentLine = processedLines[activeLineIdx]
  if (!currentLine) return null

  const words = currentLine.words
  const hasWords = words.length > 0

  return (
    <div className="absolute inset-0 w-full h-full flex items-center justify-center px-10 sm:px-20 select-none pointer-events-auto overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.div
          key={`center-line-${currentLine.lineIndex}`}
          initial={{ opacity: 0, y: 12, scale: 0.97, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -12, scale: 0.97, filter: 'blur(10px)' }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => seek(currentLine.time)}
          className="cursor-pointer max-w-[min(960px,84vw)] text-center z-30"
        >
          {hasWords ? (
            <p className="flex flex-wrap items-center justify-center gap-x-[0.28em] gap-y-1 text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-tight">
              {words.map((word, wIdx) => {
                const isCurrent = wIdx === activeWordIdx
                const isPast = activeWordIdx >= 0 && wIdx < activeWordIdx

                return (
                  <span
                    key={`cw-${currentLine.lineIndex}-${wIdx}`}
                    className="inline-block transition-all duration-200 ease-out origin-center"
                    style={{
                      color: textColor,
                      opacity: isCurrent ? 1 : isPast ? 0.9 : 0.36,
                      transform: isCurrent ? 'scale(1.06)' : 'scale(1)',
                      textShadow: '0 2px 12px rgba(0,0,0,0.8)',
                    }}
                  >
                    {cleanText(word.text) || word.text}
                  </span>
                )
              })}
            </p>
          ) : (
            <p
              className="text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-tight"
              style={{
                color: textColor,
                textShadow: '0 2px 14px rgba(0,0,0,0.85)',
              }}
            >
              {cleanText(currentLine.text) || currentLine.text}
            </p>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
})
