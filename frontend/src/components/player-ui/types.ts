import type { Track } from '@/stores/playerStore'
import type { LyricsArrangement } from '../experience/types'

export interface SyncedLine {
  time: number
  text: string
}

export interface FullPlayerHeaderProps {
  showLyrics: boolean
  lyricsMode: 'experience' | 'classic'
  setLyricsMode: (mode: 'experience' | 'classic') => void
  toggleLyrics: () => void
  toggleFullscreen: () => void
  lyricsArrangement: LyricsArrangement
  handleArrangementChange: (arr: LyricsArrangement) => void
  lyricsTextColor: string
  handleTextColorChange: (color: string) => void
  lyricsOffset: number
  handleLyricsOffsetChange: (offset: number) => void
  primaryColor?: string
}

export interface LyricsCustomizerProps {
  lyricsArrangement: LyricsArrangement
  onArrangementChange: (arr: LyricsArrangement) => void
  textColor: string
  onTextColorChange: (color: string) => void
  lyricsOffset: number
  onLyricsOffsetChange: (offset: number) => void
  primaryColor?: string
}

export interface SyncedLyricsPanelProps {
  syncedLines: SyncedLine[]
  seek: (t: number) => void
  isImmersive?: boolean
  lyricsOffset?: number
}

export interface FullPlayerArtworkProps {
  track: Track
  isStreamError: boolean
  showLyrics: boolean
  isTransitioning: boolean
  isImmersive: boolean
}

export interface FullPlayerScrubberProps {
  trackDuration: number
  canPlay: boolean
  seek: (t: number) => void
  highlights?: { timestamp: number; count: number; is_liked_by_me?: boolean }[]
}

export interface FullPlayerTransportProps {
  isPlaying: boolean
  isLoading: boolean
  canPlay: boolean
  track?: Track | null
  showLyrics: boolean
  isImmersive: boolean
}
