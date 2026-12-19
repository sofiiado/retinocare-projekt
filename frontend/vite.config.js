import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const VENDOR_CHUNKS = {
  react: ['react', 'react-dom', 'react-router', 'react-router-dom', 'scheduler'],
  charts: ['chart.js', 'react-chartjs-2', '@kurkle/color'],
}

function vendorChunk(id) {
  if (!id.includes('node_modules')) return undefined
  for (const [name, packages] of Object.entries(VENDOR_CHUNKS)) {
    if (packages.some((pkg) => id.includes(`/node_modules/${pkg}/`))) return name
  }
  return 'vendor'
}

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8000' } },
  build: { rolldownOptions: { output: { manualChunks: vendorChunk } } },
})
