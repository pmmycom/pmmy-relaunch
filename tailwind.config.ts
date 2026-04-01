import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: '#050F1E',
        'navy-2': '#0A1F38',
        teal: '#0D9488',
        'teal-2': '#14B8A6',
        'teal-3': '#5EEAD4',
        amber: '#F59E0B',
        'amber-2': '#FCD34D',
        off: '#F0F4F8',
        text: '#1E293B',
        muted: '#64748B',
        border: '#E2E8F0',
      },
      fontFamily: {
        display: ['var(--font-syne)', 'sans-serif'],
        body: ['var(--font-epilogue)', 'sans-serif'],
        mono: ['var(--font-dm-mono)', 'monospace'],
      },
      animation: {
        'fade-slide-up': 'fadeSlideUp 0.7s ease forwards',
        'breathe': 'breathe 2s ease-in-out infinite',
        'reveal': 'reveal 0.65s ease',
      },
      keyframes: {
        fadeSlideUp: {
          'from': {
            opacity: '0',
            transform: 'translateY(22px)',
          },
          'to': {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
        breathe: {
          '0%, 100%': {
            transform: 'scale(1)',
            opacity: '1',
          },
          '50%': {
            transform: 'scale(0.75)',
            opacity: '0.6',
          },
        },
        reveal: {
          'from': {
            opacity: '0',
            transform: 'translateY(28px)',
          },
          'to': {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
      },
      boxShadow: {
        'teal-glow': '0 0 20px rgba(13, 148, 136, 0.35)',
        'teal-glow-lg': '0 10px 36px rgba(13, 148, 136, 0.55)',
        'amber-glow': '0 4px 20px rgba(245, 158, 11, 0.3)',
        'amber-glow-lg': '0 8px 28px rgba(245, 158, 11, 0.4)',
      },
      spacing: {
        '5%': '5%',
      },
      transitionProperty: {
        'colors': 'color, background-color, border-color, outline-color, text-decoration-color',
      },
    },
  },
  plugins: [],
};

export default config;
