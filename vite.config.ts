import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built game works from any static host path
  // (e.g. GitHub Pages at /spaceship-game/).
  base: './',
  build: {
    target: 'es2022',
  },
});
