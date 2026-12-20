/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        accent: '#FF2D55',
        'accent-ink': '#FFFFFF',
      },
    },
  },
  plugins: [],
}
