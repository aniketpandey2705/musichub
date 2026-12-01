import { memo, useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { LyricsCustomizerProps } from './types'
import type { LyricsArrangement } from '../experience/types'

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
 * Retractable Lyrics Customizer
 * Unobtrusive pill button that expands into a clean, dark-glass card for
 * selecting arrangement, text color, and timing sync without any decorative SVG clutter.
 */
export const LyricsCustomizer = memo(function LyricsCustomizer({
  lyricsArrangement,
  onArrangementChange,
  textColor,
  onTextColorChange,
  lyricsOffset,
  onLyricsOffsetChange,
  primaryColor,
}: LyricsCustomizerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const arrangementLabel =
    lyricsArrangement === 'chatbox'
      ? 'Chatbox'
      : lyricsArrangement === 'single' || lyricsArrangement === 'words'
        ? 'Words'
        : 'Random'

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all select-none ${
          isOpen
            ? 'bg-white/20 text-white'
            : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white border border-white/10'
        }`}
        title="Lyrics Settings"
        aria-expanded={isOpen}
      >
        <span 
          className="w-2 h-2 rounded-full border border-white/40 shrink-0"
          style={{ backgroundColor: textColor }}
        />
        <span>{arrangementLabel}</span>
        <span className="text-[10px] text-white/40 ml-0.5 leading-none">
          {isOpen ? '▴' : '▾'}
        </span>
      </button>

      {/* Retractable Settings Card */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute top-full mt-2.5 right-0 w-64 p-3 rounded-2xl bg-[#121214]/95 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50 flex flex-col gap-3 select-none text-white"
          >
            {/* 1. Arrangement */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-semibold text-white/40 tracking-wider uppercase">Arrangement</span>
              <div className="grid grid-cols-3 gap-1 bg-white/[0.06] p-1 rounded-xl border border-white/5">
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
                      className={`py-1 text-xs font-medium rounded-lg transition-all text-center ${
                        isSelected
                          ? 'bg-white/20 text-white font-semibold shadow-sm'
                          : 'text-white/60 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 2. Text Color */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-white/40 tracking-wider uppercase">Text Color</span>
                <button
                  type="button"
                  onClick={() => onTextColorChange('#ffffff')}
                  className="text-[10px] text-white/40 hover:text-white transition-colors"
                >
                  Reset
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  {PRESET_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => onTextColorChange(color)}
                      className={`w-5 h-5 rounded-full transition-transform hover:scale-110 ${
                        textColor.toLowerCase() === color.toLowerCase()
                          ? 'ring-2 ring-white ring-offset-1 ring-offset-black scale-105'
                          : 'border border-white/20'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  {primaryColor && (
                    <button
                      type="button"
                      onClick={() => onTextColorChange(primaryColor)}
                      className={`w-5 h-5 rounded-full transition-transform hover:scale-110 ${
                        textColor.toLowerCase() === primaryColor.toLowerCase()
                          ? 'ring-2 ring-white ring-offset-1 ring-offset-black scale-105'
                          : 'border border-white/20'
                      }`}
                      style={{ backgroundColor: primaryColor }}
                      title="Theme Accent"
                    />
                  )}
                </div>

                {/* Clean Native Color Picker Trigger */}
                <label 
                  className="relative flex items-center justify-center w-5 h-5 rounded-full cursor-pointer overflow-hidden border border-white/30 hover:border-white transition-all shrink-0"
                  title="Pick Custom Color"
                >
                  <input
                    type="color"
                    value={textColor.startsWith('#') ? textColor : '#ffffff'}
                    onChange={(e) => onTextColorChange(e.target.value)}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  />
                  <span className="text-[10px] font-bold text-white/70 leading-none">+</span>
                </label>
              </div>
            </div>

            {/* 3. Subtitle Sync Offset */}
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <span className="text-[10px] font-semibold text-white/40 tracking-wider uppercase">Sync Delay</span>
              <div className="flex items-center gap-1 bg-white/[0.06] px-1.5 py-0.5 rounded-full border border-white/5">
                <button
                  type="button"
                  onClick={() => onLyricsOffsetChange(Math.max(-10, Math.round((lyricsOffset - 0.2) * 10) / 10))}
                  className="w-5 h-5 flex items-center justify-center text-xs text-white/60 hover:text-white transition-colors"
                  title="Earlier (-0.2s)"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => onLyricsOffsetChange(0)}
                  className="px-1 text-[11px] font-mono font-medium text-white/80 hover:text-white"
                  title="Click to reset (0.0s)"
                >
                  {lyricsOffset === 0 ? '0.0s' : `${lyricsOffset > 0 ? '+' : ''}${lyricsOffset.toFixed(1)}s`}
                </button>
                <button
                  type="button"
                  onClick={() => onLyricsOffsetChange(Math.min(10, Math.round((lyricsOffset + 0.2) * 10) / 10))}
                  className="w-5 h-5 flex items-center justify-center text-xs text-white/60 hover:text-white transition-colors"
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
