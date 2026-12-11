import { memo, useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SlidersHorizontal } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import type { LyricsCustomizerProps } from './types'
import type { LyricsArrangement, ExperienceVisualMode } from '../experience/types'

const PRESET_COLORS = [
  '#ffffff',
  '#ffd000',
  '#00e676',
  '#00f0ff',
  '#3b82f6',
  '#a855f7',
  '#ff2d55',
]

/**
 * Clean, proportional settings popover for Experience & Aura modes.
 * Uses crisp typography and segmented controls without decorative icons.
 */
export const LyricsCustomizer = memo(function LyricsCustomizer({
  lyricsMode = 'experience',
  lyricsArrangement,
  onArrangementChange,
  textColor,
  onTextColorChange,
  lyricsOffset,
  onLyricsOffsetChange,
  experienceVisualMode = 'streak',
  onVisualModeChange,
  depthGlassEnabled = true,
  onDepthGlassChange,
  primaryColor,
}: LyricsCustomizerProps) {
  const isLight = useThemeStore((s) => s.theme === 'light')
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleEscape)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  const trackCls = isLight
    ? 'bg-neutral-100 border-neutral-200/80'
    : 'bg-white/[0.06] border-white/[0.06]'

  const labelCls = `text-[10px] font-semibold tracking-wider uppercase ${
    isLight ? 'text-neutral-500' : 'text-white/40'
  }`

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all select-none ${
          isOpen
            ? isLight
              ? 'bg-black/10 text-[#1C1C1E]'
              : 'bg-white/20 text-white'
            : isLight
              ? 'hover:bg-black/5 text-[#1C1C1E]/75 hover:text-[#1C1C1E]'
              : 'hover:bg-white/10 text-white/75 hover:text-white'
        }`}
        title="Customize Visuals & Lyrics"
        aria-expanded={isOpen}
      >
        <span
          className={`w-2 h-2 rounded-full border shrink-0 ${isLight ? 'border-neutral-400' : 'border-white/40'}`}
          style={{ backgroundColor: textColor }}
        />
        <SlidersHorizontal className="w-3.5 h-3.5" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={`absolute top-full mt-2.5 right-0 w-[268px] p-3.5 rounded-xl backdrop-blur-2xl border z-50 flex flex-col gap-3 select-none ${
              isLight
                ? 'bg-white/95 border-neutral-200 shadow-[0_20px_50px_rgba(0,0,0,0.14)] text-neutral-900'
                : 'bg-[#121215]/95 border-white/[0.09] shadow-[0_20px_50px_rgba(0,0,0,0.8)] text-white'
            }`}
          >
            {lyricsMode === 'aura' || lyricsMode === 'depth' || lyricsMode === 'airplane' ? (
              <div className="flex flex-col gap-2">
                <div
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] font-medium ${trackCls} ${
                    isLight ? 'text-neutral-700' : 'text-white/75'
                  }`}
                >
                  <span>
                    {lyricsMode === 'depth'
                      ? 'Z-Axis Motion Blur'
                      : lyricsMode === 'airplane'
                        ? '3D Multi-Direction Flight'
                        : 'Centered Stage'}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider opacity-55">
                    {lyricsMode === 'depth'
                      ? 'Art Glow'
                      : lyricsMode === 'airplane'
                        ? 'Airplane'
                        : 'Word Sync'}
                  </span>
                </div>
                {(lyricsMode === 'depth' || lyricsMode === 'airplane') && onDepthGlassChange && (
                  <div className="flex items-center justify-between gap-2">
                    <span className={labelCls}>Glass Ripples</span>
                    <button
                      type="button"
                      onClick={() => onDepthGlassChange(!depthGlassEnabled)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold border transition-all ${
                        depthGlassEnabled
                          ? isLight
                            ? 'bg-neutral-900 text-white border-neutral-900'
                            : 'bg-white/20 text-white border-white/25'
                          : isLight
                            ? 'bg-neutral-100 text-neutral-500 border-neutral-200'
                            : 'bg-white/[0.04] text-white/45 border-white/10'
                      }`}
                    >
                      {depthGlassEnabled ? 'On' : 'Off'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                {onVisualModeChange && (
                  <div className="flex flex-col gap-1.5">
                    <span className={labelCls}>Edge Visual</span>
                    <div className={`grid grid-cols-2 gap-0.5 p-0.5 rounded-lg border ${trackCls}`}>
                      {[
                        { id: 'streak', label: 'Edge Line' },
                        { id: 'aura', label: 'Sound Aura' },
                      ].map((opt) => {
                        const isSelected = experienceVisualMode === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onVisualModeChange(opt.id as ExperienceVisualMode)}
                            className={`py-1.5 text-xs font-medium rounded-md transition-all text-center ${
                              isSelected
                                ? isLight
                                  ? 'bg-white text-neutral-900 font-semibold shadow-sm'
                                  : 'bg-white/18 text-white font-semibold shadow-sm'
                                : isLight
                                  ? 'text-neutral-600 hover:text-neutral-900'
                                  : 'text-white/55 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <span className={labelCls}>Lyrics Layout</span>
                  <div className={`grid grid-cols-3 gap-0.5 p-0.5 rounded-lg border ${trackCls}`}>
                    {[
                      { id: 'random', label: 'Random' },
                      { id: 'chatbox', label: 'Chatbox' },
                      { id: 'single', label: 'Words' },
                    ].map((opt) => {
                      const isSelected =
                        opt.id === 'single'
                          ? lyricsArrangement === 'single' || lyricsArrangement === 'words'
                          : lyricsArrangement === opt.id

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onArrangementChange(opt.id as LyricsArrangement)}
                          className={`py-1.5 text-xs font-medium rounded-md transition-all text-center ${
                            isSelected
                              ? isLight
                                ? 'bg-white text-neutral-900 font-semibold shadow-sm'
                                : 'bg-white/18 text-white font-semibold shadow-sm'
                              : isLight
                                ? 'text-neutral-600 hover:text-neutral-900'
                                : 'text-white/55 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            )}

            {/* Text Color */}
            <div className="flex flex-col gap-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className={labelCls}>Text Color</span>
                <button
                  type="button"
                  onClick={() => onTextColorChange(isLight ? '#1c1c1e' : '#ffffff')}
                  className={`text-[10px] transition-colors ${
                    isLight ? 'text-neutral-500 hover:text-neutral-900' : 'text-white/45 hover:text-white'
                  }`}
                >
                  Reset
                </button>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => onTextColorChange(color)}
                    className={`w-[18px] h-[18px] rounded-full transition-transform hover:scale-110 ${
                      textColor.toLowerCase() === color.toLowerCase()
                        ? isLight
                          ? 'ring-2 ring-neutral-800 ring-offset-1 ring-offset-white scale-110'
                          : 'ring-2 ring-white ring-offset-1 ring-offset-[#121215] scale-110'
                        : isLight
                          ? 'border border-neutral-300'
                          : 'border border-white/20'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
                {primaryColor && (
                  <button
                    type="button"
                    onClick={() => onTextColorChange(primaryColor)}
                    className={`w-[18px] h-[18px] rounded-full transition-transform hover:scale-110 ${
                      textColor.toLowerCase() === primaryColor.toLowerCase()
                        ? isLight
                          ? 'ring-2 ring-neutral-800 ring-offset-1 ring-offset-white scale-110'
                          : 'ring-2 ring-white ring-offset-1 ring-offset-[#121215] scale-110'
                        : isLight
                          ? 'border border-neutral-300'
                          : 'border border-white/20'
                    }`}
                    style={{ backgroundColor: primaryColor }}
                    title="Song Accent"
                  />
                )}
                <label
                  className={`relative flex items-center justify-center w-[18px] h-[18px] rounded-full cursor-pointer overflow-hidden border transition-all ${
                    isLight
                      ? 'border-neutral-300 hover:border-neutral-700'
                      : 'border-white/30 hover:border-white'
                  }`}
                  title="Custom Color"
                >
                  <input
                    type="color"
                    value={textColor.startsWith('#') ? textColor : '#ffffff'}
                    onChange={(e) => onTextColorChange(e.target.value)}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  />
                  <span className="text-[10px] font-bold leading-none">+</span>
                </label>
              </div>
            </div>

            {/* Sync Delay */}
            <div
              className={`flex items-center justify-between pt-2.5 border-t ${
                isLight ? 'border-neutral-200' : 'border-white/[0.08]'
              }`}
            >
              <span className={labelCls}>Sync Delay</span>
              <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md border ${trackCls}`}>
                <button
                  type="button"
                  onClick={() =>
                    onLyricsOffsetChange(Math.max(-10, Math.round((lyricsOffset - 0.2) * 10) / 10))
                  }
                  className={`w-5 h-5 flex items-center justify-center text-xs transition-colors ${
                    isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'
                  }`}
                  title="Earlier (-0.2s)"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => onLyricsOffsetChange(0)}
                  className={`px-1 text-[11px] font-mono font-medium ${
                    isLight ? 'text-neutral-800 hover:text-neutral-950' : 'text-white/85 hover:text-white'
                  }`}
                  title="Click to reset (0.0s)"
                >
                  {lyricsOffset === 0
                    ? '0.0s'
                    : `${lyricsOffset > 0 ? '+' : ''}${lyricsOffset.toFixed(1)}s`}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onLyricsOffsetChange(Math.min(10, Math.round((lyricsOffset + 0.2) * 10) / 10))
                  }
                  className={`w-5 h-5 flex items-center justify-center text-xs transition-colors ${
                    isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-white/60 hover:text-white'
                  }`}
                  title="Later (+0.2s)"
                >
                  +
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
})
