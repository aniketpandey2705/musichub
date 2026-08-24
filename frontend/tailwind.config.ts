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
        'nb-black': '#111111',
        'nb-white': '#FAFAFA',
        'accent': 'var(--accent-primary)',
      },
      borderRadius: {
        'nb': '12px',
        'nb-lg': '16px',
        'nb-xl': '20px',
      },
      borderWidth: {
        '3': '3px',
        '4': '4px',
        '5': '5px',
      },
      boxShadow: {
        'nb': '4px 4px 0px #111111',
        'nb-lg': '8px 8px 0px #111111',
        'nb-pressed': '1px 1px 0px #111111',
        'accent': '4px 4px 0px var(--accent-primary, #111111)',
      }
    },
  },
  plugins: [],
} satisfies Config
