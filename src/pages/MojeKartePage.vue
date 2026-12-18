<template>
  <q-page padding>
    <div class="sadrzaj-stranice q-gutter-y-md">
      <div class="row items-center">
        <div class="text-h6 text-weight-bold col">{{ $t('karte.naslov') }}</div>
        <q-btn flat round icon="refresh" :loading="ucitavanje" @click="ucitaj" />
      </div>

      <!-- Obavijest kad prikazujemo karte iz lokalne pohrane (offline) -->
      <q-banner v-if="izCachea" rounded class="bg-orange-1 text-dark">
        <template #avatar><q-icon name="cloud_off" color="warning" /></template>
        {{ $t('karte.offlinePrikaz') }}
      </q-banner>

      <!-- Aktivne karte -->
      <template v-if="aktivneKarte.length">
        <div class="text-subtitle2 text-positive text-weight-bold">{{ $t('karte.aktivne') }}</div>
        <q-card
          v-for="k in aktivneKarte"
          :key="k.id"
          class="kartica-mob q-pa-md cursor-pointer"
          style="border-left: 5px solid #1b873f"
          @click="otvoriDetalje(k)"
        >
          <div class="row items-center justify-between q-mb-sm">
            <div class="tablica-oznaka">
              <span class="tablica-oznaka__eu">HR</span>
              <span class="tablica-oznaka__tekst">{{ k.registracija }}</span>
            </div>
            <q-badge color="positive" :label="$t('karte.aktivna')" />
          </div>

          <div class="row items-center justify-between">
            <div>
              <div class="text-weight-medium">{{ k.zona?.naziv }}</div>
              <div class="text-caption text-grey-7">
                {{ $t('karte.vrijediDo') }}:
                <strong>{{ formatSatMinuta(k.vrijeme_isteka) }}</strong>
              </div>
            </div>
            <div class="text-right">
              <div class="text-subtitle1 text-weight-bold text-positive">
                {{ formatTrajanjeMinuta(preostaloMinuta(k, sadaMs)) }}
              </div>
              <div class="text-caption text-grey-7">{{ formatEuro(k.iznos) }}</div>
            </div>
          </div>
        </q-card>
      </template>

      <!-- Prošle / istekle karte -->
      <div>
        <div class="text-subtitle2 text-grey-7 q-mb-xs">{{ $t('karte.povijest') }}</div>
        <q-list v-if="prosleKarte.length" bordered separator class="kartica-mob">
          <q-item v-for="k in prosleKarte" :key="k.id" clickable @click="otvoriDetalje(k)">
            <q-item-section avatar>
              <q-avatar
                size="38px"
                text-color="white"
                :style="{ backgroundColor: k.zona?.boja || '#607d8b' }"
              >
                {{ k.zona?.sifra || 'P' }}
              </q-avatar>
            </q-item-section>
            <q-item-section>
              <q-item-label class="text-weight-bold">{{ k.registracija }}</q-item-label>
              <q-item-label caption>
                {{ formatDatumVrijeme(k.vrijeme_pocetka) }} · {{ k.broj_sati }} h
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <div class="text-weight-bold">{{ formatEuro(k.iznos) }}</div>
              <q-badge color="grey-6" :label="$t('karte.istekla')" />
            </q-item-section>
          </q-item>
        </q-list>
        <p v-else-if="!aktivneKarte.length && !ucitavanje" class="text-grey-7">
          {{ $t('karte.nemaKarata') }}
        </p>
      </div>

      <!-- Plutajući gumb za brzo plaćanje -->
      <q-page-sticky position="bottom-right" :offset="[18, 18]">
        <q-btn fab icon="add" color="primary" to="/plati" />
      </q-page-sticky>
    </div>

    <!-- Dijalog detalja parkirne karte -->
    <KartaDetailDialog v-model="prikaziDetalje" :karta="odabranaKarta" @produzeno="ucitaj" />
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { dohvatiMojeKarte, dohvatiCacheKarata, porukaGreskeBaze } from '@/services/parking'
import { online } from '@/services/mreza'
import {
  formatEuro,
  formatDatumVrijeme,
  formatSatMinuta,
  jeKartaAktivna,
  preostaloMinuta,
  formatTrajanjeMinuta,
} from '@/utils/format'
import KartaDetailDialog from '@/components/KartaDetailDialog.vue'

const $q = useQuasar()
const { t } = useI18n()

const karte = ref([])
const ucitavanje = ref(false)
const izCachea = ref(false)
const sadaMs = ref(Date.now())
let timer = null

const aktivneKarte = computed(() => karte.value.filter((k) => jeKartaAktivna(k, sadaMs.value)))
const prosleKarte = computed(() => karte.value.filter((k) => !jeKartaAktivna(k, sadaMs.value)))

async function ucitaj() {
  ucitavanje.value = true
  try {
    if (online.value) {
      karte.value = await dohvatiMojeKarte()
      izCachea.value = false
    } else {
      karte.value = dohvatiCacheKarata()
      izCachea.value = true
    }
  } catch (err) {
    const cache = dohvatiCacheKarata()
    if (cache.length) {
      karte.value = cache
      izCachea.value = true
    } else {
      $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
    }
  } finally {
    ucitavanje.value = false
  }
}

onMounted(() => {
  ucitaj()
  // Osvježavanje preostalog vremena svake 30 sekundi
  timer = setInterval(() => {
    sadaMs.value = Date.now()
  }, 30000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

const prikaziDetalje = ref(false)
const odabranaKarta = ref(null)

function otvoriDetalje(karta) {
  odabranaKarta.value = karta
  prikaziDetalje.value = true
}
</script>
