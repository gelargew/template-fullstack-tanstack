import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import dotenv from 'dotenv'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

// Vite only exposes `VITE_`-prefixed vars via `import.meta.env`. The server
// reads plain `process.env`, so load the dotenv files here — this process also
// runs SSR in dev. In production the host supplies real env vars.
dotenv.config({ path: ['.env.local', '.env'], quiet: true })

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  // Native Node addons must stay out of Vite's JavaScript dependency scanner.
  // Load them through Node on the server, in both development and production.
  optimizeDeps: { exclude: ['@resvg/resvg-js', 'sharp'] },
  ssr: {
    external: ['@resvg/resvg-js', 'sharp'],
    optimizeDeps: { exclude: ['@resvg/resvg-js', 'sharp'] },
  },
  plugins: [
    devtools(),
    nitro(),
    tailwindcss(),
    // `src/server.ts` and `src/router.tsx` are picked up as entries by convention.
    tanstackStart(),
    viteReact(),
  ],
})

export default config
