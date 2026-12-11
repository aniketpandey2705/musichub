import { memo, useState, useEffect, useMemo, useRef } from 'react'
import { subscribeToPlaybackTime, playbackTimeRef } from '@/utils/usePlaybackTime'
import type { ProcessedLine, ScatterZone, WordTiming, ExperienceLyricsProps } from './types'
import { generateWordPositions, generateRandomZone } from './lyricsUtils'
import { SingleLyricsView } from './SingleLyricsView'
import { CenterLyricsView } from './CenterLyricsView'
import { DepthLyricsView } from './DepthLyricsView'
import { AirplaneLyricsView } from './AirplaneLyricsView'
import { ChatboxLyricsView } from './ChatboxLyricsView'
import { ScatterLyricsView } from './ScatterLyricsView'

/**
 * Experience Mode Lyrics Panel
 * Supports multiple arrangements:
 * - 'single' | 'words': Kinetic procedural single-word view with rack-focus blur on preceding words
 * - 'chatbox': 3-message conversation layout (blue right side, neutral dark left side, matte finish, smooth ease-out)
 * - 'random' (or 'scatter'): Non-repeating spatial layout across safe screen zones
 */
export const ExperienceLyrics = memo(function ExperienceLyrics({
  syncedLines,
  seek,
  songColor = '#FF2D55',
  songSecondaryColor,
  lyricsOffset = 0,
  arrangement = 'random',
  textColor = '#ffffff',
  trackTitle,
  trackArtist,
  trackThumbnail,
}: ExperienceLyricsProps) {
  const [randomSalt, setRandomSalt] = useState(() => Math.random())

  // Pre-process lines with weighted word-to-word timing & procedural safe spatial zones
  const processedLines = useMemo<ProcessedLine[]>(() => {
    let lastZone: ScatterZone | undefined

    // Identify unique speakers across the song
    const speakerMap = new Map<string, 'left' | 'right'>()
    syncedLines.forEach(l => {
      const match = l.text.trim().match(/^([A-Za-z0-9\s_-]{1,16}):\s*/)
      if (match) {
        const spk = match[1].trim().toLowerCase()
        if (!speakerMap.has(spk)) {
          speakerMap.set(spk, speakerMap.size === 0 ? 'left' : 'right')
        }
      }
    })

    return syncedLines.map((line, idx) => {
      const nextTime = idx < syncedLines.length - 1 ? syncedLines[idx + 1].time : line.time + 4.5
      const rawDuration = nextTime - line.time
      const duration = Math.max(1.2, Math.min(8.5, rawDuration))
      
      const zone = generateRandomZone(lastZone)
      lastZone = zone

      let side: 'left' | 'right' = 'left'
      const trimmed = line.text.trim()
      const spkMatch = trimmed.match(/^([A-Za-z0-9\s_-]{1,16}):\s*/)
      if (spkMatch && speakerMap.has(spkMatch[1].trim().toLowerCase())) {
        side = speakerMap.get(spkMatch[1].trim().toLowerCase())!
      } else if (trimmed.startsWith('(') || trimmed.startsWith('[')) {
        side = 'right'
      } else {
        side = 'left'
      }

      const wordsRaw = line.text.trim().split(/\s+/).filter(Boolean)
      const wordPositions = generateWordPositions(wordsRaw)

      if (wordsRaw.length === 0) {
        return {
          lineIndex: idx,
          time: line.time,
          text: line.text,
          duration,
          words: [],
          zone,
          side,
          wordPositions: [{ top: 48, left: 50 }],
        }
      }

      // Weight words by syllable/length for natural vocal cadence
      const weights = wordsRaw.map(w => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length))
      const totalWeight = weights.reduce((acc, curr) => acc + curr, 0)

      const vocalDuration = duration * 0.88
      let accumulatedWeight = 0

      const words: WordTiming[] = wordsRaw.map((word, wIdx) => {
        const startRatio = accumulatedWeight / totalWeight
        accumulatedWeight += weights[wIdx]
        const endRatio = accumulatedWeight / totalWeight

        return {
          text: word,
          startTime: line.time + startRatio * vocalDuration,
          endTime: line.time + endRatio * vocalDuration,
        }
      })

      return {
        lineIndex: idx,
        time: line.time,
        text: line.text,
        duration,
        words,
        zone,
        side,
        wordPositions,
      }
    })
  }, [syncedLines, randomSalt])

  const [activeLineIdx, setActiveLineIdx] = useState(0)
  const [activeWordIdx, setActiveWordIdx] = useState(-1)
  const linesRef = useRef(processedLines)
  linesRef.current = processedLines

  // Re-generate spatial layout if user seeks back to start
  const prevLineIdxForLoop = useRef(0)
  useEffect(() => {
    if (activeLineIdx === 0 && prevLineIdxForLoop.current > 3) {
      setRandomSalt(Math.random())
    }
    prevLineIdxForLoop.current = activeLineIdx
  }, [activeLineIdx])

  const offsetRef = useRef(lyricsOffset)
  offsetRef.current = lyricsOffset

  // Real-time RAF subscriber for word-to-word timing (zero parent re-renders)
  useEffect(() => {
    if (processedLines.length === 0) return

    const handleTimeTick = (currentTime: number) => {
      const lines = linesRef.current
      if (!lines || lines.length === 0) return

      const effectiveTime = currentTime - offsetRef.current

      let currentLineIdx = 0
      for (let i = 0; i < lines.length; i++) {
        if (effectiveTime >= lines[i].time) {
          currentLineIdx = i
        } else {
          break
        }
      }

      setActiveLineIdx(prev => (prev !== currentLineIdx ? currentLineIdx : prev))

      const curLine = lines[currentLineIdx]
      if (curLine && curLine.words.length > 0) {
        let curWordIdx = -1
        for (let j = 0; j < curLine.words.length; j++) {
          const w = curLine.words[j]
          if (effectiveTime >= w.startTime) {
            curWordIdx = j
          } else {
            break
          }
        }
        setActiveWordIdx(prev => (prev !== curWordIdx ? curWordIdx : prev))
      } else {
        setActiveWordIdx(-1)
      }
    }

    const unsubscribe = subscribeToPlaybackTime(handleTimeTick)
    return () => {
      unsubscribe()
    }
  }, [processedLines])

  // Immediate re-evaluation when lyricsOffset changes
  useEffect(() => {
    if (processedLines.length === 0) return
    const lines = linesRef.current
    if (!lines || lines.length === 0) return

    const effectiveTime = playbackTimeRef.current - lyricsOffset

    let currentLineIdx = 0
    for (let i = 0; i < lines.length; i++) {
      if (effectiveTime >= lines[i].time) {
        currentLineIdx = i
      } else {
        break
      }
    }
    setActiveLineIdx(prev => (prev !== currentLineIdx ? currentLineIdx : prev))

    const curLine = lines[currentLineIdx]
    if (curLine && curLine.words.length > 0) {
      let curWordIdx = -1
      for (let j = 0; j < curLine.words.length; j++) {
        if (effectiveTime >= curLine.words[j].startTime) {
          curWordIdx = j
        } else {
          break
        }
      }
      setActiveWordIdx(prev => (prev !== curWordIdx ? curWordIdx : prev))
    } else {
      setActiveWordIdx(-1)
    }
  }, [lyricsOffset, processedLines])

  if (processedLines.length === 0) return null

  // Route between arrangements
  if (arrangement === 'chatbox') {
    return (
      <ChatboxLyricsView
        processedLines={processedLines}
        activeLineIdx={activeLineIdx}
        activeWordIdx={activeWordIdx}
        seek={seek}
        trackArtist={trackArtist}
        trackThumbnail={trackThumbnail}
        textColor={textColor}
      />
    )
  }

  if (arrangement === 'single' || arrangement === 'words') {
    return (
      <SingleLyricsView
        processedLines={processedLines}
        activeLineIdx={activeLineIdx}
        activeWordIdx={activeWordIdx}
        seek={seek}
        songColor={songColor}
        songSecondaryColor={songSecondaryColor}
        textColor={textColor}
      />
    )
  }

  if (arrangement === 'center') {
    return (
      <CenterLyricsView
        processedLines={processedLines}
        activeLineIdx={activeLineIdx}
        activeWordIdx={activeWordIdx}
        seek={seek}
        textColor={textColor}
        songColor={songColor}
      />
    )
  }

  if (arrangement === 'depth') {
    return (
      <DepthLyricsView
        processedLines={processedLines}
        activeLineIdx={activeLineIdx}
        activeWordIdx={activeWordIdx}
        lyricsOffset={lyricsOffset}
        seek={seek}
        textColor={textColor}
        songColor={songColor}
        songSecondaryColor={songSecondaryColor}
      />
    )
  }

  if (arrangement === 'airplane') {
    return (
      <AirplaneLyricsView
        processedLines={processedLines}
        activeLineIdx={activeLineIdx}
        activeWordIdx={activeWordIdx}
        lyricsOffset={lyricsOffset}
        seek={seek}
        textColor={textColor}
        songColor={songColor}
        songSecondaryColor={songSecondaryColor}
      />
    )
  }

  // Default / 'random' / 'scatter' layout
  return (
    <ScatterLyricsView
      processedLines={processedLines}
      activeLineIdx={activeLineIdx}
      activeWordIdx={activeWordIdx}
      seek={seek}
      songColor={songColor}
      textColor={textColor}
    />
  )
})
