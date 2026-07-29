/**
 * MusicHub Design Tokens — React Native translation of the web app's Tailwind theme.
 * All component styles MUST reference these tokens; no ad-hoc hex values in components.
 * Source of truth: frontend/tailwind.config.ts in the web app.
 */

export const Colors = {
  // ── Surfaces (warm dark neutrals — worn leather / dark walnut / cassette shell)
  bgBase:     '#13100e', // deepest surface — warm near-black
  bgSurface:  '#1a1612', // cards, secondary surfaces
  bgElevated: '#221d18', // modals, player bar, raised panels
  bgOverlay:  '#2d2620', // tooltips, menus, hover overlays

  // ── Borders
  borderSubtle:  '#2d2620',
  borderDefault: '#3d342b',
  borderStrong:  '#524539',

  // ── Text
  textPrimary:   '#f0e8dc', // warm off-white — aged paper
  textSecondary: '#b5a898', // warm medium gray
  textTertiary:  '#7d6e61', // subdued labels, timestamps

  // ── Accent — burnt amber / faded vinyl-rust
  accent:      '#c8773a',
  accentHover: '#d9894a',
  accentMuted: 'rgba(200,119,58,0.14)',
  accentInk:   '#1a0e05', // text ON the accent color

  // ── Semantic
  success: '#5a9e72',
  danger:  '#c45a5a',
  warning: '#b5893a',

  // ── Transparent utility
  transparent: 'transparent',
  black:       '#000000',
  white:       '#ffffff',
} as const

export const Spacing = {
  xs:   4,
  sm:   8,
  md:   12,
  base: 16,
  lg:   20,
  xl:   24,
  '2xl': 32,
  '3xl': 48,
  '4xl': 64,
} as const

export const Radii = {
  sm:  4,
  md:  8,
  lg:  12,
  xl:  16,
  full: 9999,
} as const

export const FontSizes = {
  '2xs': 10,
  xs:    12,
  sm:    13,
  base:  14,
  md:    16,
  lg:    18,
  xl:    20,
  '2xl': 24,
  '3xl': 28,
} as const

export const FontWeights = {
  regular:  '400' as const,
  medium:   '500' as const,
  semibold: '600' as const,
  bold:     '700' as const,
}

export const Shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 3,
  },
  elevated: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  player: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 12,
  },
} as const

export const TAB_BAR_HEIGHT = 60
export const MINI_PLAYER_HEIGHT = 68
