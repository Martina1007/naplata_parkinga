<template>
  <q-page padding>
    <div class="sadrzaj-stranice">
      <q-card class="kartica-mob q-pa-md">
        <div class="text-h6 text-weight-bold q-mb-md">{{ $t('postavke.naslov') }}</div>

        <!-- 4 trajne postavke spremljene u localStorage -->
        <q-list bordered separator>
          <!-- 1. Jezik -->
          <q-item>
            <q-item-section avatar><q-icon name="translate" color="primary" /></q-item-section>
            <q-item-section>{{ $t('postavke.jezik') }}</q-item-section>
            <q-item-section side>
              <q-btn-toggle
                v-model="postavke.jezik"
                :options="jezici"
                flat
                dense
                toggle-color="primary"
              />
            </q-item-section>
          </q-item>

          <!-- 2. Tamni način -->
          <q-item tag="label">
            <q-item-section avatar><q-icon name="dark_mode" color="primary" /></q-item-section>
            <q-item-section>{{ $t('postavke.tamniNacin') }}</q-item-section>
            <q-item-section side><q-toggle v-model="postavke.tamniNacin" /></q-item-section>
          </q-item>

          <!-- 3. Automatski GPS -->
          <q-item tag="label">
            <q-item-section avatar><q-icon name="my_location" color="primary" /></q-item-section>
            <q-item-section>
              <q-item-label>{{ $t('postavke.autoLokacija') }}</q-item-label>
              <q-item-label caption>{{ $t('postavke.autoLokacijaOpis') }}</q-item-label>
            </q-item-section>
            <q-item-section side><q-toggle v-model="postavke.autoLokacija" /></q-item-section>
          </q-item>

          <!-- 4. Zadana registarska oznaka (samo za klijenta) -->
          <q-item v-if="!jeAdmin">
            <q-item-section avatar><q-icon name="directions_car" color="primary" /></q-item-section>
            <q-item-section>
              <q-input
                v-model="postavke.zadanaRegistracija"
                :label="$t('postavke.zadanaTablica')"
                :hint="$t('postavke.zadanaTablicaOpis')"
                dense
                clearable
                maxlength="20"
                input-class="text-uppercase text-weight-bold"
                @update:model-value="
                  (v) => (postavke.zadanaRegistracija = urediUnosRegistracije(v || ''))
                "
              />
            </q-item-section>
          </q-item>

          <!-- 4. ANPR (AI) servis za kontrolora (prikaz adrese + olovka za Wi-Fi/hotspot IP + test veze) -->
          <q-item v-if="jeAdmin">
            <q-item-section avatar
              ><q-icon name="document_scanner" color="primary"
            /></q-item-section>
            <q-item-section>
              <q-item-label>{{ $t('postavke.anprAdresa') }}</q-item-label>
              <q-item-label caption class="ellipsis">{{ aktivnaAnprAdresa() }}</q-item-label>
              <div class="q-mt-sm">
                <q-btn
                  outline
                  dense
                  size="sm"
                  color="primary"
                  icon="wifi_tethering"
                  no-caps
                  :label="$t('postavke.anprTestiraj')"
                  :loading="testiramAnpr"
                  @click="provjeriAnpr"
                />
              </div>
            </q-item-section>
            <q-item-section side top>
              <q-btn
                flat
                round
                dense
                icon="edit"
                color="primary"
                :aria-label="$t('postavke.anprUrediNaslov')"
                @click="urediAnprAdresu"
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { ref } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { jeAdmin } from '@/services/auth'
import { postavke } from '@/services/postavke'
import {
  urediUnosRegistracije,
  aktivnaAnprAdresa,
  normalizirajAnprUrl,
  testirajAnprVezu,
} from '@/services/anpr'

const $q = useQuasar()
const { t } = useI18n()
const testiramAnpr = ref(false)

const jezici = [
  { label: 'HR', value: 'hr' },
  { label: 'EN', value: 'en-US' },
]

function urediAnprAdresu() {
  $q.dialog({
    title: t('postavke.anprUrediNaslov'),
    message: t('postavke.anprUrediPoruka'),
    prompt: {
      model: postavke.anprUrl || '',
      type: 'text',
      placeholder: '192.168.43.12',
    },
    cancel: { label: t('opcenito.odustani'), flat: true, noCaps: true },
    ok: { label: t('opcenito.spremi'), color: 'primary', unelevated: true, noCaps: true },
    persistent: true,
  }).onOk((vrijednost) => {
    postavke.anprUrl = normalizirajAnprUrl(vrijednost)
    $q.notify({ type: 'positive', message: t('opcenito.spremljeno') })
  })
}

async function provjeriAnpr() {
  testiramAnpr.value = true
  try {
    const res = await testirajAnprVezu()
    $q.notify({
      type: 'positive',
      message: t('postavke.anprVezaOk', { model: res.model || 'ANPR' }),
    })
  } catch {
    $q.notify({ type: 'negative', message: t('postavke.anprVezaGreska') })
  } finally {
    testiramAnpr.value = false
  }
}
</script>
