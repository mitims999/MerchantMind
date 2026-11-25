import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [
  ...nextVitals,
  ...nextTs,
  {
    // Tracked as warnings with a ratchet (see package.json lint script); these are performance and
    // typing hints in older screens, not defects. Fix them as each screen is touched.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  { ignores: ['.next/**', '.next-live*/**', 'next-env.d.ts', 'node_modules/**'] },
];

export default config;
