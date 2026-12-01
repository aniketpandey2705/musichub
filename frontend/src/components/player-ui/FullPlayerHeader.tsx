import { memo } from 'react'
import { Mic2, Minimize2 } from 'lucide-react'
import type { FullPlayerHeaderProps } from './types'
import { LyricsCustomizer } from './LyricsCustomizer'

/**
 * FullPlayerHeader
 * Top island control capsule for Immersive Mode:
 * - Mode toggle (Experience vs Classic)
 * - Retractable Lyrics Customizer (Style, Text Color, Timing Sync)
 * - Lyrics on/off toggle and fullscreen exit
 */
export const FullPlayerHeader = memo(function FullPlayerHeader({
  showLyrics,
  lyricsMode,
  setLyricsMode,
  toggleLyrics,
  toggleFullscreen,
  lyricsArrangement,
  handleArrangementChange,
  lyricsTextColor,
  handleTextColorChange,
  lyricsOffset,
  handleLyricsOffsetChange,
  primaryColor,
}: FullPlayerHeaderProps) {
  return (
    <div className="flex items-center gap-2 p-1.5 rounded-full bg-black/60 border border-white/10 backdrop-blur-2xl shadow-2xl">
      {showLyrics && (
        <>
          {/* Mode Switcher: Clean Minimalist Segmented Pill */}
          <div className="flex items-center bg-white/[0.08] p-0.5 rounded-full border border-white/5">
            <button
              type="button"
              onClick={() => setLyricsMode('experience')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                lyricsMode === 'experience'
                  ? 'bg-white/20 text-white shadow-sm font-semibold'
                  : 'text-white/60 hover:text-white'
              }`}
              title="Experience Mode"
            >
              Experience
            </button>
            <button
              type="button"
              onClick={() => setLyricsMode('classic')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                lyricsMode === 'classic'
                  ? 'bg-white/20 text-white shadow-sm font-semibold'
                  : 'text-white/60 hover:text-white'
              }`}
              title="Classic Mode"
            >
              Classic
            </button>
          </div>

          {/* Retractable Style & Settings Menu */}
          {lyricsMode === 'experience' && (
            <LyricsCustomizer
              lyricsArrangement={lyricsArrangement}
              onArrangementChange={handleArrangementChange}
              textColor={lyricsTextColor}
              onTextColorChange={handleTextColorChange}
              lyricsOffset={lyricsOffset}
              onLyricsOffsetChange={handleLyricsOffsetChange}
              primaryColor={primaryColor}
            />
          )}

          {/* Subtle Hairline Divider */}
          <div className="w-px h-4 bg-white/15 mx-0.5" />
        </>
      )}

      {/* Lyrics Toggle Button */}
      <button
        onClick={toggleLyrics}
        className={`flex items-center justify-center h-8 w-8 rounded-full transition-all ${
          showLyrics 
            ? 'bg-white/20 text-white' 
            : 'text-white/60 hover:text-white hover:bg-white/10'
        }`}
        title="Toggle Lyrics (L)"
        aria-label="Toggle Lyrics"
      >
        <Mic2 className="h-4 w-4" />
      </button>

      {/* Exit Fullscreen Button */}
      <button
        onClick={toggleFullscreen}
        className="flex items-center justify-center h-8 w-8 rounded-full text-white/60 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
        title="Exit Immersive Mode (E)"
        aria-label="Exit Immersive Mode"
      >
        <Minimize2 className="h-4 w-4" />
      </button>
    </div>
  )
})
