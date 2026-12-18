const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
module.exports = defineConfig([
  expo,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@react-navigation/*'],
              message:
                'Use as APIs de navegação do expo-router para compartilhar o contexto do Router.',
            },
          ],
        },
      ],
    },
  },
  { ignores: ['coverage/**', 'dist/**', 'android/**', 'ios/**', '.expo/**'] },
]);
