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
                    50: '#f0f6ec',
                    100: '#ddecd3',
                    200: '#c4deb0',
                    300: '#adc69b',
                    400: '#8aab77',
                    500: '#6e9057',
                    600: '#567040',
                    700: '#3f5430',
                },
            },
            fontFamily: {
                baloo: ['"Baloo Thambi 2"', 'cursive'],
            },
        },
    },
    plugins: [],
}