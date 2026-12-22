import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'save-stage-thumbnails-endpoint',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/api/save-stage-thumbnail', (req, res, next) => {
            if (req.method !== 'POST') {
              next();
              return;
            }
            let body = '';
            req.on('data', (chunk) => {
              body += chunk;
              if (body.length > 8_000_000) {
                req.destroy();
              }
            });
            req.on('end', () => {
              try {
                const parsed = JSON.parse(body || '{}') as {
                  levelId?: number;
                  dataUrl?: string;
                };
                const id = Number(parsed.levelId);
                const dataUrl = String(parsed.dataUrl || '');
                if (!Number.isInteger(id) || id < 1 || id > 80) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ok: false, error: 'Invalid levelId'}));
                  return;
                }
                const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
                if (!match) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ok: false, error: 'Invalid JPEG dataUrl'}));
                  return;
                }
                const outDir = path.resolve(__dirname, 'public/assets/stages');
                fs.mkdirSync(outDir, {recursive: true});
                const fileName = `stage_${String(id).padStart(2, '0')}.jpg`;
                const outPath = path.join(outDir, fileName);
                fs.writeFileSync(outPath, Buffer.from(match[1], 'base64'));
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ok: true, path: `/assets/stages/${fileName}`}));
              } catch (err) {
                res.statusCode = 500;
                res.end(JSON.stringify({ok: false, error: String(err)}));
              }
            });
          });
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
