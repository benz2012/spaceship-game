import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  // `vite build --mode single` packs everything (JS, CSS, icon) into one
  // self-contained dist-single/index.html that opens straight from disk.
  const single = mode === 'single';
  return {
    // Relative base so the built game works from any static host path
    // (e.g. a sub-folder like /spaceship-game/).
    base: './',
    plugins: single ? [viteSingleFile()] : [],
    build: {
      target: 'es2022',
      outDir: single ? 'dist-single' : 'dist',
    },
  };
});
