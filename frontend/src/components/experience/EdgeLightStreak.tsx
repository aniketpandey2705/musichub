import { memo } from 'react'

export interface EdgeLightStreakProps {
  active?: boolean
  primaryColor?: string
  secondaryColor?: string
}

/**
 * Luminous Edge Light Streak
 * A high-velocity rotating laser beam sweeping around the perimeter of the screen
 * - Expanded long gradient comet tail
 * - ZERO static lines or borders — only the moving light streak itself is visible
 * - Themed with the song's extracted color palette
 */
export const EdgeLightStreak = memo(function EdgeLightStreak({
  active = true,
  primaryColor = '#FF2D55',
  secondaryColor = '#FF6B81',
}: EdgeLightStreakProps) {
  if (!active) return null

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-30 select-none">
      {/* Soothing Outer Neon Glow Layer */}
      <div 
        className="w-full h-full relative"
        style={{
          filter: `drop-shadow(0 0 8px ${primaryColor}99) drop-shadow(0 0 20px ${primaryColor}55)`,
        }}
      >
        {/* Masked Border Container (Only the 3px perimeter is rendered; zero static lines) */}
        <div className="w-full h-full relative overflow-hidden edge-beam-container">
          {/* Smooth, soothing rotating beam with seamless tapered gradient */}
          <div
            className="absolute inset-[-150%] streak-beam-spin pointer-events-none"
            style={{
              background: `conic-gradient(from 0deg at 50% 50%, 
                transparent 0deg, 
                transparent 180deg, 
                ${primaryColor}00 180deg, 
                ${primaryColor}12 210deg, 
                ${primaryColor}35 245deg, 
                ${secondaryColor}70 285deg, 
                ${secondaryColor} 320deg, 
                ${primaryColor} 344deg, 
                #FFFFFF 352deg, 
                ${primaryColor} 357deg, 
                transparent 360deg
              )`,
            }}
          />
        </div>
      </div>
    </div>
  )
})
