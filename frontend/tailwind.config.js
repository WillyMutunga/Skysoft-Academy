/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        royal: {
          DEFAULT: '#0033CC',
          dark: '#0A369D',
          light: '#EBF0FF',
        },
        navy: {
          DEFAULT: '#0B1F51',
          muted: '#334155',
        },
        crimson: {
          DEFAULT: '#D32F2F',
          dark: '#C62828',
          light: '#FDECEC',
        },
        gold: {
          DEFAULT: '#FACC15',
          dark: '#EAB308',
          light: '#FEF9C3',
        },
        canvas: '#F8FAFC',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Montserrat"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(11, 31, 81, 0.08)',
        hero: '0 20px 50px -12px rgba(0, 51, 204, 0.28)',
      },
    },
  },
  plugins: [],
};
