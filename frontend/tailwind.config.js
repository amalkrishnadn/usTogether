/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        linen: '#F7F4EE',
        surface: '#FFFFFF',
        sand: '#E9E2D7',
        taupe: {
          DEFAULT: '#B69C7C',
          dark: '#9D8363',
          light: '#EFE9DF',
        },
        blush: {
          DEFAULT: '#D9A8AE',
          dark: '#C58C94',
          light: '#F8ECEE',
        },
        ink: '#34342F',
        muted: '#858078',
      },
      fontFamily: {
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px rgba(52, 52, 47, 0.04)',
        card: '0 6px 24px rgba(52, 52, 47, 0.05)',
        elevated: '0 12px 32px rgba(52, 52, 47, 0.08)',
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.25rem',
      },
    },
  },
  plugins: [],
};
