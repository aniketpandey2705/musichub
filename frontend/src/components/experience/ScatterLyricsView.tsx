import { memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { ProcessedLine } from './types'

export interface ScatterLyricsViewProps {
  processedLines: ProcessedLine[]
  activeLineIdx: number
  activeWordIdx: number
  seek: (time: number) => void
  songColor: string
  textColor?: string
}

/**
 * Random Spatial Layout
 * Scattered procedural positions across screen safe zone with horizontal constraint & memory trails
 */
export const ScatterLyricsView = memo(function ScatterLyricsView({
  processedLines,
  activeLineIdx,
  activeWordIdx,
  seek,
  songColor,
  textColor,
}: ScatterLyricsViewProps) {
  const currentLine = processedLines[activeLineIdx]
  const prevLine = activeLineIdx > 0 ? processedLines[activeLineIdx - 1] : null
  const nextLine = activeLineIdx < processedLines.length - 1 ? processedLines[activeLineIdx + 1] : null

  if (!currentLine) return null

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden select-none pointer-events-auto">
      {/* ── Previous Line (Memory Trail Lingering at its scattered zone) ── */}
      {prevLine && (
        <motion.div
          key={`prev-line-${prevLine.lineIndex}`}
          initial={{ opacity: 0.35, filter: 'blur(0px)' }}
          animate={{ opacity: 0.15, filter: 'blur(3px)' }}
          exit={{ opacity: 0, filter: 'blur(16px)' }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          onClick={() => seek(prevLine.time)}
          style={{
            position: 'absolute',
            top: prevLine.zone.top,
            left: prevLine.zone.left ?? 'auto',
            right: prevLine.zone.right ?? 'auto',
            width: prevLine.zone.maxWidth,
            maxWidth: prevLine.zone.maxWidth,
            textAlign: prevLine.zone.align,
            transform: 'none',
          }}
          className="z-10 cursor-pointer hover:opacity-40 transition-opacity pointer-events-auto"
        >
          <p className="text-xl sm:text-2xl md:text-3xl font-bold text-white/50 leading-relaxed drop-shadow-sm">
            {prevLine.text}
          </p>
        </motion.div>
      )}

      {/* ── Active Main Line (Scattered across screen with Word-by-Word Reveal) ── */}
      <AnimatePresence initial={false}>
        <motion.div
          key={`active-line-${currentLine.lineIndex}`}
          initial={{ opacity: 0, filter: 'blur(22px)', y: 16, scale: 0.98 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0, scale: 1 }}
          exit={{ opacity: 0, filter: 'blur(22px)', y: -16, scale: 0.98 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'absolute',
            top: currentLine.zone.top,
            left: currentLine.zone.left ?? 'auto',
            right: currentLine.zone.right ?? 'auto',
            width: currentLine.zone.maxWidth,
            maxWidth: currentLine.zone.maxWidth,
            textAlign: currentLine.zone.align,
            transform: 'none',
          }}
          className="z-20 pointer-events-auto"
        >
          <div 
            onClick={() => seek(currentLine.time)}
            className="cursor-pointer inline-flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-2 sm:gap-y-3"
            style={{
              justifyContent: currentLine.zone.align === 'center' ? 'center' : currentLine.zone.align === 'right' ? 'flex-end' : 'flex-start',
            }}
          >
            {currentLine.words.map((word, wIdx) => {
              const isPast = wIdx < activeWordIdx
              const isCurrent = wIdx === activeWordIdx

              return (
                <span
                  key={`${word.text}-${wIdx}`}
                  className="inline-block relative"
                  style={{
                    transform: 'none',
                    transformOrigin: currentLine.zone.align === 'right' ? 'right center' : currentLine.zone.align === 'center' ? 'center center' : 'left center',
                  }}
                >
                  <span
                    className={`inline-block font-extrabold tracking-tight leading-[1.25] text-3xl sm:text-5xl md:text-6xl lg:text-7xl ${
                      isCurrent
                        ? 'text-white font-black opacity-100'
                        : isPast
                          ? 'text-white/85 opacity-85'
                          : 'text-white/20 opacity-25'
                    }`}
                    style={{
                      color: isCurrent 
                        ? (textColor || '#ffffff') 
                        : isPast 
                          ? (textColor && textColor.toLowerCase() !== '#ffffff' ? `${textColor}d9` : 'rgba(255,255,255,0.85)')
                          : (textColor && textColor.toLowerCase() !== '#ffffff' ? `${textColor}40` : 'rgba(255,255,255,0.25)'),
                      filter: isCurrent ? 'blur(0px)' : isPast ? 'blur(0px)' : 'blur(8px)',
                      transform: isCurrent 
                        ? 'translateY(0px) scale(1.04)' 
                        : isPast 
                          ? 'translateY(0px) scale(1)' 
                          : 'translateY(8px) scale(0.96)',
                      textShadow: isCurrent 
                        ? `0 0 18px ${textColor && textColor.toLowerCase() !== '#ffffff' ? textColor : songColor}80, 0 0 30px rgba(255,255,255,0.4)`
                        : undefined,
                      transition: 'filter 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s cubic-bezier(0.16, 1, 0.3, 1), transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), text-shadow 0.3s ease-out',
                    }}
                  >
                    {word.text}
                  </span>
                </span>
              )
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* ── Upcoming Line (Anticipation Trace softly appearing at upcoming zone) ── */}
      {nextLine && (
        <motion.div
          key={`next-line-${nextLine.lineIndex}`}
          initial={{ opacity: 0, filter: 'blur(12px)' }}
          animate={{ opacity: 0.20, filter: 'blur(4px)' }}
          exit={{ opacity: 0, filter: 'blur(16px)' }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          onClick={() => seek(nextLine.time)}
          style={{
            position: 'absolute',
            top: nextLine.zone.top,
            left: nextLine.zone.left ?? 'auto',
            right: nextLine.zone.right ?? 'auto',
            width: nextLine.zone.maxWidth,
            maxWidth: nextLine.zone.maxWidth,
            textAlign: nextLine.zone.align,
            transform: 'none',
          }}
          className="z-10 cursor-pointer hover:opacity-40 transition-opacity pointer-events-auto"
        >
          <p className="text-xl sm:text-2xl md:text-3xl font-bold text-white/40 leading-relaxed drop-shadow-sm">
            {nextLine.text}
          </p>
        </motion.div>
      )}
    </div>
  )
})
