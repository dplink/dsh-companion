import { defineConfig } from 'vite'

export default defineConfig({
  // Tauri 挂件: 固定小尺寸, 透明窗口内的单页应用
  server: {
    port: 1420,
    strictPort: true,
  },
  build: {
    target: 'chrome110',
    minify: 'esbuild',
  },
  clearScreen: false,
})
