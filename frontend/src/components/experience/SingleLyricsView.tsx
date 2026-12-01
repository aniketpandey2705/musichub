import { memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { ProcessedLine } from './types'
import { isMainWord, cleanText } from './lyricsUtils'

export interface SingleLyricsViewProps {
  processedLines: ProcessedLine[]
  activeLineIdx: number
  activeWordIdx: number
  seek: (time: number) => void
  songColor?: string
  songSecondaryColor?: string
  textColor?: string
}

/**
 * Kinetic Single-Word Random-Position Arrangement
 * - Breaks the line into individual words positioned procedurally across the screen safe zone
 * - Words remain on screen until the line completes, then dissolve with an individual blur fade
 * - Preceding words soften with a gentle rack-focus blur as the new word appears
 * - Clean typography with ZERO distracting SVG trajectory lines
 */
export const SingleLyricsView = memo(function SingleLyricsView({
  processedLines,
  activeLineIdx,
  activeWordIdx,
  seek,
  textColor,
}: SingleLyricsViewProps) {
  const currentLine = processedLines[activeLineIdx]
  if (!currentLine) return null

  const words = currentLine.words
  const hasWords = words.length > 0
  const isSinging = hasWords && activeWordIdx >= 0

  return (
    <div className="absolute inset-0 w-full h-full select-none pointer-events-auto overflow-hidden">
      <AnimatePresence initial={false}>
        <motion.div
          key={`kinetic-line-${currentLine.lineIndex}`}
          initial={{ opacity: 0, filter: 'blur(18px)', scale: 0.98 }}
          animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
          exit={{ opacity: 0, filter: 'blur(22px)', scale: 0.98 }}
          transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 w-full h-full"
        >
          {/* ── All Words in the Current Line: Kept on Screen until Line Completes! ── */}
          {hasWords ? (
            isSinging ? (
              words.slice(0, activeWordIdx + 1).map((word, wIdx) => {
                const pos = currentLine.wordPositions?.[wIdx] || { top: 48, left: 50 }
                const isCurWord = wIdx === activeWordIdx
                const isImmediatePrev = wIdx === activeWordIdx - 1
                const isMain = isMainWord(word.text)

                return (
                  <motion.div
                    key={`word-${currentLine.lineIndex}-${wIdx}`}
                    initial={{
                      opacity: 0,
                      scale: 0.88,
                      filter: 'blur(18px)',
                      y: 10,
                    }}
                    animate={{
                      opacity: isCurWord ? 1 : (isImmediatePrev ? 0.65 : 0.52),
                      scale: isCurWord ? (isMain ? 1.08 : 1.0) : 0.96,
                      filter: isCurWord ? 'blur(0px)' : (isImmediatePrev ? 'blur(2.5px)' : 'blur(3.5px)'),
                      y: 0,
                    }}
                    exit={{
                      opacity: 0,
                      scale: 0.90,
                      filter: 'blur(22px)',
                      y: -8,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 320,
                      damping: 24,
                      mass: 0.7,
                      filter: { duration: 0.32, ease: 'easeOut' },
                      opacity: { duration: 0.3, ease: 'easeOut' },
                    }}
                    onClick={() => seek(currentLine.time)}
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer z-30 flex flex-col items-center justify-center max-w-[min(650px,82vw)] text-center transition-colors duration-200"
                    style={{
                      left: `${pos.left}%`,
                      top: `${pos.top}%`,
                    }}
                  >
                    <span
                      className={`inline-block select-none transition-all duration-200 break-words ${
                        isCurWord
                          ? isMain
                            ? 'text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight'
                            : 'text-2xl sm:text-4xl md:text-5xl font-semibold tracking-normal'
                          : isMain
                            ? 'text-2xl sm:text-4xl md:text-5xl font-bold tracking-tight'
                            : 'text-xl sm:text-3xl md:text-4xl font-medium tracking-normal'
                      }`}
                      style={{
                        color: isCurWord 
                          ? (textColor || '#ffffff') 
                          : (textColor && textColor.toLowerCase() !== '#ffffff'
                              ? `${textColor}b3`
                              : (isMain ? 'rgba(255, 255, 255, 0.75)' : 'rgba(255, 255, 255, 0.55)')),
                        textShadow: isCurWord && textColor && textColor.toLowerCase() !== '#ffffff'
                          ? `0 0 20px ${textColor}66, 0 0 40px ${textColor}33`
                          : undefined,
                      }}
                    >
                      {word.text}
                    </span>
                  </motion.div>
                )
              })
            ) : (
              /* Before singing starts: clean minimal waiting pill */
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 py-2 px-5 rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/10 shadow-lg">
                <span className="w-2 h-2 rounded-full bg-white/70 animate-pulse" />
                <span className="text-xs sm:text-sm font-medium tracking-wider uppercase text-white/60">
                  Singing shortly...
                </span>
              </div>
            )
          ) : (
            /* Non-word-synced lines: display the single line with clean blur & smooth crossfade */
            <motion.div
              key={`single-line-${currentLine.lineIndex}`}
              initial={{ opacity: 0, filter: 'blur(22px)', scale: 0.96, y: 12 }}
              animate={{ opacity: 1, filter: 'blur(0px)', scale: 1, y: 0 }}
              exit={{ opacity: 0, filter: 'blur(22px)', scale: 0.96, y: -12 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center max-w-4xl px-6 pointer-events-auto"
            >
              <h1 
                className="text-2xl sm:text-4xl md:text-5xl font-bold"
                style={{
                  color: textColor || '#ffffff',
                  textShadow: textColor && textColor.toLowerCase() !== '#ffffff'
                    ? `0 0 24px ${textColor}66`
                    : undefined,
                }}
              >
                {cleanText(currentLine.text)}
              </h1>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
})
