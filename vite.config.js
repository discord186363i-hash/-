import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// 배포본에만 넣는 보안 규칙: 브라우저가 외부 서버로 데이터를 보내는 것 자체를 막음
const csp = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'none'; form-action 'none'; base-uri 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
}

export default defineConfig({
  // './' (상대 경로)라서 저장소 이름이 무엇이든, 나중에 바뀌어도 CSS/JS 경로가 깨지지 않음
  base: './',
  plugins: [react(), tailwindcss(), csp],
  build: { chunkSizeWarningLimit: 700 },
})
