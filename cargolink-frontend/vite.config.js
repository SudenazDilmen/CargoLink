import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { yerelOrnek } from './dev/yerelOrnek.mjs'
import { yerelGiris } from './dev/yerelGiris.mjs'

// https://vite.dev/config/
export default defineConfig({
  cacheDir: 'node_modules/.vite-cargolink-app',
  plugins: [react(), yerelOrnek(), yerelGiris()],
})
