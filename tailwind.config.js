/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1.5rem', screens: { '2xl': '1280px' } },
    extend: {
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          hover: 'hsl(var(--primary-hover))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        // 2 màu thương hiệu Bình An Car: navy #011F52 (cũng là --primary) + vàng đồng #C49D47
        navy: {
          DEFAULT: 'hsl(var(--navy))',
          foreground: 'hsl(var(--navy-foreground))',
        },
        gold: {
          DEFAULT: 'hsl(var(--gold))',
          foreground: 'hsl(var(--gold-foreground))',
        },
        // Bảng màu SIDEBAR quản trị - cố định (không đổi theo sáng/tối) như quanlysanbong.
        sidebar: {
          DEFAULT: '#01152F',        // nền sidebar - navy sâu hơn #011F52 để thẻ nội dung nổi lên
          foreground: '#c7d2e4',
          muted: '#7d8ca6',
          active: '#C49D47',         // vàng đồng - mục đang mở
          'active-foreground': '#011F52',
          hover: '#0A2B57',
          border: '#0E2A4E',
        },
        'brand-green': {
          DEFAULT: 'hsl(var(--brand-green))',
          foreground: 'hsl(var(--brand-green-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      // Bóng đổ mềm hai lớp cho thẻ - dịu hơn shadow-sm phẳng của Tailwind.
      boxShadow: {
        card: "0 1px 2px 0 rgb(1 31 82 / 0.04), 0 1px 3px 0 rgb(1 31 82 / 0.06)",
        "card-hover": "0 4px 12px -2px rgb(1 31 82 / 0.10), 0 2px 6px -2px rgb(1 31 82 / 0.06)",
      },
      keyframes: {
        'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}
