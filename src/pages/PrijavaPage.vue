<template>
  <q-page padding class="flex flex-center">
    <q-card class="kartica-mob full-width" style="max-width: 420px">
      <q-card-section class="text-center q-pb-none">
        <q-avatar color="primary" text-color="white" size="56px" icon="local_parking" />
        <div class="text-h5 text-weight-bold q-mt-sm">{{ $t('auth.prijava') }}</div>
      </q-card-section>

      <q-card-section>
        <q-form class="q-gutter-md" @submit="prijavi">
          <q-input
            v-model="email"
            :label="$t('auth.email')"
            type="email"
            outlined
            autofocus
            :rules="[(v) => !!v?.trim() || $t('auth.greske.obavezno')]"
          />

          <q-input
            v-model="password"
            :label="$t('auth.lozinka')"
            :type="prikaziLozinku ? 'text' : 'password'"
            outlined
            :rules="[(v) => !!v || $t('auth.greske.obavezno')]"
          >
            <template #append>
              <q-icon
                :name="prikaziLozinku ? 'visibility_off' : 'visibility'"
                class="cursor-pointer"
                @click="prikaziLozinku = !prikaziLozinku"
              />
            </template>
          </q-input>

          <q-btn
            type="submit"
            color="primary"
            size="lg"
            unelevated
            no-caps
            class="full-width"
            :label="$t('auth.prijaviSe')"
            :loading="ucitavanje"
          />
        </q-form>
      </q-card-section>

      <q-card-section class="text-center q-pt-none">
        {{ $t('auth.nemateRacun') }}
        <router-link to="/registracija" class="text-primary text-weight-medium">
          {{ $t('auth.registrirajSe') }}
        </router-link>
      </q-card-section>
    </q-card>
  </q-page>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { prijava, porukaGreskeAuth } from '@/services/auth'

const $q = useQuasar()
const { t } = useI18n()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const prikaziLozinku = ref(false)
const ucitavanje = ref(false)

async function prijavi() {
  ucitavanje.value = true
  try {
    const { profil } = await prijava(email.value, password.value)
    $q.notify({
      type: 'positive',
      message: t('auth.dobrodosli', { ime: profil?.ime || email.value }),
    })
    const zadanaRuta = profil?.uloga === 'admin' ? '/kontrola' : '/karte'
    router.push(route.query.povratak || zadanaRuta)
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeAuth(err, t) })
  } finally {
    ucitavanje.value = false
  }
}
</script>
