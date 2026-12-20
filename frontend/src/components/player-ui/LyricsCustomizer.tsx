import { memo, useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SlidersHorizontal } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import { playUiSound } from '@/utils/soundEffects'
import type { LyricsCustomizerProps } from './types'
import type { LyricsArrangement, ExperienceVisualMode, ExperienceBackgroundMode } from '../experience/types'

const PRESET_COLORS = [
  '#ffffff',
  '#e4e4e7',
  '#fde047',
  '#38bdf8',
  '#fb7185',
]

const MODE_META: Record<string, { title: string; subtitle: string }> = {
  experience: {
    title: 'Experience',
    subtitle: 'Customize layout, backdrop & timing',
  },
  depth: {
    title: 'Depth',
    subtitle: 'Z-axis perspective lyrics & backdrop',
  },
  airplane: {
    title: 'Airplane',
    subtitle: 'Multi-direction 3D flight & backdrop',
  },
}

/**
 * Unified Studio Customizer for Experience, Depth, and Airplane modes.
 * Uses pure CSS visual swatch tiles, clear hierarchy, and high-contrast segmented controls.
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
  experienceBackgroundMode = 'artcover',
  onBackgroundModeChange,
  backgroundVideoUrl,
  backgroundVideoName,
  onSelectBackgroundVideo,
  onOpenBackgroundVideoModal,
  onClearBackgroundVideo,
  depthGlassEnabled = true,
  onDepthGlassChange,
  primaryColor = '#FF2D55',
}: LyricsCustomizerProps) {
  const isLight = useThemeStore((s) => s.theme === 'light')
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)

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
    ? 'bg-neutral-100/90 border-neutral-200/80'
    : 'bg-white/[0.05] border-white/[0.07]'

  const dividerCls = isLight ? 'border-neutral-200/80' : 'border-white/[0.07]'

  const labelCls = `text-[10px] font-semibold tracking-[0.08em] uppercase ${
    isLight ? 'text-neutral-500' : 'text-white/45'
  }`

  const meta = MODE_META[lyricsMode] ?? MODE_META.experience

  const isVideoMode = Boolean(backgroundVideoUrl)
  const backgroundOptions: {
    id: ExperienceBackgroundMode
    label: string
    swatchStyle: React.CSSProperties
  }[] = isVideoMode
    ? [
        {
          id: 'artcover',
          label: 'Blur',
          swatchStyle: {
            background: `radial-gradient(circle at 24% 30%, ${primaryColor}cc 0%, transparent 58%), radial-gradient(circle at 78% 72%, rgba(255,255,255,0.28) 0%, transparent 52%), #111116`,
            borderRadius: '10px',
          },
        },
        {
          id: 'glitch',
          label: 'Glitch',
          swatchStyle: {
            background: `linear-gradient(180deg, #0b0b0f 0%, #0b0b0f 100%)`,
            borderRadius: '10px',
          },
        },
      ]
    : [
        {
          id: 'black',
          label: 'Black',
          swatchStyle: {
            background: 'linear-gradient(160deg, #0c0c0f 0%, #030304 100%)',
            borderRadius: '10px',
          },
        },
        {
          id: 'gradient',
          label: 'Gradient',
          swatchStyle: {
            background: `linear-gradient(105deg, ${primaryColor}d0 0%, ${primaryColor}50 42%, #09090b 92%)`,
            borderRadius: '10px',
          },
        },
        {
          id: 'artcover',
          label: 'Glass',
          swatchStyle: {
            background: `radial-gradient(circle at 24% 30%, ${primaryColor}cc 0%, transparent 58%), radial-gradient(circle at 78% 72%, rgba(255,255,255,0.28) 0%, transparent 52%), #111116`,
            borderRadius: '10px',
          },
        },
        {
          id: 'glitch',
          label: 'Glitch',
          swatchStyle: {
            background: `linear-gradient(180deg, #0b0b0f 0%, #0b0b0f 100%)`,
            borderRadius: '10px',
          },
        },
      ]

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
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute top-full mt-2.5 right-0 w-[296px] p-4 rounded-2xl backdrop-blur-2xl border z-50 flex flex-col gap-3.5 select-none ${
              isLight
                ? 'bg-white/95 border-neutral-200/90 shadow-[0_24px_60px_rgba(0,0,0,0.14)] text-neutral-900'
                : 'bg-[#111114]/95 border-white/[0.1] shadow-[0_24px_64px_rgba(0,0,0,0.85)] text-white'
            }`}
          >
            {/* Header */}
            <div className={`pb-2.5 border-b ${dividerCls}`}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={lyricsMode}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                >
                  <p className="text-xs font-bold tracking-tight leading-none">{meta.title} Studio</p>
                  <p className={`mt-1 text-[11px] leading-tight ${isLight ? 'text-neutral-500' : 'text-white/45'}`}>
                    {meta.subtitle}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Lyrics Layout (Experience mode only) */}
            <AnimatePresence initial={false}>
              {lyricsMode === 'experience' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-1.5">
                    <span className={labelCls}>Lyrics Style</span>
                    <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl border ${trackCls}`}>
                      {[
                        { id: 'random', label: 'Scatter' },
                        { id: 'chatbox', label: 'Chatbox' },
                        { id: 'single', label: 'Words' },
                      ].map((opt) => {
                        const isSelected =
                          opt.id === 'single'
                            ? lyricsArrangement === 'single' || lyricsArrangement === 'words'
                            : lyricsArrangement === opt.id

                        return (
                          <motion.button
                            key={opt.id}
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() => {
                              playUiSound('tap')
                              onArrangementChange(opt.id as LyricsArrangement)
                            }}
                            className={`relative py-1.5 text-xs rounded-lg transition-colors text-center z-10 ${
                              isSelected
                                ? isLight
                                  ? 'text-white font-semibold'
                                  : 'text-neutral-950 font-semibold'
                                : isLight
                                  ? 'text-neutral-600 hover:text-neutral-900 font-medium'
                                  : 'text-white/60 hover:text-white font-medium'
                            }`}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="customizer-layout-pill"
                                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                                className={`absolute inset-0 rounded-lg -z-10 shadow-sm ${
                                  isLight ? 'bg-neutral-900' : 'bg-white'
                                }`}
                              />
                            )}
                            {opt.label}
                          </motion.button>
                        )
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Background (4-column clean miniature screen preview strip) */}
            {onBackgroundModeChange && (
              <div className="flex flex-col gap-2">
                <span className={labelCls}>
                  {isVideoMode ? 'Video Mode' : 'Background'}
                </span>
                <div className={`grid ${isVideoMode ? 'grid-cols-2' : 'grid-cols-4'} gap-1.5`}>
                  {backgroundOptions.map((opt) => {
                    const isSelected = experienceBackgroundMode === opt.id
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          playUiSound('tap')
                          onBackgroundModeChange(opt.id)
                        }}
                        style={{ borderRadius: '10px' }}
                        className="group flex flex-col items-center gap-1.5 focus:outline-none"
                      >
                        <span
                          className={`relative w-full h-10 overflow-hidden flex flex-col items-center justify-center gap-1 transition-colors border ${
                            isSelected
                              ? 'border-transparent'
                              : isLight
                                ? 'border-neutral-200 group-hover:border-neutral-400'
                                : 'border-white/15 group-hover:border-white/35'
                          }`}
                          style={opt.swatchStyle}
                        >
                          {isSelected && (
                            <motion.span
                              layoutId="customizer-bg-ring"
                              transition={{ type: 'spring', stiffness: 440, damping: 30 }}
                              style={{ borderRadius: '10px' }}
                              className={`pointer-events-none absolute inset-0 border-2 ${
                                isLight ? 'border-neutral-900' : 'border-white'
                              }`}
                            />
                          )}
                          {opt.id === 'glitch' ? (
                            <>
                              <span className="absolute right-1.5 top-1.5 w-3.5 h-2.5 bg-white/90" />
                              <span
                                className="absolute left-1 bottom-2 w-6 h-[2px]"
                                style={{ backgroundColor: primaryColor }}
                              />
                              <span className="w-6 h-[2.5px] rounded-full bg-white/85" />
                            </>
                          ) : (
                            <>
                              <span className="w-6 h-[2.5px] rounded-full bg-white/85" />
                              <span className="w-4 h-[2px] rounded-full bg-white/40" />
                            </>
                          )}
                        </span>
                        <span
                          className={`text-[10px] leading-none transition-colors ${
                            isSelected
                              ? isLight
                                ? 'text-neutral-900 font-semibold'
                                : 'text-white font-semibold'
                              : isLight
                                ? 'text-neutral-500 group-hover:text-neutral-800 font-medium'
                                : 'text-white/50 group-hover:text-white/80 font-medium'
                          }`}
                        >
                          {opt.label}
                        </span>
                      </motion.button>
                    )
                  })}
                </div>

                <AnimatePresence initial={false}>
                  {experienceBackgroundMode === 'artcover' && onDepthGlassChange && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="flex items-center justify-between pt-1">
                        <span className={`text-[11px] font-medium ${isLight ? 'text-neutral-600' : 'text-white/70'}`}>
                          Glass Ripples
                        </span>
                        <motion.button
                          type="button"
                          role="switch"
                          aria-checked={depthGlassEnabled}
                          whileTap={{ scale: 0.94 }}
                          onClick={() => {
                            playUiSound(!depthGlassEnabled ? 'toggleOn' : 'toggleOff')
                            onDepthGlassChange(!depthGlassEnabled)
                          }}
                          className={`relative flex items-center w-9 h-5 p-[3px] rounded-full transition-colors duration-200 ${
                            depthGlassEnabled
                              ? 'bg-[#FF2D55]'
                              : isLight
                                ? 'bg-neutral-300'
                                : 'bg-white/15'
                          }`}
                        >
                          <motion.span
                            layout
                            animate={{ x: depthGlassEnabled ? 16 : 0 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                            className="block w-3.5 h-3.5 rounded-full bg-white shadow-sm"
                          />
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Backdrop Source: Artcover vs Local Video */}
                {onSelectBackgroundVideo && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          playUiSound('toggleOn')
                          onSelectBackgroundVideo(file)
                        }
                        e.target.value = ''
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-medium ${isLight ? 'text-neutral-600' : 'text-white/70'}`}>
                        Source
                      </span>
                      <div className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg border ${trackCls}`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (backgroundVideoUrl && onClearBackgroundVideo) {
                              playUiSound('toggleOff')
                              onClearBackgroundVideo()
                            }
                          }}
                          className={`px-2.5 py-1 text-[10px] rounded-md transition-colors ${
                            !backgroundVideoUrl
                              ? isLight
                                ? 'bg-neutral-900 text-white font-semibold'
                                : 'bg-white text-neutral-950 font-semibold'
                              : isLight
                                ? 'text-neutral-600 hover:text-neutral-900 font-medium'
                                : 'text-white/60 hover:text-white font-medium'
                          }`}
                        >
                          Artcover
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playUiSound('tap')
                            if (onOpenBackgroundVideoModal) {
                              setIsOpen(false)
                              onOpenBackgroundVideoModal()
                            } else {
                              videoInputRef.current?.click()
                            }
                          }}
                          className={`px-2.5 py-1 text-[10px] rounded-md transition-colors ${
                            backgroundVideoUrl
                              ? isLight
                                ? 'bg-neutral-900 text-white font-semibold'
                                : 'bg-white text-neutral-950 font-semibold'
                              : isLight
                                ? 'text-neutral-600 hover:text-neutral-900 font-medium'
                                : 'text-white/60 hover:text-white font-medium'
                          }`}
                        >
                          Video
                        </button>
                      </div>
                    </div>
                    {backgroundVideoUrl && (
                      <div
                        className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border text-[10px] ${trackCls}`}
                      >
                        <span className={`truncate ${isLight ? 'text-neutral-700' : 'text-white/75'}`}>
                          {backgroundVideoName || 'Custom video'}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              playUiSound('tap')
                              if (onOpenBackgroundVideoModal) {
                                setIsOpen(false)
                                onOpenBackgroundVideoModal()
                              } else {
                                videoInputRef.current?.click()
                              }
                            }}
                            className={`font-semibold transition-colors ${
                              isLight ? 'text-neutral-600 hover:text-neutral-950' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            Change
                          </button>
                          {onClearBackgroundVideo && (
                            <button
                              type="button"
                              onClick={() => {
                                playUiSound('toggleOff')
                                onClearBackgroundVideo()
                              }}
                              className="font-semibold text-red-400 hover:text-red-300 transition-colors"
                              aria-label="Remove video background"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Border Glow */}
            {onVisualModeChange && (
              <div className="flex flex-col gap-1.5">
                <span className={labelCls}>Border Glow</span>
                <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${trackCls}`}>
                  {[
                    { id: 'streak', label: 'Edge Line' },
                    { id: 'aura', label: 'Sound Aura' },
                  ].map((opt) => {
                    const isSelected = experienceVisualMode === opt.id
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          playUiSound('tap')
                          onVisualModeChange(opt.id as ExperienceVisualMode)
                        }}
                        className={`relative py-1.5 text-xs rounded-lg transition-colors text-center z-10 ${
                          isSelected
                            ? isLight
                              ? 'text-white font-semibold'
                              : 'text-neutral-950 font-semibold'
                            : isLight
                              ? 'text-neutral-600 hover:text-neutral-900 font-medium'
                              : 'text-white/60 hover:text-white font-medium'
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="customizer-edge-pill"
                            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                            className={`absolute inset-0 rounded-lg -z-10 shadow-sm ${
                              isLight ? 'bg-neutral-900' : 'bg-white'
                            }`}
                          />
                        )}
                        {opt.label}
                      </motion.button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Text Color & Sync Timing */}
            <div className={`flex flex-col gap-3 pt-2.5 border-t ${dividerCls}`}>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Text Color</span>
                  <button
                    type="button"
                    onClick={() => onTextColorChange(isLight ? '#1c1c1e' : '#ffffff')}
                    className={`text-[10px] font-medium transition-colors ${
                      isLight ? 'text-neutral-500 hover:text-neutral-900' : 'text-white/45 hover:text-white'
                    }`}
                  >
                    Reset
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {PRESET_COLORS.map((color) => {
                    const isSelected = textColor.toLowerCase() === color.toLowerCase()
                    return (
                      <motion.button
                        key={color}
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => onTextColorChange(color)}
                        className={`relative w-[18px] h-[18px] rounded-full transition-transform hover:scale-110 ${
                          isLight ? 'border border-neutral-300' : 'border border-white/20'
                        }`}
                        style={{ backgroundColor: color }}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="customizer-color-ring"
                            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
                            className={`pointer-events-none absolute -inset-[3.5px] rounded-full border-[1.5px] ${
                              isLight ? 'border-neutral-900' : 'border-white'
                            }`}
                          />
                        )}
                      </motion.button>
                    )
                  })}
                  {primaryColor && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      onClick={() => onTextColorChange(primaryColor)}
                      className={`relative w-[18px] h-[18px] rounded-full transition-transform hover:scale-110 ${
                        isLight ? 'border border-neutral-300' : 'border border-white/20'
                      }`}
                      style={{ backgroundColor: primaryColor }}
                      title="Song Accent"
                    >
                      {textColor.toLowerCase() === primaryColor.toLowerCase() && (
                        <motion.span
                          layoutId="customizer-color-ring"
                          transition={{ type: 'spring', stiffness: 480, damping: 30 }}
                          className={`pointer-events-none absolute -inset-[3.5px] rounded-full border-[1.5px] ${
                            isLight ? 'border-neutral-900' : 'border-white'
                          }`}
                        />
                      )}
                    </motion.button>
                  )}
                  <label
                    className={`ml-auto relative flex items-center justify-center w-[20px] h-[20px] rounded-full cursor-pointer overflow-hidden border transition-all ${
                      isLight
                        ? 'border-neutral-300 bg-neutral-100 hover:border-neutral-700'
                        : 'border-white/20 bg-white/[0.06] hover:border-white/60'
                    }`}
                    title="Custom Color"
                  >
                    <input
                      type="color"
                      value={textColor.startsWith('#') ? textColor : '#ffffff'}
                      onChange={(e) => onTextColorChange(e.target.value)}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                    />
                    <span className="text-[11px] font-semibold leading-none">+</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className={labelCls}>Sync Delay</span>
                <div
                  style={{ borderRadius: '10px' }}
                  className={`inline-flex items-center overflow-hidden border ${trackCls}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('step')
                      onLyricsOffsetChange(Math.max(-10, Math.round((lyricsOffset - 0.2) * 10) / 10))
                    }}
                    className={`w-7 h-6 flex items-center justify-center text-xs font-medium transition-colors ${
                      isLight
                        ? 'text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-900'
                        : 'text-white/60 hover:bg-white/10 hover:text-white'
                    }`}
                    title="Earlier (-0.2s)"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => onLyricsOffsetChange(0)}
                    className={`px-2.5 h-6 text-[11px] font-mono tabular-nums font-semibold border-x ${dividerCls} ${
                      isLight ? 'text-neutral-800 hover:text-neutral-950' : 'text-white/90 hover:text-white'
                    }`}
                    title="Click to reset (0.0s)"
                  >
                    {lyricsOffset === 0
                      ? '0.0s'
                      : `${lyricsOffset > 0 ? '+' : ''}${lyricsOffset.toFixed(1)}s`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('step')
                      onLyricsOffsetChange(Math.min(10, Math.round((lyricsOffset + 0.2) * 10) / 10))
                    }}
                    className={`w-7 h-6 flex items-center justify-center text-xs font-medium transition-colors ${
                      isLight
                        ? 'text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-900'
                        : 'text-white/60 hover:bg-white/10 hover:text-white'
                    }`}
                    title="Later (+0.2s)"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
})
