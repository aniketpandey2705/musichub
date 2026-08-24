import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        player: ['"Montserrat"', '"Plus Jakarta Sans"', '"Circular"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        lyrics: ['"Plus Jakarta Sans"', '"Montserrat"', '"Circular"', '-apple-system', 'sans-serif'],
      },
      colors: {
        'bg-base': '#000000',
        'bg-surface': 'rgba(255, 255, 255, 0.04)',
        'bg-elevated': 'rgba(255, 255, 255, 0.08)',
        'bg-sheet': '#12121A',
        'accent': '#C6F135',
        'accent-ink': '#0A0A0F',
        'text-primary': '#F0F0F5',
        'text-secondary': 'rgba(240, 240, 245, 0.65)',
        'text-tertiary': 'rgba(240, 240, 245, 0.38)',
        'glass-border': 'rgba(255, 255, 255, 0.10)',
        'glass-border-strong': 'rgba(255, 255, 255, 0.18)',
        'danger': '#FF6B6B',
        'success': '#4ADE80',
        'warning': '#FBBF24',
      },
      borderRadius: {
        'thumb': '10px',
        'card': '18px',
        'sheet': '28px',
        'pill': '9999px',
        'nb': '12px',
        'nb-lg': '16px',
        'nb-xl': '20px',
      },
      borderWidth: {
        '1': '1px',
      },
      boxShadow: {
        'float': '0 8px 24px rgba(0, 0, 0, 0.45)',
        'card': '0 4px 12px rgba(0, 0, 0, 0.30)',
        'subtle': '0 2px 6px rgba(0, 0, 0, 0.20)',
        'accent-glow': '0 0 16px rgba(198, 241, 53, 0.35)',
      }
    },
  },
  plugins: [],
} satisfies Config

