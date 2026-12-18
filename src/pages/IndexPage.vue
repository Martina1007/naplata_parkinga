<template>
  <q-page padding>
    <div class="sadrzaj-stranice q-gutter-y-md">
      <!-- Naslovna kartica -->
      <q-card class="kartica-mob q-pa-lg text-center">
        <q-avatar color="primary" text-color="white" size="72px" icon="local_parking" />
        <h5 class="text-weight-bold q-mt-md q-mb-xs">{{ $t('pocetna.dobrodosli') }}</h5>
        <p class="text-grey-7 q-mb-lg">
          {{
            !jePrijavljen
              ? $t('pocetna.opisGost')
              : jeAdmin
                ? $t('pocetna.opisAdmin')
                : $t('pocetna.opisKlijent')
          }}
        </p>

        <!-- Akcije za neprijavljenog korisnika -->
        <div v-if="!jePrijavljen" class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-btn
              unelevated
              color="primary"
              size="lg"
              no-caps
              icon="login"
              to="/prijava"
              :label="$t('auth.prijava')"
              class="full-width"
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-btn
              outline
              color="primary"
              size="lg"
              no-caps
              icon="person_add"
              to="/registracija"
              :label="$t('auth.registracija')"
              class="full-width"
            />
          </div>
        </div>

        <!-- Brze akcije za administratora / kontrolora -->
        <div v-else-if="jeAdmin" class="row items-stretch q-col-gutter-sm">
          <div class="col-12">
            <q-btn
              unelevated
              color="primary"
              size="lg"
              no-caps
              icon="photo_camera"
              to="/kontrola"
              :label="$t('pocetna.pokreniKontrolu')"
              class="full-width"
            />
          </div>
          <div class="col-6">
            <q-btn
              outline
              stack
              color="primary"
              no-caps
              icon="fact_check"
              to="/povijest-kontrola"
              :label="$t('izbornik.povijestKontrola')"
              class="full-width full-height q-py-sm"
            />
          </div>
          <div class="col-6">
            <q-btn
              outline
              stack
              color="primary"
              no-caps
              icon="map"
              to="/zone"
              :label="$t('izbornik.zone')"
              class="full-width full-height q-py-sm"
            />
          </div>
        </div>

        <!-- Brze akcije za klijenta -->
        <div v-else class="row items-stretch q-col-gutter-sm">
          <div class="col-12">
            <q-btn
              unelevated
              color="primary"
              size="lg"
              no-caps
              icon="local_parking"
              to="/plati"
              :label="$t('izbornik.plati')"
              class="full-width"
            />
          </div>
          <div class="col-6">
            <q-btn
              outline
              stack
              color="primary"
              no-caps
              icon="confirmation_number"
              to="/karte"
              :label="$t('izbornik.mojeKarte')"
              class="full-width full-height q-py-sm"
            />
          </div>
          <div class="col-6">
            <q-btn
              outline
              stack
              color="primary"
              no-caps
              icon="directions_car"
              to="/vozila"
              :label="$t('izbornik.mojaVozila')"
              class="full-width full-height q-py-sm"
            />
          </div>
        </div>
      </q-card>

      <!-- Istaknuta aktivna karta za klijenta -->
      <q-card
        v-if="jePrijavljen && !jeAdmin && aktivnaKarta"
        class="kartica-mob q-pa-md"
        style="border-left: 5px solid #1b873f"
      >
        <div class="row items-center justify-between q-mb-xs">
          <q-badge color="positive" :label="$t('karte.aktivna')" />
          <span class="text-caption text-weight-bold text-positive">
            {{
              $t('karte.preostalo', {
                vrijeme: formatTrajanjeMinuta(preostaloMinuta(aktivnaKarta)),
              })
            }}
          </span>
        </div>
        <div class="row items-center justify-between q-mt-sm">
          <div class="tablica-oznaka">
            <span class="tablica-oznaka__eu">HR</span>
            <span class="tablica-oznaka__tekst">{{ aktivnaKarta.registracija }}</span>
          </div>
          <div class="text-right">
            <div class="text-weight-bold">{{ aktivnaKarta.zona?.naziv }}</div>
            <div class="text-caption text-grey-7">
              {{ $t('karte.vrijediDo') }}: {{ formatSatMinuta(aktivnaKarta.vrijeme_isteka) }}
            </div>
          </div>
        </div>

        <!-- Brzi pristup lokaciji parkiranog vozila -->
        <div
          v-if="aktivnaKarta.lat != null && aktivnaKarta.lng != null"
          class="row items-stretch q-col-gutter-xs q-mt-md"
        >
          <div class="col-9">
            <q-btn
              outline
              color="primary"
              icon="place"
              no-caps
              class="full-width full-height"
              :label="$t('karte.pronadiAuto')"
              @click="otvoriNaKarti(aktivnaKarta.lat, aktivnaKarta.lng)"
            />
          </div>
          <div class="col-3">
            <q-btn
              outline
              color="primary"
              icon="content_copy"
              no-caps
              class="full-width full-height"
              :aria-label="$t('karte.kopirajKoordinate')"
              @click="kopirajKoordinate(aktivnaKarta.lat, aktivnaKarta.lng, $q, t)"
            />
          </div>
        </div>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { jePrijavljen, jeAdmin } from '@/services/auth'
import {
  dohvatiMojeKarte,
  dohvatiCacheKarata,
  otvoriNaKarti,
  kopirajKoordinate,
} from '@/services/parking'
import { online } from '@/services/mreza'
import {
  jeKartaAktivna,
  preostaloMinuta,
  formatTrajanjeMinuta,
  formatSatMinuta,
} from '@/utils/format'

const $q = useQuasar()
const { t } = useI18n()
const aktivnaKarta = ref(null)

async function ucitajAktivnu() {
  if (!jePrijavljen.value || jeAdmin.value) {
    aktivnaKarta.value = null
    return
  }
  try {
    const karte = online.value ? await dohvatiMojeKarte() : dohvatiCacheKarata()
    aktivnaKarta.value = karte.find((k) => jeKartaAktivna(k)) || null
  } catch {
    const cache = dohvatiCacheKarata()
    aktivnaKarta.value = cache.find((k) => jeKartaAktivna(k)) || null
  }
}

onMounted(ucitajAktivnu)
watch([jePrijavljen, jeAdmin], ucitajAktivnu)
</script>
