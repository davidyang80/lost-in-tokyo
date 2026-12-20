import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 预构建会让 MapLibre 的 worker 在开发模式下无法工作
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // GitHub Pages 项目站点挂在 /仓库名/ 下，资源路径必须用相对路径
  base: './',
  server: { port: 5190 },
})
