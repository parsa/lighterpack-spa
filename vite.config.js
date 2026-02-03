import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// https://vite.dev/config/
export default defineConfig(() => {
  // For GitHub Pages (repo subpath hosting), set `VITE_BASE=/<repo-name>/` at build time.
  // Defaults to '/' for local dev and root hosting.
  const base = process.env.VITE_BASE || '/';

  return {
    base,
    plugins: [vue()],
    css: {
      preprocessorOptions: {
        scss: {
          // Keep legacy SCSS (ported from lighterpack-js) quiet in dev output.
          // This does NOT change runtime behavior.
          quietDeps: true,
          silenceDeprecations: ['import', 'global-builtin', 'color-functions'],
        },
      },
    },
  };
});
