<template>
  <q-page padding>
    <div class="sadrzaj-stranice">
      <q-card class="kartica-mob q-pa-lg">
        <div class="text-h5 text-weight-bold q-mb-sm">{{ $t('oAplikaciji.naslov') }}</div>
        <p class="text-grey-8">
          {{ jeAdmin ? $t('oAplikaciji.opisAdmin') : $t('oAplikaciji.opis') }}
        </p>

        <div class="text-subtitle1 text-weight-bold q-mb-sm">
          {{ $t('oAplikaciji.mogucnostiNaslov') }}
        </div>
        <q-list bordered separator>
          <q-item v-for="kljuc in stavke" :key="kljuc">
            <q-item-section avatar><q-icon name="check_circle" color="positive" /></q-item-section>
            <q-item-section>{{ $t('oAplikaciji.mogucnosti.' + kljuc) }}</q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { computed } from 'vue'
import { jeAdmin } from '@/services/auth'

const stavke = computed(() =>
  jeAdmin.value ? ['kontrola', 'offlineKontrola', 'zoneAdmin'] : ['placanje', 'karte', 'lokacija'],
)
</script>
