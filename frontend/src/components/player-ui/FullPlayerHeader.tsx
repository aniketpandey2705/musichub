import { memo } from 'react'
import { motion } from 'framer-motion'
import { Mic2, Minimize2 } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import { playUiSound } from '@/utils/soundEffects'
import type { FullPlayerHeaderProps } from './types'
import { LyricsCustomizer } from './LyricsCustomizer'

const MODE_OPTIONS: { id: 'experience' | 'aura' | 'depth' | 'airplane' | 'classic'; label: string; title: string }[] = [
  { id: 'experience', label: 'Experience', title: 'Experience Mode (Dynamic Layouts)' },
  { id: 'aura', label: 'Aura', title: 'Aura Mode (Centered Lyrics + Sound Aura)' },
  { id: 'depth', label: 'Depth', title: 'Depth Mode (Z-Axis Motion Blur + Art Glow)' },
  { id: 'airplane', label: 'Airplane', title: 'Airplane Mode (Multi-Direction 3D Flight)' },
  { id: 'classic', label: 'Classic', title: 'Classic Synced Lyrics' },
]

/**
 * FullPlayerHeader
 * Split spatial layout for Immersive Mode:
 * - Top-Center: Floating segmented mode switcher (Experience / Aura / Classic)
 * - Top-Right: Contextual Customize studio + Lyrics toggle + Exit Fullscreen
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
  experienceVisualMode,
  handleVisualModeChange,
  experienceBackgroundMode = 'artcover',
  handleBackgroundModeChange,
  backgroundVideoUrl,
  backgroundVideoName,
  onSelectBackgroundVideo,
  onOpenBackgroundVideoModal,
  onClearBackgroundVideo,
  depthGlassEnabled = true,
  handleDepthGlassChange,
  primaryColor,
}: FullPlayerHeaderProps) {
  const isLight = useThemeStore((s) => s.theme === 'light')

  const glassSurface = isLight
    ? 'bg-white/75 border-black/10 shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
    : 'bg-black/45 border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.6)]'

  return (
    <div className="relative w-full flex items-center justify-end min-h-[40px]">
      {/* Top-Center: Animated Mode Switcher */}
      {showLyrics && (
        <div
          className={`pointer-events-auto absolute left-1/2 -translate-x-1/2 flex items-center p-1 rounded-full backdrop-blur-xl border ${glassSurface}`}
        >
          {MODE_OPTIONS.map((mode) => {
            const isActive = lyricsMode === mode.id
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  if (lyricsMode !== mode.id) playUiSound('chime')
                  setLyricsMode(mode.id)
                }}
                title={mode.title}
                className={`relative px-3.5 py-1 rounded-full text-xs font-medium transition-colors z-10 ${
                  isActive
                    ? isLight
                      ? 'text-[#1C1C1E] font-semibold'
                      : 'text-white font-semibold'
                    : isLight
                      ? 'text-[#1C1C1E]/60 hover:text-[#1C1C1E]'
                      : 'text-white/55 hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="immersive-mode-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-full -z-10 ${
                      isLight ? 'bg-black/10 shadow-sm' : 'bg-white/18 shadow-sm'
                    }`}
                  />
                )}
                {mode.label}
              </button>
            )
          })}
        </div>
      )}

      {/* Top-Right: Studio Customizer & Window Actions */}
      <div
        className={`pointer-events-auto flex items-center gap-1 px-1.5 py-1 rounded-full backdrop-blur-xl border ${glassSurface}`}
      >
        {showLyrics && (lyricsMode === 'experience' || lyricsMode === 'depth' || lyricsMode === 'airplane') && (
          <>
            <LyricsCustomizer
              lyricsMode={lyricsMode}
              lyricsArrangement={lyricsArrangement}
              onArrangementChange={handleArrangementChange}
              textColor={lyricsTextColor}
              onTextColorChange={handleTextColorChange}
              lyricsOffset={lyricsOffset}
              onLyricsOffsetChange={handleLyricsOffsetChange}
              experienceVisualMode={experienceVisualMode}
              onVisualModeChange={handleVisualModeChange}
              experienceBackgroundMode={experienceBackgroundMode}
              onBackgroundModeChange={handleBackgroundModeChange}
              backgroundVideoUrl={backgroundVideoUrl}
              backgroundVideoName={backgroundVideoName}
              onSelectBackgroundVideo={onSelectBackgroundVideo}
              onOpenBackgroundVideoModal={onOpenBackgroundVideoModal}
              onClearBackgroundVideo={onClearBackgroundVideo}
              depthGlassEnabled={depthGlassEnabled}
              onDepthGlassChange={handleDepthGlassChange}
              primaryColor={primaryColor}
            />
            <div className={`w-px h-4 mx-0.5 ${isLight ? 'bg-black/15' : 'bg-white/15'}`} />
          </>
        )}

        <button
          type="button"
          onClick={toggleLyrics}
          className={`flex items-center justify-center h-7 w-7 rounded-full transition-all ${
            showLyrics
              ? isLight
                ? 'bg-black/10 text-[#1C1C1E]'
                : 'bg-white/15 text-white'
              : isLight
                ? 'text-[#1C1C1E]/65 hover:text-[#1C1C1E] hover:bg-black/10'
                : 'text-white/60 hover:text-white hover:bg-white/10'
          }`}
          title="Toggle Lyrics (L)"
          aria-label="Toggle Lyrics"
        >
          <Mic2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          className={`flex items-center justify-center h-7 w-7 rounded-full active:scale-95 transition-all ${
            isLight
              ? 'text-[#1C1C1E]/65 hover:text-[#1C1C1E] hover:bg-black/10'
              : 'text-white/60 hover:text-white hover:bg-white/10'
          }`}
          title="Exit Immersive Mode (E)"
          aria-label="Exit Immersive Mode"
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
})
