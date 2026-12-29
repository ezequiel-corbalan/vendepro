import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

/**
 * ESLint 9 (flat config).
 *
 * Desde Next 16 `eslint-config-next` exporta flat config nativa, así que se
 * importa directo (antes hacía falta el adaptador FlatCompat).
 *
 * `core-web-vitals` trae las reglas de React/hooks/a11y de Next;
 * `typescript` suma las de @typescript-eslint.
 */
export default [
  {
    ignores: [
      '.next/**',
      '.open-next/**',
      '.wrangler/**',
      'node_modules/**',
      'next-env.d.ts',
    ],
  },

  ...nextCoreWebVitals,
  ...nextTypescript,

  {
    rules: {
      // El código usa `(await res.json()) as any` por convención (ver
      // doc/frontend.md): las APIs son externas y no hay tipos generados.
      // Prohibirlo sería pelear con una decisión ya tomada del proyecto.
      '@typescript-eslint/no-explicit-any': 'off',

      // Reglas del React Compiler que llegaron con eslint-config-next 16. Marcan
      // 81 lugares de código que ya existía (casi todos `setState` dentro de un
      // `useEffect` para cargar datos). Quedan como aviso para que la migración
      // a Next 16 no arrastre un refactor; se suben a error cuando se limpien.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/immutability': 'warn',
    },
  },

  {
    // Los tests y los scripts de tooling no son código de producto.
    files: ['**/__tests__/**', '**/*.test.{ts,tsx}', 'scripts/**', 'vitest.setup.ts'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]
