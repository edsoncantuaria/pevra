import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
  // Formulários de modal partem do valor inicial de propriedades de propósito (editar um item = copiar e alterar).
  onwarn: (warning, handler) => { if (warning.code !== 'state_referenced_locally') handler(warning); },
};
