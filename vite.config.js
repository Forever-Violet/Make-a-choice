import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  base: './',
  build: {
    minify: 'esbuild',
  },
  esbuild: {
    drop: ['console', 'debugger'],  // 生产环境移除日志和调试语句
  },
})
