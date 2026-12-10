import { memo, useMemo, useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowUp } from 'lucide-react'
import { getProxyImageUrl } from '@/utils/image'
import { useThemeStore } from '@/stores/themeStore'
import { LiquidGlassSurface } from '@/components/LiquidGlassButton'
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

interface CustomSentMessage {
  id: string
  text: string
}

const isNotificationDropLine = (lineIndex: number) => lineIndex > 0 && lineIndex % 6 === 0

/**
 * 3-Message Alternating Chatbox Lyrics Arrangement
 * - Left side: Incoming neutral dark gray bubbles (#1c1c1e)
 * - Right side: Outgoing blue bubbles (#007AFF) typed live in the bottom composer and sent up into chat
 * - Interactive composer: Users can also type their own message and press Send / Enter
 * - Every 6 lines: Drops a centered frosted blur-glass notification from the top
 * - Smooth ease-out transitions with zero box glow
 */
export const ChatboxLyricsView = memo(function ChatboxLyricsView({
  processedLines,
  activeLineIdx,
  activeWordIdx,
  seek,
  trackArtist = 'Now Playing',
  trackThumbnail,
  textColor,
}: ChatboxLyricsViewProps) {
  const isLight = useThemeStore((s) => s.theme === 'light')
  const currentLine = processedLines[activeLineIdx]

  const [draft, setDraft] = useState('')
  const [customMessages, setCustomMessages] = useState<CustomSentMessage[]>([])
  const [sendPulse, setSendPulse] = useState(false)
  const prevLineIdxRef = useRef(activeLineIdx)

  if (!currentLine) return null

  const showDropNotification = isNotificationDropLine(currentLine.lineIndex)
  const isCurrentRightBlue = !showDropNotification && currentLine.lineIndex % 2 === 1

  // Live-typed text for the outgoing blue lyric line
  const autoTypedText = useMemo(() => {
    if (!isCurrentRightBlue) return ''
    if (currentLine.words.length > 0) {
      if (activeWordIdx < 0) return ''
      return currentLine.words
        .slice(0, activeWordIdx + 1)
        .map(w => w.text)
        .join(' ')
    }
    return cleanText(currentLine.text)
  }, [isCurrentRightBlue, currentLine, activeWordIdx])

  // Trigger a subtle send button pulse whenever a blue lyric line finishes & sends
  useEffect(() => {
    const prevIdx = prevLineIdxRef.current
    if (prevIdx !== activeLineIdx) {
      const prevWasBlue = prevIdx >= 0 && !isNotificationDropLine(prevIdx) && prevIdx % 2 === 1
      if (prevWasBlue) {
        setSendPulse(true)
        const timer = setTimeout(() => setSendPulse(false), 260)
        prevLineIdxRef.current = activeLineIdx
        return () => clearTimeout(timer)
      }
      prevLineIdxRef.current = activeLineIdx
    }
  }, [activeLineIdx])

  const handleSendCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) return

    setSendPulse(true)
    setTimeout(() => setSendPulse(false), 260)

    setCustomMessages(prev => [
      ...prev.slice(-2),
      { id: `custom-${Date.now()}-${Math.random()}`, text: trimmed },
    ])
    setDraft('')
  }

  // Build up to 3 visible messages in the chat window:
  // - Incoming left (gray) lines appear immediately
  // - Outgoing right (blue) lyric lines appear once typed & sent (i.e. when lineIndex < activeLineIdx)
  // - Custom user-sent blue messages appear immediately on the right
  const visibleMessages = useMemo(() => {
    const lyricBubbles: {
      key: string
      text: string
      words?: ProcessedLine['words']
      isRightBlue: boolean
      isCurrentIncoming: boolean
      time?: number
    }[] = []

    for (let i = activeLineIdx; i >= 0 && lyricBubbles.length < 3; i--) {
      const candidate = processedLines[i]
      if (!candidate) continue
      if (isNotificationDropLine(candidate.lineIndex)) continue

      const isBlue = candidate.lineIndex % 2 === 1
      // Current blue line is still being typed in the composer before sending!
      if (i === activeLineIdx && isBlue) continue

      lyricBubbles.unshift({
        key: `chat-line-${candidate.lineIndex}`,
        text: cleanText(candidate.text),
        words: candidate.words,
        isRightBlue: isBlue,
        isCurrentIncoming: i === activeLineIdx && !isBlue,
        time: candidate.time,
      })
    }

    const customBubbles = customMessages.map(msg => ({
      key: msg.id,
      text: msg.text,
      words: undefined,
      isRightBlue: true,
      isCurrentIncoming: false,
      time: undefined,
    }))

    return [...lyricBubbles, ...customBubbles].slice(-3)
  }, [processedLines, activeLineIdx, customMessages])

  const displayedInputValue = draft.length > 0 ? draft : autoTypedText
  const canSend = displayedInputValue.trim().length > 0
  const resolvedIncomingColor =
    isLight && (!textColor || textColor.toLowerCase() === '#ffffff')
      ? '#1C1C1E'
      : textColor || (isLight ? '#1C1C1E' : '#ffffff')

  return (
    <div className="absolute inset-0 w-full h-full flex flex-col justify-between items-center px-4 sm:px-8 md:px-12 pt-20 sm:pt-24 pb-28 sm:pb-32 pointer-events-auto select-none overflow-hidden">
      {/* ── Centered Frosted Blur-Glass Notification Drop (Every 6 Lines) ── */}
      <div className="absolute top-16 sm:top-20 inset-x-0 z-40 flex justify-center px-4 pointer-events-none">
        <AnimatePresence mode="wait">
          {showDropNotification && (
            <motion.div
              key={`chat-notif-${currentLine.lineIndex}`}
              initial={{ opacity: 0, y: -120, scale: 0.92, filter: 'blur(10px)' }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                filter: 'blur(0px)',
                transition: {
                  type: 'spring',
                  stiffness: 360,
                  damping: 28,
                  mass: 0.85,
                  opacity: { duration: 0.22, ease: 'easeOut' },
                  filter: { duration: 0.25, ease: 'easeOut' },
                },
              }}
              exit={{
                opacity: 0,
                y: -90,
                scale: 0.94,
                filter: 'blur(8px)',
                transition: { duration: 0.26, ease: 'easeIn' },
              }}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => seek(currentLine.time)}
              className="w-full max-w-xl cursor-pointer pointer-events-auto origin-top"
            >
              <LiquidGlassSurface
                refraction={18}
                radius={22}
                blur={2}
                className="flex items-start gap-3.5 px-4 sm:px-5 py-3.5 sm:py-4"
              >
                {trackThumbnail ? (
                  <img
                    src={getProxyImageUrl(trackThumbnail)}
                    alt={trackArtist}
                    className={`w-10 h-10 rounded-xl object-cover shrink-0 border ${
                      isLight ? 'border-black/10' : 'border-white/15'
                    }`}
                  />
                ) : (
                  <div
                    className={`w-10 h-10 rounded-xl border shrink-0 flex items-center justify-center text-xs font-bold ${
                      isLight
                        ? 'bg-black/5 border-black/10 text-black/70'
                        : 'bg-white/15 border-white/15 text-white/80'
                    }`}
                  >
                    ♫
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-wider truncate ${
                        isLight ? 'text-black/55' : 'text-white/60'
                      }`}
                    >
                      {trackArtist}
                    </span>
                    <span
                      className={`text-[11px] font-medium shrink-0 ${
                        isLight ? 'text-black/40' : 'text-white/45'
                      }`}
                    >
                      now
                    </span>
                  </div>

                  {currentLine.words.length > 0 && activeWordIdx >= 0 ? (
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug">
                      {currentLine.words.map((word, wIdx) => {
                        const isSung = wIdx <= activeWordIdx
                        const isCur = wIdx === activeWordIdx
                        return (
                          <span
                            key={`notif-word-${currentLine.lineIndex}-${wIdx}`}
                            className={`text-base sm:text-lg transition-all duration-200 ${
                              isCur
                                ? 'font-bold opacity-100'
                                : isSung
                                  ? 'font-medium opacity-90'
                                  : 'font-medium opacity-40'
                            }`}
                            style={{
                              color: isCur ? resolvedIncomingColor : isLight ? '#1C1C1E' : '#ffffff',
                            }}
                          >
                            {word.text}
                          </span>
                        )
                      })}
                    </div>
                  ) : (
                    <p
                      className="text-base sm:text-lg font-semibold leading-snug"
                      style={{ color: resolvedIncomingColor }}
                    >
                      {cleanText(currentLine.text)}
                    </p>
                  )}
                </div>
              </LiquidGlassSurface>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Top Spacer */}
      <div className="flex-1" />

      {/* ── 3-Bubble Chat Conversation Window ── */}
      <div className="w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl flex flex-col space-y-4 sm:space-y-5 my-auto">
        <AnimatePresence initial={false}>
          {visibleMessages.map((msg) => (
            <motion.div
              key={msg.key}
              layout
              initial={{
                opacity: 0,
                scale: 0.82,
                y: msg.isRightBlue ? 28 : 16,
              }}
              animate={{
                opacity: 1,
                scale: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
                scale: 0.92,
                y: -12,
              }}
              transition={{
                type: 'spring',
                stiffness: 420,
                damping: 26,
                mass: 0.75,
                layout: { duration: 0.22, ease: 'easeOut' },
              }}
              onClick={() => {
                if (msg.time !== undefined) seek(msg.time)
              }}
              className={`w-full flex items-center ${
                msg.isRightBlue ? 'justify-end' : 'justify-start'
              }`}
            >
              {/* ── Chat Message Bubble: Right is Blue, Left is Neutral Dark, NO GLOW ── */}
              <motion.div
                layout
                className={`relative w-fit max-w-[86%] sm:max-w-[76%] lg:max-w-[64%] transition-colors duration-200 ${
                  msg.time !== undefined ? 'cursor-pointer' : ''
                } ${
                  msg.isRightBlue
                    ? 'rounded-[28px] sm:rounded-[34px] rounded-br-[6px] bg-[#007AFF] border border-blue-400/20 text-[#FFFFFF]'
                    : isLight
                      ? 'rounded-[28px] sm:rounded-[34px] rounded-bl-[6px] bg-[#E9E9EB] border border-black/[0.06] text-[#1C1C1E]'
                      : 'rounded-[28px] sm:rounded-[34px] rounded-bl-[6px] bg-[#1c1c1e] border border-white/10 text-[#FFFFFF]'
                } ${
                  msg.isCurrentIncoming || msg.isRightBlue
                    ? 'px-6 sm:px-8 py-4 sm:py-5'
                    : 'px-6 sm:px-8 py-3.5 sm:py-4.5 opacity-75'
                }`}
              >
                {msg.isCurrentIncoming && msg.words && msg.words.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 leading-snug min-h-[32px] sm:min-h-[38px] justify-start">
                    {activeWordIdx >= 0 ? (
                      msg.words
                        .filter((_, wIdx) => wIdx <= activeWordIdx)
                        .map((word, wIdx) => {
                          const isCurWord = wIdx === activeWordIdx
                          return (
                            <motion.span
                              key={`${msg.key}-word-${wIdx}`}
                              initial={{ opacity: 0, scale: 0.78, y: 6 }}
                              animate={{
                                opacity: 1,
                                scale: isCurWord ? 1.04 : 1,
                                y: 0,
                              }}
                              transition={{
                                type: 'spring',
                                stiffness: 460,
                                damping: 24,
                                mass: 0.6,
                              }}
                              className={`inline-block text-xl sm:text-2xl md:text-3xl ${
                                isCurWord ? 'font-bold' : 'font-medium opacity-90'
                              }`}
                              style={{
                                color: isCurWord
                                  ? resolvedIncomingColor
                                  : isLight
                                    ? '#1C1C1E'
                                    : '#FFFFFF',
                              }}
                            >
                              {word.text}
                            </motion.span>
                          )
                        })
                    ) : (
                      <div className="flex items-center gap-1.5 py-1 px-2">
                        <span className={`w-2.5 h-2.5 rounded-full animate-bounce [animation-delay:-0.3s] ${isLight ? 'bg-black/45' : 'bg-white/70'}`} />
                        <span className={`w-2.5 h-2.5 rounded-full animate-bounce [animation-delay:-0.15s] ${isLight ? 'bg-black/45' : 'bg-white/70'}`} />
                        <span className={`w-2.5 h-2.5 rounded-full animate-bounce ${isLight ? 'bg-black/45' : 'bg-white/70'}`} />
                      </div>
                    )}
                  </div>
                ) : (
                  <p
                    className={`text-lg sm:text-xl md:text-2xl font-semibold leading-relaxed tracking-normal ${
                      msg.isRightBlue ? 'text-right' : 'text-left'
                    }`}
                    style={msg.isRightBlue ? undefined : { color: resolvedIncomingColor }}
                  >
                    {msg.text}
                  </p>
                )}
              </motion.div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Bottom Spacer */}
      <div className="flex-1" />

      {/* ── Interactive Message Composer (Types & Sends Blue Box Animation) ── */}
      <form
        onSubmit={handleSendCustom}
        className="w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl mt-4 z-30"
      >
        <LiquidGlassSurface
          refraction={18}
          radius={999}
          blur={2}
          className="flex items-center gap-2.5 pl-5 pr-2 py-2"
        >
          <input
            type="text"
            value={displayedInputValue}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={isCurrentRightBlue ? 'Typing...' : 'Message...'}
            className={`flex-1 bg-transparent text-sm sm:text-base focus:outline-none select-text ${
              isLight
                ? 'text-[#1C1C1E] placeholder:text-black/40'
                : 'text-[#FFFFFF] placeholder:text-white/35'
            }`}
          />
          <motion.button
            type="submit"
            animate={sendPulse ? { scale: [1, 0.84, 1.08, 1] } : { scale: 1 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            disabled={!canSend && !draft.trim()}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
              canSend
                ? 'bg-[#007AFF] text-white hover:brightness-110 cursor-pointer'
                : isLight
                  ? 'bg-black/10 text-black/30 cursor-default'
                  : 'bg-white/10 text-white/30 cursor-default'
            }`}
            aria-label="Send message"
            title="Send message"
          >
            <ArrowUp className="w-4 h-4 stroke-[2.5]" />
          </motion.button>
        </LiquidGlassSurface>
      </form>
    </div>
  )
})
