import { memo, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { ProcessedLine } from './types'
import { cleanText } from './lyricsUtils'

export interface ChatboxLyricsViewProps {
  processedLines: ProcessedLine[]
  activeLineIdx: number
  activeWordIdx: number
  seek: (time: number) => void
  trackArtist?: string
  trackThumbnail?: string
  textColor?: string
}

/**
 * 3-Message Alternating Chatbox Lyrics Arrangement
 * - 3 messages visible in the conversation window
 * - Right side bubble is blue; Left side is sleek neutral black/gray
 * - Clean matte finish with NO glow or heavy drop-shadows
 * - Smooth ease-out transitions for lines and word pop animations
 */
export const ChatboxLyricsView = memo(function ChatboxLyricsView({
  processedLines,
  activeLineIdx,
  activeWordIdx,
  seek,
  textColor,
}: ChatboxLyricsViewProps) {
  const currentLine = processedLines[activeLineIdx]

  if (!currentLine) return null

  // Exactly 3 visible messages in the active chat window: [line - 2, line - 1, line]
  const visibleLines = useMemo(() => {
    const list: {
      line: ProcessedLine
      isCurrent: boolean
    }[] = []

    if (activeLineIdx >= 2 && processedLines[activeLineIdx - 2]) {
      list.push({ line: processedLines[activeLineIdx - 2], isCurrent: false })
    }
    if (activeLineIdx >= 1 && processedLines[activeLineIdx - 1]) {
      list.push({ line: processedLines[activeLineIdx - 1], isCurrent: false })
    }
    list.push({ line: currentLine, isCurrent: true })

    return list
  }, [processedLines, activeLineIdx, currentLine])

  return (
    <div className="absolute inset-0 w-full h-full flex flex-col justify-center items-center px-4 sm:px-8 md:px-12 pointer-events-auto select-none overflow-hidden">
      <div className="w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl flex flex-col space-y-4 sm:space-y-5 lg:space-y-6">
        <AnimatePresence initial={false}>
          {visibleLines.map(({ line, isCurrent }) => {
            // Alternates sides: Left is Neutral Dark, Right is Clean Blue
            const side = line.lineIndex % 2 === 0 ? 'left' : 'right'
            const isRightBlue = side === 'right'

            return (
              <motion.div
                key={`chat-line-${line.lineIndex}`}
                layout
                initial={{
                  opacity: 0,
                  scale: 0.92,
                  y: 20,
                }}
                animate={{
                  opacity: 1,
                  scale: isCurrent ? 1 : 0.98,
                  y: 0,
                  filter: 'blur(0px)',
                }}
                exit={{
                  opacity: 0,
                  scale: 0.94,
                  y: -16,
                  filter: 'blur(6px)',
                }}
                transition={{
                  duration: 0.35,
                  ease: 'easeOut',
                  layout: { duration: 0.3, ease: 'easeOut' },
                }}
                onClick={() => seek(line.time)}
                className={`w-full flex items-center ${
                  side === 'left' ? 'justify-start' : 'justify-end'
                }`}
              >
                {/* ── Chat Message Bubble: Right is Blue, Left is Neutral Dark, NO GLOW ── */}
                <motion.div
                  layout
                  className={`relative w-fit max-w-[86%] sm:max-w-[76%] lg:max-w-[64%] transition-colors duration-200 cursor-pointer ${
                    isRightBlue
                      ? 'rounded-[28px] sm:rounded-[36px] lg:rounded-[40px] rounded-br-[6px] bg-[#007AFF] border border-blue-400/20 text-white'
                      : 'rounded-[28px] sm:rounded-[36px] lg:rounded-[40px] rounded-bl-[6px] bg-[#1c1c1e] border border-white/10 text-white'
                  } ${
                    isCurrent
                      ? 'px-6 sm:px-8 lg:px-10 py-4 sm:py-5 lg:py-6 active:scale-[0.99]'
                      : 'px-6 sm:px-8 lg:px-9 py-3.5 sm:py-4.5 lg:py-5 hover:brightness-110 opacity-75'
                  }`}
                  style={{
                    filter: isCurrent ? 'none' : 'blur(0.3px)',
                  }}
                >
                  {isCurrent ? (
                    /* Active line: Words pop in smoothly with clean ease-out transition */
                    <div
                      className={`flex flex-wrap items-center gap-x-2.5 sm:gap-x-3.5 gap-y-1 sm:gap-y-1.5 leading-snug min-h-[32px] sm:min-h-[40px] ${
                        isRightBlue ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {line.words.length > 0 ? (
                        activeWordIdx >= 0 ? (
                          line.words
                            .filter((_, wIdx) => wIdx <= activeWordIdx)
                            .map((word, wIdx) => {
                              const isCurWord = wIdx === activeWordIdx

                              return (
                                <motion.span
                                  key={`chat-word-${line.lineIndex}-${wIdx}`}
                                  initial={{ opacity: 0, scale: 0.88, filter: 'blur(6px)', y: 8 }}
                                  animate={{
                                    opacity: 1,
                                    scale: isCurWord ? 1.05 : 1,
                                    filter: 'blur(0px)',
                                    y: 0,
                                  }}
                                  transition={{
                                    duration: 0.22,
                                    ease: 'easeOut',
                                  }}
                                  className={`inline-block text-xl sm:text-2xl md:text-3xl lg:text-4xl ${
                                    isCurWord
                                      ? 'font-bold'
                                      : 'font-medium opacity-90'
                                  }`}
                                  style={{
                                    color: isCurWord ? (textColor || '#ffffff') : '#ffffff',
                                  }}
                                >
                                  {word.text}
                                </motion.span>
                              )
                            })
                        ) : (
                          /* Before first word is sung: minimal clean typing indicator */
                          <div className="flex items-center gap-1.5 py-1 px-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-white/70 animate-bounce [animation-delay:-0.3s]" />
                            <span className="w-2.5 h-2.5 rounded-full bg-white/70 animate-bounce [animation-delay:-0.15s]" />
                            <span className="w-2.5 h-2.5 rounded-full bg-white/70 animate-bounce" />
                          </div>
                        )
                      ) : (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.92, y: 10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ duration: 0.25, ease: 'easeOut' }}
                          className="inline-block text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold"
                          style={{ color: textColor || '#ffffff' }}
                        >
                          {cleanText(line.text)}
                        </motion.span>
                      )}
                    </div>
                  ) : (
                    /* Inactive lingering lines: clean static rendering with crisp text */
                    <p
                      className={`text-lg sm:text-xl md:text-2xl lg:text-3xl font-medium leading-relaxed tracking-normal ${
                        isRightBlue ? 'text-right' : 'text-left'
                      }`}
                    >
                      {cleanText(line.text)}
                    </p>
                  )}
                </motion.div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
})
