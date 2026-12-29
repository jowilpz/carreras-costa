import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Crea sw.js con la lista de todos los archivos del juego, para jugar sin conexión. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const hash = createHash('sha256');
      const files: string[] = [];
      const add = (name: string, content: string | Uint8Array) => {
        files.push(`./${name}`);
        hash.update(name).update(content);
      };
      for (const file of Object.values(bundle)) add(file.fileName, file.type === 'chunk' ? file.code : file.source);
      for (const entry of readdirSync('public', { recursive: true, withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const path = `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/');
        add(path.replace(/^public\//, ''), readFileSync(path));
      }
      const source = readFileSync('pwa/serviceWorker.js', 'utf8')
        .replace('__FILES__', JSON.stringify(files, null, 2))
        .replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 10)));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // Rutas relativas: funciona en GitHub Pages sea cual sea el nombre del repositorio
  base: './',
  plugins: [offline()],
  // Three.js ya pesa más que el aviso por defecto
  build: { chunkSizeWarningLimit: 900 },
});
