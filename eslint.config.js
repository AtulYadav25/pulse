import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  // Files ESLint should never look at.
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/coverage/**'],
  },

  // ESLint's recommended rules catch real bugs (unused variables, undefined names, ...).
  js.configs.recommended,

  // The API, agent, sample app and config files: Node.js using ES modules.
  {
    files: ['**/*.js'],
    ignores: ['apps/web/src/**'],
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

  // The dashboard (apps/web/src): React in the browser.
  {
    files: ['apps/web/src/**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': reactHooks },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Counts components used only in JSX (<LoginPage />) as used.
      'react/jsx-uses-vars': 'error',
      // Hook rules: hooks only at the top level, and complete effect dependencies.
      ...reactHooks.configs.flat.recommended.rules,
    },
  },

  // Must be last: turns off formatting rules so ESLint and Prettier never disagree.
  prettier,
];
