/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0E1117',
        panel: '#151920',
        panel2: '#1B2028',
        line: '#262C36',
        muted: '#7C8597',
        gold: '#C9A24B',
        mint: '#3FCF8E',
        coral: '#E2654B',
        sky: '#5B8DEF',
        violet: '#9B7BE0',
      },
      fontFamily: {
        display: ['"Fraunces"', 'serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
}
