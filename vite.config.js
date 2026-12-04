import { defineConfig } from 'vite';

// Inline the built JS and CSS into index.html so dist/index.html is one static
// file that opens straight from disk (file://), with no server or module fetching.
function singleFile() {
  return {
    name: 'single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = Object.values(bundle).find((f) => f.fileName.endsWith('.html'));
      let out = String(html.source);
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === 'chunk') {
          const code = file.code.replace(/<\/script/gi, '<\\/script');
          out = out.replace(new RegExp(`<script[^>]*src="[^"]*${file.fileName}"[^>]*></script>\\s*`), '');
          // classic script at the end of <body>: runs after the DOM exists, works on file://
          out = out.replace('</body>', () => `<script>${code}</script>\n</body>`);
          delete bundle[name];
        } else if (name.endsWith('.css')) {
          out = out.replace(new RegExp(`<link[^>]*href="[^"]*${file.fileName}"[^>]*>`), () => `<style>${file.source}</style>`);
          delete bundle[name];
        }
      }
      html.source = out;
    },
  };
}

export default defineConfig({
  plugins: [singleFile()],
  build: {
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 2000,
    rolldownOptions: { output: { format: 'iife' } },
  },
  server: {
    port: 5174,
    strictPort: true,
    warmup: { clientFiles: ['./src/main.js'] },
  },
  optimizeDeps: {
    include: [
      'three',
      'three/addons/controls/OrbitControls.js',
      'three/addons/environments/RoomEnvironment.js',
      'three/addons/geometries/RoundedBoxGeometry.js',
      'animejs',
    ],
  },
});
