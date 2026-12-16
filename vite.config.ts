import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Vite handles CSS and HTML URLs. JSON, JSX and Phaser also use public paths
// in JS strings, with anchored regular expressions validating the JSON paths.
function publicAssetPaths(): Plugin {
  let base = '/';
  return {
    name: 'saibi-public-asset-paths',
    apply: 'build',
    configResolved(config) { base = config.base; },
    renderChunk(code) {
      if (base === '/') return null;
      if (!/^\/[\w/-]+\/$/.test(base)) this.error('Use a site path such as /Saibi/ for --base');
      const escaped = base.replaceAll('/', '\\/');
      return code
        .replace(/(["'`])\/assets\//g, `$1${base}assets/`)
        .replaceAll('^\\/assets\\/', `^${escaped}assets\\/`);
    },
  };
}

export default defineConfig({ plugins: [react(), tailwindcss(), publicAssetPaths()] });
