<template>
  <!-- Dijalog s detaljima terenske kontrole (fotografija, status, GPS lokacija, dijeljenje, brisanje) -->
  <q-dialog v-if="kontrola" v-model="prikazi">
    <q-card class="full-width" style="max-width: 460px">
      <q-img v-if="kontrola.foto" :src="urlFotoKontrole(kontrola.foto)" ratio="4/3" />

      <q-card-section>
        <div class="row items-center justify-between q-mb-xs">
          <div class="tablica-oznaka">
            <span class="tablica-oznaka__eu">HR</span>
            <span class="tablica-oznaka__tekst">{{ kontrola.registracija_unos }}</span>
          </div>
          <q-badge
            :color="kontrola.status_naplate === 'placeno' ? 'positive' : 'negative'"
            :label="
              kontrola.status_naplate === 'placeno'
                ? $t('kontrola.placeno')
                : $t('kontrola.nijePlaceno')
            "
          />
        </div>

        <div class="text-caption text-grey-7 q-mt-xs">
          {{ formatDatumVrijeme(kontrola.vrijeme_kontrole) }}
        </div>

        <div v-if="kontrola.karta" class="q-mt-sm">
          <div>
            <strong>{{ $t('karte.zona') }}:</strong> {{ kontrola.karta.zona?.naziv }}
          </div>
          <div>
            <strong>{{ $t('karte.vrijediDo') }}:</strong>
            {{ formatDatumVrijeme(kontrola.karta.vrijeme_isteka) }}
          </div>
        </div>

        <p v-if="kontrola.napomena" class="q-mt-sm q-mb-none">{{ kontrola.napomena }}</p>

        <div v-if="kontrola.lat != null && kontrola.lng != null" class="q-mt-md q-gutter-y-xs">
          <div class="row items-center justify-between text-caption text-grey-7">
            <span>{{ $t('kontrola.lokacijaKontrole') }}</span>
            <span class="text-weight-medium">
              {{ formatKoordinate(kontrola.lat, kontrola.lng) }}
            </span>
          </div>
          <div class="row items-stretch q-col-gutter-xs">
            <div class="col-8">
              <q-btn
                unelevated
                color="primary"
                icon="place"
                no-caps
                class="full-width full-height"
                :label="$t('kontrola.prikaziNaKarti')"
                @click="otvoriNaKarti(kontrola.lat, kontrola.lng)"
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
                @click="kopirajKoordinate(kontrola.lat, kontrola.lng, $q, t)"
              />
            </div>
          </div>
        </div>
      </q-card-section>

      <q-separator />

      <q-card-actions align="right">
        <q-btn
          flat
          icon="share"
          color="primary"
          no-caps
          :label="$t('karte.podijeli')"
          @click="podijeli"
        />
        <q-btn
          flat
          icon="delete"
          color="negative"
          no-caps
          :disable="!online"
          :label="$t('opcenito.obrisi')"
          @click="obrisi"
        />
        <q-btn v-close-popup flat no-caps :label="$t('opcenito.zatvori')" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { Share } from '@capacitor/share'
import { obrisiKontrolu, urlFotoKontrole } from '@/services/kontrola'
import {
  kartaUrl,
  formatKoordinate,
  otvoriNaKarti,
  kopirajKoordinate,
  porukaGreskeBaze,
} from '@/services/parking'
import { online } from '@/services/mreza'
import { formatDatumVrijeme } from '@/utils/format'

const $q = useQuasar()
const { t } = useI18n()

const prikazi = defineModel({ type: Boolean, default: false })
const props = defineProps({
  kontrola: { type: Object, default: null },
})
const emit = defineEmits(['obrisano'])

async function podijeli() {
  const k = props.kontrola
  const status = k.status_naplate === 'placeno' ? t('kontrola.placeno') : t('kontrola.nijePlaceno')
  try {
    await Share.share({
      title: `${t('kontrola.naslov')} - ${k.registracija_unos}`,
      text: [
        `${k.registracija_unos} – ${status}`,
        formatDatumVrijeme(k.vrijeme_kontrole),
        k.napomena || '',
        k.lat && k.lng ? kartaUrl(k.lat, k.lng) : '',
      ]
        .filter(Boolean)
        .join('\n'),
      url: k.foto ? urlFotoKontrole(k.foto) : undefined,
    })
  } catch {
    // korisnik je zatvorio dijeljenje
  }
}

function obrisi() {
  $q.dialog({
    title: t('opcenito.brisanje'),
    message: t('opcenito.potvrdaBrisanja', { naziv: props.kontrola.registracija_unos }),
    cancel: { label: t('opcenito.odustani'), flat: true },
    ok: { label: t('opcenito.obrisi'), color: 'negative' },
    persistent: true,
  }).onOk(async () => {
    try {
      await obrisiKontrolu(props.kontrola)
      prikazi.value = false
      $q.notify({ type: 'positive', message: t('opcenito.obrisano') })
      emit('obrisano')
    } catch (err) {
      $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
    }
  })
}
</script>
