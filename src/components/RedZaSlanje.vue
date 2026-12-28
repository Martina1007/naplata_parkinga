<template>
  <!-- Kontrole spremljene na uređaj bez interneta - prikazuju se samo dok čekaju slanje -->
  <q-list v-if="mojRed.length" bordered separator class="kartica-mob">
    <q-item class="bg-amber-1 text-dark">
      <q-item-section>
        <q-item-label class="text-weight-bold">
          {{ $t('red.naslov') }} ({{ mojRed.length }})
        </q-item-label>
      </q-item-section>
      <q-item-section side>
        <q-btn
          flat
          dense
          no-caps
          icon="cloud_upload"
          color="primary"
          :label="$t('red.posalji')"
          :disable="!online"
          :loading="slanje"
          @click="posalji"
        />
      </q-item-section>
    </q-item>

    <q-item v-for="z in mojRed" :key="z.id">
      <q-item-section avatar>
        <q-avatar rounded size="54px" color="grey-3">
          <img v-if="slike[z.id]" :src="slike[z.id]" class="slicica-reda" alt="Fotografija" />
          <q-icon v-else name="photo_camera" color="grey-7" />
        </q-avatar>
      </q-item-section>

      <q-item-section>
        <q-item-label class="text-weight-bold">{{ z.registracija_unos }}</q-item-label>
        <q-item-label caption>{{ formatDatumVrijeme(z.vrijeme_kontrole) }}</q-item-label>
        <q-item-label v-if="z.napomena" caption lines="1">{{ z.napomena }}</q-item-label>
        <q-item-label caption class="text-warning text-weight-medium">
          <q-icon name="schedule" size="14px" class="q-mr-xs" />
          {{ $t('red.cekaSlanje') }}
        </q-item-label>
      </q-item-section>

      <q-item-section side>
        <q-btn flat round dense icon="delete" color="negative" @click="obrisi(z)" />
      </q-item-section>
    </q-item>
  </q-list>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { online } from '@/services/mreza'
import { mojRed, slikaIzReda, makniIzReda, posaljiRed } from '@/services/red'
import { formatDatumVrijeme } from '@/utils/format'

const $q = useQuasar()
const { t } = useI18n()

const slanje = ref(false)
const slike = ref({}) // id zapisa -> data:image/jpeg;base64,...

watch(
  mojRed,
  async (zapisi) => {
    for (const z of zapisi) {
      if (z.slika && !slike.value[z.id]) {
        slike.value[z.id] = await slikaIzReda(z.slika).catch(() => null)
      }
    }
  },
  { immediate: true },
)

async function posalji() {
  slanje.value = true
  const broj = await posaljiRed()
  slanje.value = false
  if (broj) {
    $q.notify({ type: 'positive', message: t('red.poslano', { broj }) })
  }
}

function obrisi(zapis) {
  $q.dialog({
    title: t('opcenito.brisanje'),
    message: t('opcenito.potvrdaBrisanja', { naziv: zapis.registracija_unos }),
    cancel: { label: t('opcenito.odustani'), flat: true, noCaps: true },
    ok: { label: t('opcenito.obrisi'), color: 'negative', noCaps: true },
    persistent: true,
  }).onOk(() => makniIzReda(zapis))
}
</script>

<style scoped>
.slicica-reda {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
