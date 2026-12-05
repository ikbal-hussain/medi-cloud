/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  // Dark mode follows a `dark` class on <html> (src/lib/theme.ts), so people can override their device setting.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#0b58d4',
          600: '#0b58d4',
          700: '#0a4bb8',
          800: '#083d96',
          900: '#062f74',
        },
      },
    },
  },
  plugins: [],
};
