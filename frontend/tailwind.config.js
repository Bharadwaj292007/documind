/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F4F2EC',
        surface: '#FFFFFF',
        ink: {
          50: '#EEF1EF',
          100: '#D6DCD8',
          400: '#5B6B62',
          600: '#33413A',
          800: '#1C2521',
          900: '#121815',
        },
        moss: {
          50: '#EAF0E9',
          100: '#CFDECB',
          400: '#5A8360',
          500: '#3F6B47',
          600: '#2E5236',
          700: '#213C28',
        },
        rust: {
          400: '#C97A4A',
          500: '#B0602F',
          600: '#8F4A22',
        },
      },
      fontFamily: {
        display: ['"Source Serif 4"', 'Georgia', 'serif'],
        body: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(28, 37, 33, 0.06), 0 4px 12px rgba(28, 37, 33, 0.06)',
      },
    },
  },
  plugins: [],
};
