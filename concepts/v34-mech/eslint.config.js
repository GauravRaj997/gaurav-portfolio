import astro from 'eslint-plugin-astro';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['.cache/', 'out/', 'gallery/', 'dist', '.astro', '.vercel', 'concepts', 'preview', 'node_modules', 'docs', 'test-results', 'playwright-report', 'review'] },
  ...tseslint.configs.strict,
  ...astro.configs.recommended,
);
