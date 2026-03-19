import { defineConfig } from 'vite';
import { resolve, join } from 'path';
import { copyFileSync, mkdirSync, existsSync } from 'fs';

const repoRoot = resolve(__dirname, '../..');
const BATTLE_PNGS = ['Warrior-Blue.png', 'Archer-Green.png', 'Human-Worker-Cyan.png'];

export default defineConfig({
  root: '.',
  publicDir: 'public',
  server: {
    // Use fixed port 5174 for runtime to avoid conflict with editor
    port: 5174,
    open: false,
    fs: {
      // Allow serving files from the monorepo root (for shared package and examples)
      allow: [resolve(__dirname, '../..')],
    },
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: true,
  },
  resolve: {
    alias: {
      '@ai-rpg-maker/shared': resolve(__dirname, '../shared/src/index.ts'),
    },
  },
  // Serve the examples directory and project files from the repo root
  plugins: [
    {
      name: 'serve-static-dirs',
      configureServer(server) {
        const repoRoot = resolve(__dirname, '../..');
        const mimeTypes: Record<string, string> = {
          json: 'application/json',
          png: 'image/png',
          jpg: 'image/jpeg',
          gif: 'image/gif',
        };

        function serveDirectory(urlPrefix: string, fsBase: string) {
          server.middlewares.use(urlPrefix, (req, res, next) => {
            const filePath = resolve(fsBase, req.url!.slice(1));
            import('fs').then((fs) => {
              if (fs.existsSync(filePath)) {
                const stream = fs.createReadStream(filePath);
                const ext = filePath.split('.').pop();
                res.setHeader(
                  'Content-Type',
                  mimeTypes[ext || ''] || 'application/octet-stream',
                );
                stream.pipe(res);
              } else {
                next();
              }
            });
          });
        }

        serveDirectory('/examples', join(repoRoot, 'examples'));
        serveDirectory('/characters', join(repoRoot, 'characters'));
        serveDirectory('/office-assets', join(repoRoot, 'office-assets'));
        serveDirectory('/assets', join(repoRoot, 'public', 'assets'));
        // Serve project JSON files from the repo root (e.g. /projects/project-123.json)
        serveDirectory('/projects', join(repoRoot, 'projects'));
      },
    },
    {
      name: 'copy-battle-characters-to-dist',
      closeBundle() {
        const dest = join(__dirname, 'dist', 'characters');
        mkdirSync(dest, { recursive: true });
        for (const f of BATTLE_PNGS) {
          const from = join(repoRoot, 'characters', f);
          if (existsSync(from)) {
            copyFileSync(from, join(dest, f));
          }
        }
      },
    },
  ],
});
