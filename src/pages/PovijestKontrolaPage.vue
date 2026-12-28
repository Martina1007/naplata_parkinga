<template>
  <q-page padding>
    <div class="sadrzaj-stranice q-gutter-y-md">
      <div class="row items-center">
        <div class="text-h6 text-weight-bold col">{{ $t('izbornik.povijestKontrola') }}</div>
        <q-btn flat round icon="refresh" :disable="!online" :loading="ucitavanje" @click="ucitaj" />
      </div>

      <!-- Kontrole spremljene na uređaju bez interneta -->
      <RedZaSlanje />

      <q-list v-if="kontrole.length" bordered separator class="kartica-mob">
        <q-item v-for="k in kontrole" :key="k.id" clickable @click="otvori(k)">
          <q-item-section avatar>
            <q-avatar rounded size="52px" color="grey-3">
              <q-img v-if="k.foto" :src="urlFotoKontrole(k.foto)" ratio="1" />
              <q-icon v-else name="directions_car" color="grey-7" />
            </q-avatar>
          </q-item-section>

          <q-item-section>
            <q-item-label class="text-weight-bold">{{ k.registracija_unos }}</q-item-label>
            <q-item-label caption>{{ formatDatumVrijeme(k.vrijeme_kontrole) }}</q-item-label>
            <q-item-label v-if="k.napomena" caption lines="1">{{ k.napomena }}</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-badge
              :color="k.status_naplate === 'placeno' ? 'positive' : 'negative'"
              :label="
                k.status_naplate === 'placeno' ? $t('kontrola.placeno') : $t('kontrola.nijePlaceno')
              "
            />
            <q-icon v-if="k.lat" name="place" color="primary" size="18px" class="q-mt-xs" />
          </q-item-section>
        </q-item>
      </q-list>

      <p v-else-if="!online" class="text-grey-7">{{ $t('kontrola.popisNedostupanOffline') }}</p>
      <p v-else-if="!ucitavanje" class="text-grey-7">{{ $t('kontrola.nemaKontrola') }}</p>

      <q-page-sticky position="bottom-right" :offset="[18, 18]">
        <q-btn fab icon="photo_camera" color="primary" to="/kontrola" />
      </q-page-sticky>
    </div>

    <KontrolaDetailDialog
      v-model="prikaziDetalje"
      :kontrola="odabranaKontrola"
      @obrisano="ucitaj"
    />
  </q-page>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { dohvatiKontrole, urlFotoKontrole } from '@/services/kontrola'
import { porukaGreskeBaze } from '@/services/parking'
import { online } from '@/services/mreza'
import { mojRed } from '@/services/red'
import { formatDatumVrijeme } from '@/utils/format'
import KontrolaDetailDialog from '@/components/KontrolaDetailDialog.vue'
import RedZaSlanje from '@/components/RedZaSlanje.vue'

const $q = useQuasar()
const { t } = useI18n()

const kontrole = ref([])
const ucitavanje = ref(false)
const prikaziDetalje = ref(false)
const odabranaKontrola = ref(null)

async function ucitaj() {
  if (!online.value) return
  ucitavanje.value = true
  try {
    kontrole.value = await dohvatiKontrole()
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  } finally {
    ucitavanje.value = false
  }
}

onMounted(ucitaj)
// Osvježi popis kad se veza vrati ili kad se kontrole iz reda pošalju na server
watch([online, () => mojRed.value.length], ucitaj)

function otvori(k) {
  odabranaKontrola.value = k
  prikaziDetalje.value = true
}
</script>
