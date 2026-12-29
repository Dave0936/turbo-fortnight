import { defineConfig } from 'vite';

// Relative base so the build works from any folder or host path.
export default defineConfig({ base: './', build: { assetsInlineLimit: 0 } });
