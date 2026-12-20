import { memo, useMemo, useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowUp } from 'lucide-react'
import { getProxyImageUrl } from '@/utils/image'
import { useThemeStore } from '@/stores/themeStore'
import { LiquidGlassSurface } from '@/components/LiquidGlassButton'
import { playUiSound } from '@/utils/soundEffects'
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

function splitWordsIntoLineChunks(
  words: ProcessedLine['words'],
  maxChars = 30,
): { words: ProcessedLine['words']; startWordIdx: number }[] {
  if (!words || words.length === 0) return []
  const chunks: { words: ProcessedLine['words']; startWordIdx: number }[] = []
  let current: ProcessedLine['words'] = []
  let currentLen = 0
  let startIdx = 0

  words.forEach((w, idx) => {
    const nextLen = current.length === 0 ? w.text.length : currentLen + 1 + w.text.length
    if (current.length > 0 && nextLen > maxChars) {
      chunks.push({ words: current, startWordIdx: startIdx })
      current = [w]
      currentLen = w.text.length
      startIdx = idx
    } else {
      current.push(w)
      currentLen = nextLen
    }
  })
  if (current.length > 0) {
    chunks.push({ words: current, startWordIdx: startIdx })
  }
  return chunks
}

function splitTextIntoLineChunks(text: string, maxChars = 30): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const chunks: string[] = []
  let current = ''
  for (const w of words) {
    const next = current ? `${current} ${w}` : w
    if (current && next.length > maxChars) {
      chunks.push(current)
      current = w
    } else {
      current = next
    }
  }
  if (current) chunks.push(current)
  return chunks
}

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
  const prevBlueChunkIdxRef = useRef(0)

  if (!currentLine) return null

  const showDropNotification = isNotificationDropLine(currentLine.lineIndex)
  const isCurrentRightBlue = !showDropNotification && currentLine.lineIndex % 2 === 1

  const currentBlueChunks = useMemo(() => {
    if (!isCurrentRightBlue || currentLine.words.length === 0) return []
    return splitWordsIntoLineChunks(currentLine.words, 30)
  }, [isCurrentRightBlue, currentLine])

  const activeBlueChunkIdx = useMemo(() => {
    if (!isCurrentRightBlue || currentBlueChunks.length === 0 || activeWordIdx < 0) return 0
    let idx = 0
    for (let c = 0; c < currentBlueChunks.length; c++) {
      if (currentBlueChunks[c].startWordIdx <= activeWordIdx) idx = c
    }
    return idx
  }, [isCurrentRightBlue, currentBlueChunks, activeWordIdx])

  // Live-typed text for ONLY the active chunk in the composer (previous chunks already sent!)
  const autoTypedText = useMemo(() => {
    if (!isCurrentRightBlue) return ''
    if (currentLine.words.length > 0) {
      if (activeWordIdx < 0) return ''
      const chunk = currentBlueChunks[activeBlueChunkIdx]
      const startIdx = chunk ? chunk.startWordIdx : 0
      return currentLine.words
        .slice(startIdx, activeWordIdx + 1)
        .map(w => w.text)
        .join(' ')
    }
    return cleanText(currentLine.text)
  }, [isCurrentRightBlue, currentLine, currentBlueChunks, activeBlueChunkIdx, activeWordIdx])

  // Trigger send button pulse whenever a blue chunk wraps & sends OR a blue line finishes
  useEffect(() => {
    const prevIdx = prevLineIdxRef.current
    const prevChunk = prevBlueChunkIdxRef.current
    const lineChanged = prevIdx !== activeLineIdx
    const prevWasBlue = prevIdx >= 0 && !isNotificationDropLine(prevIdx) && prevIdx % 2 === 1
    const chunkWrapped = !lineChanged && isCurrentRightBlue && activeBlueChunkIdx > prevChunk

    prevLineIdxRef.current = activeLineIdx
    prevBlueChunkIdxRef.current = activeBlueChunkIdx

    if ((lineChanged && prevWasBlue) || chunkWrapped) {
      setSendPulse(true)
      const timer = setTimeout(() => setSendPulse(false), 260)
      return () => clearTimeout(timer)
    }
  }, [activeLineIdx, isCurrentRightBlue, activeBlueChunkIdx])

  const handleSendCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) return

    setSendPulse(true)
    playUiSound('send')
    setTimeout(() => setSendPulse(false), 260)

    setCustomMessages(prev => [
      ...prev.slice(-2),
      { id: `custom-${Date.now()}-${Math.random()}`, text: trimmed },
    ])
    setDraft('')
  }

  // Build up to 4 visible single-line bubbles in the chat window:
  // - Long lines split into multiple single-line bubbles stacked below each other (never wrapping!)
  // - Incoming left (gray) lines appear word-by-word across their chunks
  // - Outgoing right (blue) lyric lines appear once typed & sent
  const visibleMessages = useMemo(() => {
    const lyricBubbles: {
      key: string
      text: string
      words?: ProcessedLine['words']
      startWordIdx: number
      isRightBlue: boolean
      isCurrentIncoming: boolean
      time?: number
    }[] = []

    for (let i = activeLineIdx; i >= 0 && lyricBubbles.length < 4; i--) {
      const candidate = processedLines[i]
      if (!candidate) continue
      if (isNotificationDropLine(candidate.lineIndex)) continue

      const isBlue = candidate.lineIndex % 2 === 1
      const isCurBlue = i === activeLineIdx && isBlue
      const isCurIncoming = i === activeLineIdx && !isBlue

      if (candidate.words && candidate.words.length > 0) {
        const chunks = splitWordsIntoLineChunks(candidate.words, 30)
        // Current blue line: send completed chunks immediately; keep active chunk in the composer
        const visibleChunks = isCurBlue
          ? chunks.slice(0, activeBlueChunkIdx)
          : isCurIncoming
            ? chunks.filter((c) => c.startWordIdx <= Math.max(0, activeWordIdx))
            : chunks

        for (let cIdx = visibleChunks.length - 1; cIdx >= 0 && lyricBubbles.length < 4; cIdx--) {
          const chunk = visibleChunks[cIdx]
          lyricBubbles.unshift({
            key: `chat-line-${candidate.lineIndex}-c${cIdx}`,
            text: chunk.words.map((w) => w.text).join(' '),
            words: chunk.words,
            startWordIdx: chunk.startWordIdx,
            isRightBlue: isBlue,
            isCurrentIncoming: isCurIncoming,
            time: candidate.time,
          })
        }
      } else {
        if (isCurBlue) continue
        const chunks = splitTextIntoLineChunks(cleanText(candidate.text), 30)
        for (let cIdx = chunks.length - 1; cIdx >= 0 && lyricBubbles.length < 4; cIdx--) {
          lyricBubbles.unshift({
            key: `chat-line-${candidate.lineIndex}-c${cIdx}`,
            text: chunks[cIdx],
            words: undefined,
            startWordIdx: 0,
            isRightBlue: isBlue,
            isCurrentIncoming: isCurIncoming,
            time: candidate.time,
          })
        }
      }
    }

    const customBubbles = customMessages.flatMap((msg) =>
      splitTextIntoLineChunks(msg.text, 30).map((chunk, cIdx) => ({
        key: `${msg.id}-c${cIdx}`,
        text: chunk,
        words: undefined,
        startWordIdx: 0,
        isRightBlue: true,
        isCurrentIncoming: false,
        time: undefined,
      }))
    )

    return [...lyricBubbles, ...customBubbles].slice(-4)
  }, [processedLines, activeLineIdx, activeWordIdx, activeBlueChunkIdx, customMessages])

  const displayedInputValue = draft.length > 0 ? draft : autoTypedText
  const canSend = displayedInputValue.trim().length > 0
  const resolvedIncomingColor =
    isLight && (!textColor || textColor.toLowerCase() === '#ffffff')
      ? '#1C1C1E'
      : textColor || (isLight ? '#1C1C1E' : '#ffffff')

  const focusTarget: 'notification' | 'composer' | 'chat' = showDropNotification
    ? 'notification'
    : isCurrentRightBlue
      ? 'composer'
      : 'chat'

  const cameraAnimate =
    focusTarget === 'notification'
      ? { scale: 1.04, x: 0, y: 24 }
      : focusTarget === 'composer'
        ? { scale: 1.04, x: 0, y: -20 }
        : { scale: 1, x: 0, y: 0 }

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-auto select-none overflow-hidden">
      {/* ── Dynamic Camera Rig: Pans & Zooms to Notification / Chat / Composer ── */}
      <motion.div
        animate={cameraAnimate}
        transition={{
          type: 'spring',
          stiffness: 200,
          damping: 22,
          mass: 0.9,
        }}
        className="w-full h-full flex flex-col justify-between items-center px-6 sm:px-10 md:px-14 pt-20 sm:pt-24 pb-28 sm:pb-32 origin-center will-change-transform"
      >
      {/* ── Centered Frosted Blur-Glass Notification Drop (Every 6 Lines) ── */}
      <div className="absolute top-16 sm:top-20 inset-x-0 z-40 flex justify-center px-4 pointer-events-none">
        <AnimatePresence mode="wait">
          {showDropNotification && (
            <motion.div
              key={`chat-notif-${currentLine.lineIndex}`}
              initial={{ opacity: 0, y: -110, scale: 0.78, filter: 'blur(12px)' }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                filter: 'blur(0px)',
                transition: {
                  type: 'spring',
                  stiffness: 400,
                  damping: 19,
                  mass: 0.75,
                  opacity: { duration: 0.2, ease: 'easeOut' },
                  filter: { duration: 0.24, ease: 'easeOut' },
                },
              }}
              exit={{
                opacity: 0,
                y: -85,
                scale: 0.88,
                filter: 'blur(10px)',
                transition: { duration: 0.22, ease: 'easeIn' },
              }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => seek(currentLine.time)}
              className="w-full max-w-xl cursor-pointer pointer-events-auto origin-top will-change-[transform,filter,opacity]"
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

      {/* ── Single-Line iPhone iMessage Chat Window (Center-anchored with popLayout so stack stays centered) ── */}
      <div className="flex-1 w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl flex flex-col justify-center space-y-3.5 sm:space-y-4 px-6 sm:px-8 pb-4 pt-12 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          {visibleMessages.map((msg, idx) => {
            const age = visibleMessages.length - 1 - idx
            const aboveBlur = age === 0 ? 0 : age === 1 ? 1.0 : 2.2
            const aboveOpacity = age === 0 ? 1 : age === 1 ? 0.86 : 0.62

            return (
            <motion.div
              key={msg.key}
              layout
              initial={{
                opacity: 0,
                scale: 0.78,
                y: msg.isRightBlue ? 42 : 24,
                filter: 'blur(10px)',
              }}
              animate={{
                opacity: aboveOpacity,
                scale: 1,
                y: 0,
                filter: `blur(${aboveBlur}px)`,
              }}
              exit={{
                opacity: 0,
                scale: 0.88,
                y: -28,
                filter: 'blur(8px)',
              }}
              transition={{
                type: 'spring',
                stiffness: 440,
                damping: 18,
                mass: 0.7,
                filter: { duration: 0.24, ease: 'easeOut' },
                layout: { type: 'spring', stiffness: 320, damping: 24, mass: 0.75 },
              }}
              onClick={() => {
                if (msg.time !== undefined) seek(msg.time)
              }}
              style={{
                transformOrigin: msg.isRightBlue ? 'right center' : 'left center',
              }}
              className={`w-full flex items-center will-change-[transform,filter,opacity] ${
                msg.isRightBlue ? 'justify-end' : 'justify-start'
              }`}
            >
              {/* ── iPhone iMessage Bubble (Fixed Final Width, Never Stretches Per Word) ── */}
              <div
                className={`relative w-fit max-w-full transition-colors duration-200 ${
                  msg.time !== undefined ? 'cursor-pointer' : ''
                } ${
                  msg.isRightBlue
                    ? 'rounded-[28px] sm:rounded-[34px] rounded-br-[6px] bg-[#0A84FF] border border-blue-400/20 text-[#FFFFFF]'
                    : isLight
                      ? 'rounded-[28px] sm:rounded-[34px] rounded-bl-[6px] bg-[#E9E9EB] border border-black/[0.06] text-[#1C1C1E]'
                      : 'rounded-[28px] sm:rounded-[34px] rounded-bl-[6px] bg-[#262629] border border-white/10 text-[#FFFFFF]'
                } px-6 sm:px-8 py-3.5 sm:py-4.5`}
              >
                {msg.isCurrentIncoming && msg.words && msg.words.length > 0 ? (
                  <div className="flex flex-nowrap items-center gap-x-2.5 sm:gap-x-3 leading-snug min-h-[32px] sm:min-h-[38px] justify-start whitespace-nowrap">
                    {msg.words.map((word, wIdx) => {
                      const globalWIdx = msg.startWordIdx + wIdx
                      const isRevealed = activeWordIdx >= globalWIdx
                      const isCurWord = globalWIdx === activeWordIdx
                      return (
                        <motion.span
                          key={`${msg.key}-word-${globalWIdx}`}
                          initial={false}
                          animate={{
                            opacity: isRevealed ? 1 : 0,
                            scale: isRevealed ? (isCurWord ? 1.04 : 1) : 0.88,
                            y: isRevealed ? 0 : 6,
                            filter: isRevealed ? 'blur(0px)' : 'blur(6px)',
                          }}
                          transition={{
                            type: 'spring',
                            stiffness: 440,
                            damping: 22,
                            mass: 0.55,
                            filter: { duration: 0.18, ease: 'easeOut' },
                          }}
                          className={`inline-block whitespace-nowrap text-xl sm:text-2xl md:text-3xl will-change-[transform,filter,opacity] ${
                            isCurWord ? 'font-bold' : 'font-medium opacity-95'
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
                    })}
                  </div>
                ) : (
                  <p
                    className={`whitespace-nowrap text-lg sm:text-xl md:text-2xl font-semibold leading-relaxed tracking-normal ${
                      msg.isRightBlue ? 'text-right' : 'text-left'
                    }`}
                    style={msg.isRightBlue ? undefined : { color: resolvedIncomingColor }}
                  >
                    {msg.text}
                  </p>
                )}
              </div>
            </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

      {/* ── iMessage Composer (Bounces & pops with motion blur as words type) ── */}
      <motion.form
        key={`composer-line-${isCurrentRightBlue ? currentLine.lineIndex : 'idle'}`}
        onSubmit={handleSendCustom}
        initial={isCurrentRightBlue ? { scale: 0.96, y: 8, filter: 'blur(4px)' } : false}
        animate={{ scale: 1, y: 0, filter: 'blur(0px)' }}
        transition={{
          type: 'spring',
          stiffness: 420,
          damping: 20,
          mass: 0.7,
          filter: { duration: 0.2, ease: 'easeOut' },
        }}
        className="w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl mt-4 z-30 px-4 sm:px-6 origin-bottom will-change-[transform,filter]"
      >
        <LiquidGlassSurface
          refraction={18}
          radius={999}
          blur={2}
          className="flex items-center gap-2.5 pl-5 pr-2 py-2"
        >
          <motion.div
            key={displayedInputValue}
            initial={isCurrentRightBlue && displayedInputValue ? { opacity: 0.75, y: 2, filter: 'blur(3px)' } : false}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="flex-1 min-w-0"
          >
            <input
              type="text"
              value={displayedInputValue}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={isCurrentRightBlue ? 'Typing...' : 'iMessage'}
              className={`w-full bg-transparent text-sm sm:text-base focus:outline-none select-text ${
                isLight
                  ? 'text-[#1C1C1E] placeholder:text-black/40'
                  : 'text-[#FFFFFF] placeholder:text-white/35'
              }`}
            />
          </motion.div>
          <motion.button
            type="submit"
            animate={sendPulse ? { scale: [1, 0.84, 1.12, 1] } : { scale: 1 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            disabled={!canSend && !draft.trim()}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
              canSend
                ? 'bg-[#0A84FF] text-white hover:brightness-110 cursor-pointer'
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
      </motion.form>
      </motion.div>
    </div>
  )
})
