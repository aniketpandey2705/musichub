/**
 * Strict Adaptive Neo-Brutalist tokens for mobile.
 */

export const Colors = {
  black: '#000000',
  white: '#FFFFFF',
  accent: '#FF4747',
  accentInk: '#FFFFFF',
  accentMuted: '#FFDADA',
  textPrimary: '#000000',
  textSecondary: '#4A4A4A',
  textTertiary: '#757575',
  borderDefault: '#000000',
  danger: '#EF476F',
  bgSurface: '#FFFFFF',
  bgElevated: '#FFFFFF',
  borderSubtle: '#000000',
  bgBase: '#FDF9F1',
  bgOverlay: 'rgba(0,0,0,0.6)',
  borderStrong: '#000000',
  success: '#06D6A0',
} as const;

export const BorderWidths = {
  base: 3,
  lg: 5,
} as const;

export const Radii = {
  sm: 8,
  base: 12,
  md: 14,
  lg: 16,
  xl: 20,
} as const;

export const Shadows = {
  base: {
    shadowColor: '#111111',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  lg: {
    shadowColor: '#111111',
    shadowOffset: { width: 8, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 8,
  },
  pressed: {
    shadowColor: '#111111',
    shadowOffset: { width: 1, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 1,
  }
} as const;

export const Typography = {
  fontFamily: 'System', 
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  }
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  base: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
} as const;

export const FontSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
} as const;

export const FontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
} as const;

export const TAB_BAR_HEIGHT = 64;
export const MINI_PLAYER_HEIGHT = 64;
