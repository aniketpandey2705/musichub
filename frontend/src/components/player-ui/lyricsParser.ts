import type { SyncedLine } from './types'

export function parseLrcLyrics(lrcText: string | null, durationSec: number = 180): SyncedLine[] {
  if (!lrcText) return []

  // Check offset header e.g. [offset:500] or [offset:-200]
  let offsetSec = 0
  const offsetMatch = /\[offset\s*:\s*([+-]?\d+)\]/i.exec(lrcText)
  if (offsetMatch) {
    offsetSec = parseInt(offsetMatch[1], 10) / 1000
  }

  const lines = lrcText.split('\n')
  const parsed: SyncedLine[] = []
  const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:[\.:](\d{1,3}))?\]/g

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    const matches: { min: number; sec: number; ms: number }[] = []
    let match: RegExpExecArray | null
    timeTagRegex.lastIndex = 0

    while ((match = timeTagRegex.exec(trimmed)) !== null) {
      const min = parseInt(match[1], 10)
      const sec = parseInt(match[2], 10)
      const msStr = match[3] || '0'
      const ms = msStr.length === 2 ? parseInt(msStr, 10) * 10 : parseInt(msStr.padEnd(3, '0').slice(0, 3), 10)
      matches.push({ min, sec, ms })
    }

    if (matches.length > 0) {
      const text = trimmed.replace(/\[\d{1,2}:\d{2}(?:[\.:]\d{1,3})?\]/g, '').trim()
      if (text) {
        for (const m of matches) {
          const rawTime = m.min * 60 + m.sec + m.ms / 1000
          const time = Math.max(0, rawTime - offsetSec)
          parsed.push({ time, text })
        }
      }
    }
  }

  parsed.sort((a, b) => a.time - b.time)
  if (parsed.length > 0) return parsed

  // Plaintext fallback: spread evenly
  const plainLines = lrcText
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0 && !l.startsWith('[ar:') && !l.startsWith('[ti:') && !l.startsWith('[al:') && !l.startsWith('[by:'))

  if (plainLines.length === 0) return []

  const total = plainLines.length
  const dur = durationSec > 0 ? durationSec : 180
  return plainLines.map((text, idx) => ({
    time: (idx / total) * dur,
    text,
  }))
}
