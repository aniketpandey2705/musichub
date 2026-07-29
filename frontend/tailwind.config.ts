import type { Config } from 'tailwindcss'

// MusicHub Design Tokens — warm, earthy, analog/tape-and-vinyl identity
// All component colors must reference these tokens; no ad-hoc hex values in components.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Humanist sans for body/UI; tabular numerals from font-variant-numeric
        sans: ['Inter', 'system-ui', 'sans-serif'],
        // Display/brand use: slightly wider tracking, warm feel
        display: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // ── Surfaces (warm dark neutrals — worn leather / dark walnut / cassette shell)
        bg: {
          base:     '#13100e', // deepest surface — warm near-black with brown undertone
          surface:  '#1a1612', // sidebar, cards, secondary surfaces
          elevated: '#221d18', // modals, player bar, raised panels
          overlay:  '#2d2620', // tooltips, dropdowns, hover overlays
        },
        // ── Borders
        border: {
          subtle:  '#2d2620', // hairlines, dividers — almost invisible
          default: '#3d342b', // standard borders
          strong:  '#524539', // emphasis, focus-adjacent
        },
        // ── Text
        text: {
          primary:   '#f0e8dc', // warm off-white — aged paper
          secondary: '#b5a898', // warm medium gray
          tertiary:  '#7d6e61', // subdued labels, timestamps
        },
        // ── Accent — muted burnt amber / faded vinyl-rust
        // Used ONLY for: active/playing state, primary actions, progress/volume fill
        accent: {
          DEFAULT: '#c8773a', // burnt amber
          hover:   '#d9894a', // lighter for hover states
          muted:   'rgba(200,119,58,0.14)', // translucent tint for backgrounds
          ink:     '#1a0e05', // text ON the accent color (dark brown)
        },
        // ── Semantic colors — desaturated to sit in warm palette
        success: '#5a9e72', // muted sage green
        danger:  '#c45a5a', // muted terracotta red
        warning: '#b5893a', // muted warm amber
        // Legacy aliases kept for backward compat
        semantic: {
          success: '#5a9e72',
          error:   '#c45a5a',
          warning: '#b5893a',
        },
      },
      borderRadius: {
        sm:      '4px',
        DEFAULT: '6px',
        md:      '8px',
        lg:      '12px',
        xl:      '16px',
      },
      // Modular type scale (Major Third, 1.25×)
      fontSize: {
        '2xs': ['0.694rem', { lineHeight: '1rem' }],
        xs:    ['0.833rem', { lineHeight: '1.125rem' }],
        sm:    ['1rem',     { lineHeight: '1.5rem' }],
        base:  ['1rem',     { lineHeight: '1.5rem' }],
        md:    ['1.2rem',   { lineHeight: '1.75rem' }],
        lg:    ['1.44rem',  { lineHeight: '2rem' }],
        xl:    ['1.728rem', { lineHeight: '2.25rem' }],
        '2xl': ['2.074rem', { lineHeight: '2.5rem' }],
        '3xl': ['2.488rem', { lineHeight: '3rem' }],
      },
      // 4/8px spacing grid (Tailwind default is 4px per unit — already correct)
      boxShadow: {
        card:    '0 1px 3px rgba(0,0,0,0.35), 0 1px 2px rgba(0,0,0,0.2)',
        elevated:'0 4px 16px rgba(0,0,0,0.5), 0 2px 6px rgba(0,0,0,0.3)',
        player:  '0 -2px 20px rgba(0,0,0,0.6)',
      },
      keyframes: {
        'needle-drop': {
          '0%':   { transform: 'rotate(-25deg)' },
          '60%':  { transform: 'rotate(8deg)' },
          '80%':  { transform: 'rotate(2deg)' },
          '100%': { transform: 'rotate(5deg)' },
        },
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to:   { transform: 'rotate(360deg)' },
        },
        'pulse-warm': {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0.5' },
        },
      },
      animation: {
        'needle-drop': 'needle-drop 0.6s ease-out forwards',
        'spin-slow':   'spin-slow 3s linear infinite',
        'pulse-warm':  'pulse-warm 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config
