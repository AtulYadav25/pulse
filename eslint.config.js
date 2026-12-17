import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default [
  // Files ESLint should never look at.
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/coverage/**'],
  },

  // ESLint's recommended rules catch real bugs (unused variables, undefined names, ...).
  js.configs.recommended,

  // All code so far is Node.js using ES modules.
  // Browser and React settings for apps/web are added in Step 4.
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },

  // Must be last: turns off formatting rules so ESLint and Prettier never disagree.
  prettier,
];
