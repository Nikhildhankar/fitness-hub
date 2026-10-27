/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        paper: {
          50: '#FFFFFF',
          100: '#FAF8F5',
          200: '#F5F2EB',
          300: '#EAE6DC',
          400: '#D5CFBF',
        },
        terracotta: {
          50: '#FDF6F4',
          100: '#FBEBE7',
          200: '#F7D6CD',
          400: '#E67056',
          500: '#D95338',
          600: '#C2432B',
          700: '#A6331E',
        },
        charcoal: {
          800: '#1F2937',
          900: '#111827',
          950: '#0B0F19',
        },
      },
    },
  },
  plugins: [],
};
