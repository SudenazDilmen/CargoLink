/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,jsx,ts,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                cargo: {
                    50: '#f8fafc',
                    100: '#f1f5f9',
                    200: '#cbd5e1',
                    300: '#020617',
                    400: '#1e293b',
                    500: '#475569',
                    600: '#334155',
                    700: '#0f172a',
                },
            },
            fontFamily: {
                baloo: ['"Baloo Thambi 2"', 'cursive'],
            },
        },
    },
    plugins: [],
}