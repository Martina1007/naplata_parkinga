const { defineCapacitorConfig } = require('@quasar/app-vite/capacitor')

module.exports = defineCapacitorConfig({
  appId: 'hr.veleri.naplataparkinga',
  appName: 'Naplata Parkinga',
  server: {
    androidScheme: 'http',
    cleartext: true,
  },
})
