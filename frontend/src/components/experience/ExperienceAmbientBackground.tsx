import { memo } from 'react'

export interface ExperienceAmbientBackgroundProps {
  active?: boolean
  primaryColor?: string
  secondaryColor?: string
}

/**
 * Living ambient fluid gradient background for Experience Mode
 * Multi-layer animated aurora mesh that gently floats, morphs, and flows
 * across the screen, reacting to the song's primary & secondary palette.
 */
export const ExperienceAmbientBackground = memo(function ExperienceAmbientBackground({
  active = true,
  primaryColor = '#FF2D55',
  secondaryColor = '#FF6B81',
}: ExperienceAmbientBackgroundProps) {
  if (!active) return null

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 select-none">
      {/* Deep Dark Base Layer */}
      <div className="absolute inset-0 bg-[#060609]" />

      {/* Moving Fluid Aurora Mesh Layer with hardware-accelerated blur */}
      <div 
        className="absolute inset-[-20%] w-[140%] h-[140%] opacity-80"
        style={{
          filter: 'blur(80px) saturate(2.0)',
          transform: 'translateZ(0)',
        }}
      >
        {/* Orb 1: Primary Color - Top Left to Center Floating Orbit */}
        <div
          className="absolute top-[8%] left-[12%] w-[58vw] h-[58vw] max-w-[900px] max-h-[900px] rounded-full aurora-orb-1"
          style={{
            background: `radial-gradient(circle, ${primaryColor}85 0%, ${primaryColor}35 45%, transparent 70%)`,
          }}
        />

        {/* Orb 2: Secondary Color - Bottom Right to Center Counter Orbit */}
        <div
          className="absolute bottom-[8%] right-[12%] w-[52vw] h-[52vw] max-w-[850px] max-h-[850px] rounded-full aurora-orb-2"
          style={{
            background: `radial-gradient(circle, ${secondaryColor}80 0%, ${secondaryColor}30 45%, transparent 70%)`,
          }}
        />

        {/* Orb 3: Luminous Core Pulse - Center Drift */}
        <div
          className="absolute top-[30%] left-[28%] w-[48vw] h-[48vw] max-w-[750px] max-h-[750px] rounded-full aurora-orb-3"
          style={{
            background: `radial-gradient(circle, ${primaryColor}70 0%, ${secondaryColor}35 40%, transparent 70%)`,
          }}
        />

        {/* Orb 4: Warm Floating Accent across Bottom Left */}
        <div
          className="absolute bottom-[18%] left-[8%] w-[42vw] h-[42vw] max-w-[650px] max-h-[650px] rounded-full aurora-orb-4"
          style={{
            background: `radial-gradient(circle, ${secondaryColor}60 0%, transparent 65%)`,
          }}
        />
      </div>

      {/* Subtle Dark Vignette & Gradient Mesh Overlay for Maximum Lyric Contrast */}
      <div 
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.15) 20%, rgba(0,0,0,0.55) 70%, rgba(0,0,0,0.88) 100%)',
        }}
      />
    </div>
  )
})
