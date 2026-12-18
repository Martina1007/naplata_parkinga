<template>
  <q-page padding class="flex flex-center">
    <q-card class="kartica-mob full-width" style="max-width: 420px">
      <q-card-section class="text-center q-pb-none">
        <q-avatar color="primary" text-color="white" size="56px" icon="person_add" />
        <div class="text-h5 text-weight-bold q-mt-sm">{{ $t('auth.registracija') }}</div>
      </q-card-section>

      <q-card-section>
        <q-form class="q-gutter-md" @submit="registriraj">
          <q-input
            v-model="forma.ime"
            :label="$t('auth.ime')"
            outlined
            autofocus
            :rules="[(v) => !!v?.trim() || $t('auth.greske.obavezno')]"
          />

          <q-input
            v-model="forma.email"
            :label="$t('auth.email')"
            type="email"
            outlined
            :rules="[
              (v) => !!v?.trim() || $t('auth.greske.obavezno'),
              (v) => /^\S+@\S+\.\S+$/.test(v) || $t('auth.greske.email'),
            ]"
          />

          <q-input
            v-model="forma.password"
            :label="$t('auth.lozinka')"
            :type="prikaziLozinku ? 'text' : 'password'"
            outlined
            :rules="[(v) => (v && v.length >= 6) || $t('auth.greske.kratkaLozinka')]"
          >
            <template #append>
              <q-icon
                :name="prikaziLozinku ? 'visibility_off' : 'visibility'"
                class="cursor-pointer"
                @click="prikaziLozinku = !prikaziLozinku"
              />
            </template>
          </q-input>

          <q-input
            v-model="forma.ponovljena"
            :label="$t('auth.ponoviLozinku')"
            :type="prikaziLozinku ? 'text' : 'password'"
            outlined
            :rules="[(v) => v === forma.password || $t('auth.greske.lozinkeRazlicite')]"
          />

          <q-btn
            type="submit"
            color="primary"
            size="lg"
            unelevated
            no-caps
            class="full-width"
            :label="$t('auth.registrirajSe')"
            :loading="ucitavanje"
          />
        </q-form>
      </q-card-section>

      <q-card-section class="text-center q-pt-none">
        {{ $t('auth.imateRacun') }}
        <router-link to="/prijava" class="text-primary text-weight-medium">
          {{ $t('auth.prijaviSe') }}
        </router-link>
      </q-card-section>
    </q-card>
  </q-page>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { registracija, porukaGreskeAuth } from '@/services/auth'

const $q = useQuasar()
const { t } = useI18n()
const router = useRouter()

const forma = reactive({ ime: '', email: '', password: '', ponovljena: '' })
const prikaziLozinku = ref(false)
const ucitavanje = ref(false)

async function registriraj() {
  ucitavanje.value = true
  try {
    await registracija(forma.ime, forma.email, forma.password)
    $q.notify({ type: 'positive', message: t('auth.registracijaUspjesna', { ime: forma.ime }) })
    router.push('/plati')
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeAuth(err, t) })
  } finally {
    ucitavanje.value = false
  }
}
</script>
