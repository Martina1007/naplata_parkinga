import { defineBoot } from '#q-app'
import { watch, unref } from 'vue'
import { Lang } from 'quasar'
import { createI18n } from 'vue-i18n'
import messages from '@/i18n'
import quasarHr from 'quasar/lang/hr'
import quasarEn from 'quasar/lang/en-US'

const quasarJezici = { hr: quasarHr, 'en-US': quasarEn }

export default defineBoot(({ app }) => {
  const i18n = createI18n({
    locale: 'hr',
    fallbackLocale: 'en-US',
    globalInjection: true,
    messages,
  })

  app.use(i18n)

  watch(
    () => unref(i18n.global.locale),
    (jezik) => Lang.set(quasarJezici[jezik]),
    { immediate: true },
  )
})
