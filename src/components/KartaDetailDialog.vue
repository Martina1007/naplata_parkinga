<template>
  <!-- Dijalog s detaljima parkirne karte: GPS karta vozila, Dijeljenje potvrde, Produženje -->
  <q-dialog v-if="karta" v-model="prikazi">
    <q-card class="full-width" style="max-width: 440px">
      <q-card-section class="text-white" :class="aktivna ? 'bg-positive' : 'bg-grey-7'">
        <div class="row items-center justify-between">
          <div class="text-overline">
            {{ aktivna ? $t('karte.aktivna') : $t('karte.istekla') }}
          </div>
          <div class="text-h6 text-weight-bold">{{ formatEuro(karta.iznos) }}</div>
        </div>
        <div class="q-mt-xs">
          <div class="tablica-oznaka">
            <span class="tablica-oznaka__eu">HR</span>
            <span class="tablica-oznaka__tekst">{{ karta.registracija }}</span>
          </div>
        </div>
      </q-card-section>

      <q-card-section class="q-gutter-y-sm">
        <div class="row justify-between">
          <span class="text-grey-7">{{ $t('karte.zona') }}</span>
          <span class="text-weight-bold">{{ karta.zona?.naziv }}</span>
        </div>
        <div class="row justify-between">
          <span class="text-grey-7">{{ $t('karte.pocetak') }}</span>
          <span>{{ formatDatumVrijeme(karta.vrijeme_pocetka) }}</span>
        </div>
        <div class="row justify-between">
          <span class="text-grey-7">{{ $t('karte.vrijediDo') }}</span>
          <span class="text-weight-bold">{{ formatDatumVrijeme(karta.vrijeme_isteka) }}</span>
        </div>
        <div class="row justify-between">
          <span class="text-grey-7">{{ $t('plati.trajanje') }}</span>
          <span>{{ karta.broj_sati }} h</span>
        </div>
        <div class="row justify-between">
          <span class="text-grey-7">{{ $t('plati.nacinPlacanja') }}</span>
          <span>{{ karta.nacin?.naziv }}</span>
        </div>

        <!-- GPS lokacija parkiranog auta -->
        <div v-if="karta.lat != null && karta.lng != null" class="q-mt-sm q-gutter-y-xs">
          <div class="row items-center justify-between text-caption text-grey-7">
            <span>{{ $t('plati.lokacijaVozila') }}</span>
            <span class="text-weight-medium">{{ formatKoordinate(karta.lat, karta.lng) }}</span>
          </div>
          <div class="row items-stretch q-col-gutter-xs">
            <div class="col-8">
              <q-btn
                unelevated
                color="primary"
                icon="place"
                no-caps
                class="full-width full-height"
                :label="$t('karte.pronadiAuto')"
                @click="otvoriNaKarti(karta.lat, karta.lng)"
              />
            </div>
            <div class="col-4">
              <q-btn
                outline
                color="primary"
                icon="content_copy"
                no-caps
                class="full-width full-height"
                :aria-label="$t('karte.kopirajKoordinate')"
                @click="kopirajKoordinate(karta.lat, karta.lng, $q, t)"
              />
            </div>
          </div>
        </div>
      </q-card-section>

      <q-separator />

      <q-card-actions align="right" class="q-pa-sm">
        <q-btn
          v-if="aktivna"
          flat
          color="positive"
          icon="more_time"
          no-caps
          :label="$t('karte.produzi1h')"
          :loading="produzujem"
          @click="produzi"
        />
        <q-btn
          flat
          color="primary"
          icon="share"
          no-caps
          :label="$t('karte.podijeli')"
          @click="podijeli"
        />
        <q-btn v-close-popup flat no-caps :label="$t('opcenito.zatvori')" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { Share } from '@capacitor/share'
import {
  produziParking,
  kartaUrl,
  formatKoordinate,
  otvoriNaKarti,
  kopirajKoordinate,
  porukaGreskeBaze,
} from '@/services/parking'
import { formatEuro, formatDatumVrijeme, jeKartaAktivna } from '@/utils/format'

const $q = useQuasar()
const { t } = useI18n()

const prikazi = defineModel({ type: Boolean, default: false })
const props = defineProps({
  karta: { type: Object, default: null },
})
const emit = defineEmits(['produzeno'])

const produzujem = ref(false)
const aktivna = computed(() => jeKartaAktivna(props.karta))

async function produzi() {
  produzujem.value = true
  try {
    await produziParking(props.karta.id, 1)
    $q.notify({ type: 'positive', message: t('karte.produzenoPoruka') })
    prikazi.value = false
    emit('produzeno')
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  } finally {
    produzujem.value = false
  }
}

async function podijeli() {
  const k = props.karta
  const tekst = [
    `${t('app.naslov')} - ${k.registracija}`,
    `${t('karte.zona')}: ${k.zona?.naziv || ''}`,
    `${t('karte.vrijediDo')}: ${formatDatumVrijeme(k.vrijeme_isteka)}`,
    `${t('plati.ukupnoZaPlatiti')}: ${formatEuro(k.iznos)}`,
    k.lat && k.lng ? kartaUrl(k.lat, k.lng) : '',
  ]
    .filter(Boolean)
    .join('\n')

  try {
    await Share.share({
      title: `${t('app.naslov')} - ${k.registracija}`,
      text: tekst,
    })
  } catch {
    // korisnik je zatvorio dijalog dijeljenja ili preglednik ne podržava Web Share
  }
}
</script>
