import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Emits /sw.js with the list of built files, so the whole app is cached for offline use. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const source = readFileSync('src/sw.js', 'utf8');
        const publicFiles = (
          readdirSync('public', { recursive: true, withFileTypes: true }) as import('node:fs').Dirent[]
        )
          .filter((f) => f.isFile() && !f.name.startsWith('_'))
          // Only app stores and chat apps look at these.
          .filter((f) => !f.parentPath.endsWith('shots'))
          .map((f) => `${f.parentPath}/${f.name}`);
        const built = Object.keys(bundle).filter((name) => name !== 'index.html');
        const files = [
          '/',
          ...built.map((name) => `/${name}`),
          ...publicFiles.map((p) => p.replace(/^public/, '')),
        ];

        const hash = createHash('sha256').update(source);
        for (const item of Object.values(bundle))
          hash.update(item.type === 'chunk' ? item.code : item.source);
        for (const path of publicFiles) hash.update(readFileSync(path));

        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: source
            .replace('__VERSION__', hash.digest('hex').slice(0, 12))
            .replace('__FILES__', JSON.stringify(files)),
        });
      },
    },
  };
}

export default defineConfig({
  define: { __BUILT_AT__: JSON.stringify(new Date().toISOString()) },
  plugins: [serviceWorker()],
  // `npm run dev` runs the Worker beside Vite on 8787.
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
