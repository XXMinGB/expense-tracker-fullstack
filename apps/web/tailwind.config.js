/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#6366f1',
        income: '#10b981',
        expense: '#ef4444',
      },
    },
  },
  plugins: [],
};
