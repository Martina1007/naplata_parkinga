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

          <!-- 4. Zadana registarska oznaka -->
          <q-item>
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
        </q-list>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { postavke } from '@/services/postavke'
import { urediUnosRegistracije } from '@/services/anpr'

const jezici = [
  { label: 'HR', value: 'hr' },
  { label: 'EN', value: 'en-US' },
]
</script>
