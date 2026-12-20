import { memo, useRef, useState, useEffect } from 'react'
import { useLyricsSync } from '@/utils/usePlaybackTime'
import type { SyncedLyricsPanelProps } from './types'

/** Synced lyrics panel — manages its own time subscription via RAF without parent re-renders */
export const SyncedLyricsPanel = memo(function SyncedLyricsPanel({
  syncedLines,
  seek,
  isImmersive,
  lyricsOffset = 0,
}: SyncedLyricsPanelProps) {
  const lyricsContainerRef = useRef<HTMLDivElement>(null)
  const [activeLineIndex, setActiveLineIndex] = useState(-1)

  // RAF-driven lyrics sync — never causes parent re-render
  useLyricsSync(syncedLines, setActiveLineIndex, lyricsOffset)

  // Smooth scroll-velocity blur via CSS variable (zero React re-renders)
  useEffect(() => {
    const container = lyricsContainerRef.current
    if (!container) return

    let lastScrollTop = container.scrollTop
    let scrollBlur = 0
    let rafId = 0

    const onScroll = () => {
      const curr = container.scrollTop
      const delta = Math.abs(curr - lastScrollTop)
      lastScrollTop = curr
      // Map scroll delta to subtle 0..4px motion blur
      scrollBlur = Math.min(4.0, Math.max(scrollBlur, delta * 0.085))
    }

    const tick = () => {
      if (scrollBlur > 0.05) {
        scrollBlur *= 0.84
        container.style.setProperty('--scroll-blur', `${scrollBlur.toFixed(2)}px`)
      } else if (scrollBlur !== 0) {
        scrollBlur = 0
        container.style.setProperty('--scroll-blur', '0px')
      }
      rafId = requestAnimationFrame(tick)
    }

    container.addEventListener('scroll', onScroll, { passive: true })
    rafId = requestAnimationFrame(tick)
    return () => {
      container.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(rafId)
    }
  }, [])

  // Auto-scroll to active line
  useEffect(() => {
    if (activeLineIndex >= 0 && lyricsContainerRef.current) {
      const activeEl = lyricsContainerRef.current.children[activeLineIndex] as HTMLElement | undefined
      if (activeEl) {
        const container = lyricsContainerRef.current
        const containerHeight = container.clientHeight
        const elementOffset = activeEl.offsetTop
        const elementHeight = activeEl.offsetHeight

        container.scrollTo({
          top: elementOffset - containerHeight / 2 + elementHeight / 2,
          behavior: 'smooth',
        })
      }
    }
  }, [activeLineIndex])

  return (
    <div
      ref={lyricsContainerRef}
      className={`overflow-y-auto space-y-5 sm:space-y-6 scroll-smooth no-scrollbar ${
        isImmersive
          ? 'flex flex-col items-center text-center w-full max-w-4xl mx-auto h-full px-6 py-[28vh]'
          : 'flex-1 pr-6 py-24 max-h-[60vh] lg:max-h-[600px]'
      }`}
      style={{
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)',
        maskImage:
          'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)',
        ['--scroll-blur' as any]: '0px',
      }}
      onWheel={(e) => e.stopPropagation()}
    >
      {syncedLines.map((line, index) => {
        const isActive = index === activeLineIndex
        const dist = activeLineIndex >= 0 ? Math.abs(index - activeLineIndex) : Math.min(index, 3)
        const isPast = activeLineIndex >= 0 && index < activeLineIndex

        const baseBlur = isActive
          ? 0
          : dist === 1
            ? 1.1
            : dist === 2
              ? 2.3
              : 3.6

        const lineScale = isActive
          ? isImmersive
            ? 1.1
            : 1.04
          : dist === 1
            ? 0.95
            : dist === 2
              ? 0.9
              : 0.86

        const lineOpacity = isActive
          ? 1
          : dist === 1
            ? isPast
              ? 0.44
              : 0.56
            : dist === 2
              ? 0.3
              : 0.17

        const shiftX = !isImmersive && isActive ? 10 : 0
        const shiftY = !isImmersive && !isActive ? (isPast ? -2 : 2) : 0

        return (
          <p
            key={index}
            onClick={() => seek(line.time)}
            style={{
              transform: `translate3d(${shiftX}px, ${shiftY}px, 0) scale(${lineScale})`,
              opacity: lineOpacity,
              filter: isActive
                ? 'blur(calc(var(--scroll-blur, 0px) * 0.25))'
                : `blur(calc(${baseBlur}px + var(--scroll-blur, 0px)))`,
              textShadow: isActive ? '0 4px 28px rgba(255,255,255,0.24)' : 'none',
              transition:
                'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), opacity 650ms cubic-bezier(0.22, 1, 0.36, 1), filter 650ms cubic-bezier(0.22, 1, 0.36, 1), color 450ms ease',
            }}
            className={`cursor-pointer transform-gpu will-change-[transform,filter,opacity] select-none ${
              isImmersive ? 'origin-center' : 'origin-left'
            } text-2xl sm:text-[32px] sm:leading-[1.38] font-extrabold tracking-tight ${
              isActive
                ? 'text-white'
                : 'text-white/85 hover:!opacity-95 hover:!blur-none'
            }`}
          >
            {line.text}
          </p>
        )
      })}
    </div>
  )
})
