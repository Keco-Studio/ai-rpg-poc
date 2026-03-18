import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const demoProjectRoot = path.join(repoRoot, 'examples/demo-project');
const charactersRoot = path.join(repoRoot, 'characters');

/** Serves examples/demo-project at /demo-project/* so tileset PNGs load in the editor */
function demoProjectStaticPlugin() {
  return {
    name: 'serve-demo-project-assets',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const raw = req.url?.split('?')[0] ?? '';
        if (!raw.startsWith('/demo-project/')) {
          next();
          return;
        }
        const rel = decodeURIComponent(raw.slice('/demo-project/'.length));
        const filePath = path.normalize(path.join(demoProjectRoot, rel));
        if (!filePath.startsWith(demoProjectRoot)) {
          res.statusCode = 403;
          res.end();
          return;
        }
        try {
          const stat = await fs.stat(filePath);
          if (!stat.isFile()) {
            next();
            return;
          }
          const ext = path.extname(filePath).toLowerCase();
          const types: Record<string, string> = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.json': 'application/json',
            '.webp': 'image/webp',
          };
          res.setHeader('Content-Type', types[ext] ?? 'application/octet-stream');
          res.end(await fs.readFile(filePath));
        } catch {
          next();
        }
      });
    },
  };
}

/** Serves characters/*.png at /characters/* for entity visualId preview */
function charactersStaticPlugin() {
  return {
    name: 'serve-characters',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const raw = req.url?.split('?')[0] ?? '';
        if (!raw.startsWith('/characters/')) {
          next();
          return;
        }
        const rel = decodeURIComponent(raw.slice('/characters/'.length));
        const filePath = path.normalize(path.join(charactersRoot, rel));
        if (!filePath.startsWith(charactersRoot)) {
          res.statusCode = 403;
          res.end();
          return;
        }
        try {
          const stat = await fs.stat(filePath);
          if (!stat.isFile()) {
            next();
            return;
          }
          const ext = path.extname(filePath).toLowerCase();
          const types: Record<string, string> = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.webp': 'image/webp',
          };
          res.setHeader('Content-Type', types[ext] ?? 'application/octet-stream');
          res.end(await fs.readFile(filePath));
        } catch {
          next();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), demoProjectStaticPlugin(), charactersStaticPlugin()],
  css: {
    modules: {
      localsConvention: 'camelCase',
    },
  },
  server: {
    port: 5173,
  },
  build: {
    target: 'es2022',
  },
});
