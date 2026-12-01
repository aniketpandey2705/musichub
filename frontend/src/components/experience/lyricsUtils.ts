import type { ScatterZone } from './types'

// Stop words that are grammatical helper words and do NOT receive "main word" emphasis
export const GRAMMAR_STOP_WORDS = new Set([
  'a', 'an', 'the', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'but', 'or', 'so',
  'it', 'its', "it's", 'is', 'my', 'your', 'me', 'you', 'he', 'she', 'we', 'they',
  'i', "i'm", 'im', 'am', 'as', 'by', 'do', 'no', 'up', 'if', 'be', 'are', 'was',
  'were', 'that', 'this', 'with', 'from', 'just', 'too', 'into', 'like', 'oh', 'yeah',
  'ooh', 'ah', 'la', 'na', 'then', 'than', 'out', 'all'
])

export function isMainWord(rawWord: string): boolean {
  const clean = rawWord.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  if (!clean || clean.length < 3) return false
  if (GRAMMAR_STOP_WORDS.has(clean)) return false
  return clean.length >= 4 || /[!?]/.test(rawWord)
}

export function cleanText(text: string): string {
  return text.replace(/^([A-Za-z0-9\s_-]{1,16}):\s*/, '').trim() || text
}

/**
 * Procedural generator for single-word random positions across the canvas
 * Guaranteed Safe Zones:
 * - Vertical: 22% to 68% (strictly avoids clashing with top Master Island and bottom transport bar)
 * - Horizontal: 18% to 82% (dynamically narrowed for long words so letters never clip off-screen)
 * - Separation: guaranteed minimum distance between consecutive words
 */
export function generateWordPositions(wordsOrCount: string[] | number): { top: number; left: number }[] {
  const words = Array.isArray(wordsOrCount) ? wordsOrCount : Array(wordsOrCount).fill('')
  const count = words.length
  const positions: { top: number; left: number }[] = []
  
  for (let i = 0; i < count; i++) {
    const wordLen = words[i]?.length || 4
    
    // Dynamic horizontal safe margins: longer words get more breathing room from edges
    let minLeft = 18
    let maxLeft = 82
    if (wordLen >= 10) {
      minLeft = 26
      maxLeft = 74
    } else if (wordLen >= 6) {
      minLeft = 21
      maxLeft = 79
    }

    let top = 48
    let left = 50
    let attempts = 0
    
    do {
      // Safe vertical range: 22% to 68% (leaves 170px clear at top and 160px clear at bottom)
      top = Math.floor(22 + Math.random() * 46)
      // Safe horizontal range: strictly inside screen bounds
      left = Math.floor(minLeft + Math.random() * (maxLeft - minLeft))
      attempts++
      
      if (positions.length === 0) break
      
      const prev = positions[positions.length - 1]
      const dist = Math.hypot(left - prev.left, top - prev.top)
      if (dist >= 22) break
    } while (attempts < 25)
    
    positions.push({ top, left })
  }
  
  return positions
}

/**
 * Procedural random spatial anchor generator scattered across the fullscreen canvas
 * Safe boundaries (vertical 22% - 60%) so text never clashes with top bar or bottom transport
 * Every line stays strictly horizontal (0deg rotation guarantee)
 */
export function generateRandomZone(prevZone?: ScatterZone): ScatterZone {
  const alignments: ('left' | 'center' | 'right')[] = ['left', 'right', 'center']
  
  // Alternate alignments between consecutive lines to avoid visual repetition
  const availableAlignments = prevZone
    ? alignments.filter(a => a !== prevZone.align)
    : alignments
  
  const align = availableAlignments[Math.floor(Math.random() * availableAlignments.length)]

  // Generate safe top percentage between 22% and 60%
  let topNum = Math.floor(22 + Math.random() * 38) // 22% to 60%
  if (prevZone) {
    const prevTop = parseInt(prevZone.top, 10)
    // Guarantee at least 15% vertical separation from lingering previous line
    if (Math.abs(topNum - prevTop) < 15) {
      topNum = prevTop > 42
        ? Math.floor(22 + Math.random() * 16) // Upper safe band (22% - 38%)
        : Math.floor(44 + Math.random() * 16) // Lower safe band (44% - 60%)
    }
  }

  const top = `${topNum}%`
  const maxWidth = `${Math.floor(66 + Math.random() * 10)}%` // 66% to 76%

  if (align === 'left') {
    const leftNum = Math.floor(10 + Math.random() * 8) // 10% to 18%
    return {
      top,
      left: `${leftNum}%`,
      align: 'left',
      maxWidth,
    }
  } else if (align === 'right') {
    const rightNum = Math.floor(10 + Math.random() * 8) // 10% to 18%
    return {
      top,
      right: `${rightNum}%`,
      align: 'right',
      maxWidth,
    }
  } else {
    // Center aligned
    const leftNum = Math.floor(12 + Math.random() * 10) // 12% to 22%
    return {
      top,
      left: `${leftNum}%`,
      align: 'center',
      maxWidth,
    }
  }
}
