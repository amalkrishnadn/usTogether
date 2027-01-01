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
          DEFAULT: '#856A48',
          dark: '#715638',
          light: '#EFE9DF',
        },
        blush: {
          DEFAULT: '#D9A8AE',
          dark: '#995963',
          light: '#F8ECEE',
        },
        ink: '#34342F',
        muted: '#6D675F',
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
