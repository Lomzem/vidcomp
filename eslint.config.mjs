import { plugin as shadcn } from '@shadcn/lint';
import tsParser from '@typescript-eslint/parser';
import svelteParser from 'svelte-eslint-parser';

export default [
  { ignores: ['.svelte-kit/**', 'build/**', 'test-results/**', 'playwright-report/**'] },
  {
    files: ['**/*.{js,mjs,ts,svelte}'],
    languageOptions: { parser: tsParser },
    plugins: { shadcn },
    rules: {
      'shadcn/no-raw-colors': 'error',
      'max-depth': ['error', 3],
      'no-restricted-syntax': [
        'error',
        { selector: 'TSAnyKeyword', message: 'Narrow unknown values before use.' },
        {
          selector:
            'ThrowStatement, TryStatement, CallExpression[callee.property.name="catch"], CallExpression[callee.property.value="catch"]',
          message: 'Use Effect to represent and handle failures.'
        }
      ]
    }
  },
  {
    files: ['**/*.svelte'],
    languageOptions: { parser: svelteParser, parserOptions: { parser: tsParser } }
  }
];
