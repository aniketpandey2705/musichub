import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        player: ['"Montserrat"', '"Plus Jakarta Sans"', '"Circular"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        lyrics: ['"Plus Jakarta Sans"', '"Montserrat"', '"Circular"', '-apple-system', 'sans-serif'],
      },
      colors: {
        white: 'rgb(var(--color-white) / <alpha-value>)',
        black: 'rgb(var(--color-black) / <alpha-value>)',
        'bg-base':    'var(--bg-base)',
        'bg-surface': 'var(--bg-surface)',
        'bg-elevated':'var(--bg-elevated)',
        'bg-sheet':   'var(--bg-sheet)',
        'accent':     'rgb(255 45 85 / <alpha-value>)',
        'accent-ink': '#FFFFFF',
        'text-primary':   'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'text-tertiary':  'var(--text-tertiary)',
        'glass-border':       'var(--glass-border)',
        'glass-border-strong':'var(--glass-border-strong)',
        'danger':  '#FF6B6B',
        'success': '#4ADE80',
        'warning': '#FBBF24',
      },
      borderRadius: {
        'thumb': '10px',
        'card':  '18px',
        'hero':  '24px',
        'sheet': '28px',
        'pill':  '9999px',
        'nb':    '12px',
        'nb-lg': '16px',
        'nb-xl': '20px',
        'sm': '8px',
        'md': '14px',
        'lg': '18px',
        'xl': '24px',
      },
      borderWidth: {
        '1': '1px',
        'hair': '0.5px',
      },
      boxShadow: {
        'float':       'var(--shadow-float)',
        'card':        'var(--shadow-card)',
        'queue':       'var(--shadow-queue)',
        'subtle':      '0 2px 6px rgba(0, 0, 0, 0.1)',
        'accent-glow': '0 0 16px rgba(250, 36, 60, 0.35)',
        'mini-player': 'var(--shadow-mini-player)',
      },
      spacing: {
        'xs':   '4px',
        'sm':   '8px',
        'base': '16px',
        'md':   '20px',
        'lg':   '24px',
        'xl':   '32px',
        '2xl':  '48px',
        '3xl':  '64px',
      },
      keyframes: {
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to:   { transform: 'rotate(360deg)' },
        },
        'equalizer': {
          '0%, 100%': { transform: 'scaleY(0.29)'  },
          '50%':      { transform: 'scaleY(1)' },
        },
        'equalizer-2': {
          '0%, 100%': { transform: 'scaleY(0.71)' },
          '50%':      { transform: 'scaleY(0.29)'  },
        },
        'equalizer-3': {
          '0%, 100%': { transform: 'scaleY(0.5)' },
          '50%':      { transform: 'scaleY(1)' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        'shimmer': {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0'  },
        },
        'pulse-glow': {
          '0%, 100%': { boxShadow: '0 0 8px rgba(250, 36, 60, 0.3)' },
          '50%':      { boxShadow: '0 0 20px rgba(250, 36, 60, 0.6)' },
        },
      },
      animation: {
        'spin-slow':    'spin-slow 8s linear infinite',
        'equalizer':    'equalizer 0.7s ease-in-out infinite',
        'equalizer-2':  'equalizer-2 0.7s ease-in-out infinite 0.15s',
        'equalizer-3':  'equalizer-3 0.7s ease-in-out infinite 0.3s',
        'fade-up':      'fade-up 0.25s ease-out both',
        'shimmer':      'shimmer 1.8s linear infinite',
        'pulse-glow':   'pulse-glow 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config
