import type { Config } from 'tailwindcss'

export default {
    content: ['./src/**/*.{ts,tsx}'],
    theme: {
        extend: {
            // Valores por tema em src/app/globals.css
            colors: {
                sheet: 'var(--sheet)',
                raised: 'var(--raised)',
                hover: 'var(--hover)',
                line: 'var(--line)',
                ink: 'var(--ink)',
                muted: 'var(--muted)',
                accent: 'var(--accent)',
                'accent-fill': '#c2410c',
                'accent-fill-hover': '#9a3412',
                chord: 'var(--chord)',
                'note-icon': 'var(--note-icon)',
                danger: 'var(--danger)',
            },
            backgroundImage: { 'bg-ck': "url('/backgroundCk.svg')" },
        },
    },
    plugins: [],
} satisfies Config
