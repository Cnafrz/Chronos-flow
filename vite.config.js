
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'


// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: command === "build" ? "./" : "/",
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    sourcemap: false,
  },
  server: {
    fs: {
      // Don't serve files from android/releases/electron build dirs
      deny: ['android', 'releases', 'electron'],
    },
  },
}));
