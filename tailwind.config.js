/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        base: 'var(--base)',
        surface: 'var(--surface)',
        card: 'var(--card)',
        line: 'var(--line)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        accent: 'var(--accent)',
        'accent-ink': 'var(--accent-ink)',
        good: 'var(--good)',
        warn: 'var(--warn)',
        danger: 'var(--danger)',
        accentSoft: 'var(--accent-soft)',
        goodSoft: 'var(--good-soft)',
        warnSoft: 'var(--warn-soft)',
        dangerSoft: 'var(--danger-soft)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      boxShadow: {
        sheet: '0 -12px 40px rgba(0,0,0,0.35)',
      },
    },
  },
  plugins: [],
};
