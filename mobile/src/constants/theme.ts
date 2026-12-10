/**
 * MusicHub — Dark Glassmorphism Design Tokens
 *
 * Single source of truth. Every screen and component must import from here.
 * No hardcoded color, radius, shadow, or spacing values anywhere else.
 */

// ─── Colors ───────────────────────────────────────────────────────────────────

export const Colors = {
  // Base backgrounds (matches frontend/src/index.css)
  bgBase: '#000000',
  bgSurface: 'rgba(255,255,255,0.03)',     // glass card / list surface
  bgElevated: 'rgba(255,255,255,0.06)',    // elevated glass (modals, inputs)
  bgSheet: '#12121A',                      // bottom sheets — sleek dark glass
  bgOverlay: 'rgba(0,0,0,0.70)',           // dimmer behind sheets/modals
  bgTabBar: '#000000',                     // jet black bottom bar
  cardPanelBg: 'rgba(0,0,0,0.62)',         // hero card bottom frosted panel
  cardEmptyBg: '#1C1C1E',

  // Accent — Premium Apple Music Red/Pink (#FF2D55) matching web app
  accent: '#FF2D55',
  accentMuted: 'rgba(255,45,85,0.14)',
  accentGlow: 'rgba(255,45,85,0.35)',
  accentInk: '#FFFFFF',                   // white text on accent-filled surfaces

  // Text
  textPrimary: '#F0F0F5',
  textSecondary: 'rgba(240,240,245,0.65)',
  textTertiary: 'rgba(240,240,245,0.38)',

  // Borders
  glassBorder: 'rgba(255,255,255,0.10)',   // 1px border on glass elements
  glassBorderStrong: 'rgba(255,255,255,0.18)',

  // Semantic
  danger: '#FF6B6B',
  dangerMuted: 'rgba(255,107,107,0.15)',
  success: '#4ADE80',
  successMuted: 'rgba(74,222,128,0.15)',
  warning: '#FBBF24',

  // Misc
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const

// ─── Glass Preset ─────────────────────────────────────────────────────────────
// Apply to glass-surfaced Views as a spread: { ...GlassStyle }

export const GlassStyle = {
  backgroundColor: Colors.bgSurface,
  borderWidth: 1,
  borderColor: Colors.glassBorder,
} as const

export const GlassElevated = {
  backgroundColor: Colors.bgElevated,
  borderWidth: 1,
  borderColor: Colors.glassBorder,
} as const

// ─── Shadows ──────────────────────────────────────────────────────────────────
// Soft, blurred, low-opacity — no hard offset shadows

export const Shadows = {
  // Used on floating elements: tab bar, modals, MiniPlayer
  float: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 16,
  },
  // Used on cards
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 12,
    elevation: 8,
  },
  // Subtle — artwork, thumbnails
  subtle: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.20,
    shadowRadius: 6,
    elevation: 4,
  },
} as const

// ─── Radii ────────────────────────────────────────────────────────────────────

export const Radii = {
  xs: 4,
  sm: 8,
  base: 12,
  md: 14,
  lg: 18,
  xl: 24,
  hero: 24,    // hero cards / large artwork
  card: 18,    // playlist cards
  thumb: 10,   // list thumbnails
  sheet: 28,   // bottom sheets (top corners only)
  pill: 999,   // full pill: buttons, filter tabs, tab bar
} as const

// ─── Spacing ──────────────────────────────────────────────────────────────────

export const Spacing = {
  xs: 4,
  sm: 8,
  base: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
} as const

import { Platform } from 'react-native'

// ─── Typography & Fonts ───────────────────────────────────────────────────────

export const Fonts = {
  default: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: 'sans-serif',
  }),

  // Spotify-style Full Player Primary Font (Geometric Sans-Serif Bold)
  fullPlayer: Platform.select({
    ios: 'AvenirNext-Bold',
    android: 'sans-serif-heavy',
    default: 'sans-serif',
  }),

  // Spotify-style Full Player Track Title Font (Ultra-Bold / Black Weight)
  fullPlayerTitle: Platform.select({
    ios: 'AvenirNext-Heavy',
    android: 'sans-serif-black',
    default: 'sans-serif',
  }),

  // Heavy Bold Lyrics Font (Spotify / Apple Music Style)
  lyrics: Platform.select({
    ios: 'AvenirNext-Heavy',
    android: 'sans-serif-black',
    default: 'sans-serif',
  }),

  // Subtle / Unfocused Lyrics Font
  lyricsSubtle: Platform.select({
    ios: 'AvenirNext-DemiBold',
    android: 'sans-serif-medium',
    default: 'sans-serif',
  }),
} as const

export const Typography = {
  fontFamily: Fonts.default,
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  },
} as const

export const FontSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
} as const

export const FontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
  black: '900',
} as const


// ─── Layout Constants ─────────────────────────────────────────────────────────

export const TAB_BAR_HEIGHT = 56      // sleek edge-to-edge tab bar height
export const MINI_PLAYER_HEIGHT = 60  // mini player height
export const MINI_PLAYER_MARGIN = 8   // gap above tab bar

/**
 * For an edge-to-edge tab bar, the bottom offset is 0.
 * The total space taken at the bottom of the screen is TAB_BAR_HEIGHT + insetsBottom.
 */
export function tabBarHeight(insetsBottom: number): number {
  return TAB_BAR_HEIGHT + insetsBottom
}

/**
 * Returns the paddingBottom for scrollable screen content so the last item
 * is never obscured by the tab bar or mini player.
 */
export function getBottomPad(insetsBottom: number, hasTrack: boolean): number {
  const tabBar = tabBarHeight(insetsBottom)
  const miniPlayer = hasTrack ? MINI_PLAYER_HEIGHT + MINI_PLAYER_MARGIN : 0
  return tabBar + miniPlayer
}
