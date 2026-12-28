// Konfiguracija Quasar + Capacitor mobilne aplikacije
import { defineConfig } from '#q-app'

export default defineConfig((ctx) => {
  return {
    boot: ['mreza', 'i18n', 'supabase'],

    css: ['app.scss'],

    extras: ['roboto-font', 'material-icons'],

    build: {
      vueRouterMode: 'hash',

      // Omogućuje čitanje VITE_SUPABASE_URL i VITE_SUPABASE_ANON_KEY iz .env datoteke
      env: {
        clientPrefix: ['VITE_', 'QCLI_'],
      },

      vitePlugins: [
        [
          '@intlify/unplugin-vue-i18n/vite',
          {
            ssr: ctx.mode.ssr || ctx.mode.ssg,
            include: [ctx.appPaths.resolve.app('src/i18n')],
          },
        ],
        [
          'vite-plugin-checker',
          {
            eslint: {
              lintCommand: 'eslint -c ./eslint.config.js "./src*/**/*.{js,mjs,cjs,vue}"',
              useFlatConfig: true,
            },
          },
          { server: false },
        ],
      ],
    },

    devServer: {
      open: true,
    },

    framework: {
      config: {},
      plugins: ['Notify', 'Dialog', 'Loading'],
    },

    animations: [],

    capacitor: {
      hideSplashscreen: true,
    },
  }
})
