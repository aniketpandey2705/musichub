export type LyricsArrangement = 'random' | 'chatbox' | 'single' | 'words' | 'scatter' | 'center' | 'depth' | 'airplane'
export type ExperienceVisualMode = 'streak' | 'aura'
export type ExperienceBackgroundMode = 'black' | 'gradient' | 'artcover' | 'glitch'

export interface SyncedLine {
  time: number
  text: string
}

export interface WordTiming {
  text: string
  startTime: number
  endTime: number
}

export interface ScatterZone {
  top: string
  left?: string
  right?: string
  align: 'left' | 'center' | 'right'
  maxWidth: string
}

export interface ProcessedLine {
  lineIndex: number
  time: number
  text: string
  duration: number
  words: WordTiming[]
  zone: ScatterZone
  side: 'left' | 'right'
  wordPositions: { top: number; left: number }[]
}

export interface ExperienceLyricsProps {
  syncedLines: SyncedLine[]
  seek: (time: number) => void
  isImmersive?: boolean
  songColor?: string
  songSecondaryColor?: string
  lyricsOffset?: number
  arrangement?: LyricsArrangement
  textColor?: string
  trackTitle?: string
  trackArtist?: string
  trackThumbnail?: string
}
