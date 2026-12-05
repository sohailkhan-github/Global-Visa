/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#ecfdf9',
          100: '#d1faef',
          200: '#a7f3df',
          300: '#6ee7c8',
          400: '#34d3ac',
          500: '#14b894',
          600: '#0d9479',
          700: '#0f7665',
          800: '#115e52',
          900: '#134e45',
          950: '#052f2a',
        },
        ink: {
          50: '#f4f7fa',
          100: '#e6edf3',
          200: '#c9d7e2',
          300: '#9fb7c9',
          400: '#6e91aa',
          500: '#4c7390',
          600: '#3a5b76',
          700: '#314a60',
          800: '#2c3f51',
          900: '#0b1f33',
          950: '#071525',
        },
        sand: {
          50: '#fdfaf3',
          100: '#faf2df',
          200: '#f3e2b8',
          300: '#eacc84',
          400: '#e0b04f',
          500: '#d6952f',
          600: '#bc7724',
          700: '#9c5b20',
          800: '#7f4820',
          900: '#683c1d',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 18px 50px -24px rgba(11, 31, 51, 0.35)',
        card: '0 1px 2px rgba(11,31,51,0.04), 0 12px 32px -20px rgba(11,31,51,0.25)',
        glow: '0 0 0 1px rgba(20,184,148,0.15), 0 24px 70px -24px rgba(13,148,121,0.45)',
      },
      backgroundImage: {
        'hero-glow':
          'radial-gradient(ellipse 60% 60% at 15% 10%, rgba(20,184,148,0.22), transparent 60%), radial-gradient(ellipse 50% 50% at 90% 20%, rgba(51,143,255,0.14), transparent 55%)',
        'grid-fade':
          'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'toast-in': {
          '0%': { opacity: '0', transform: 'translateX(16px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateX(0) scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.5s ease-out both',
        'toast-in': 'toast-in 0.25s ease-out both',
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
