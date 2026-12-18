<template>
  <q-page padding>
    <div class="sadrzaj-stranice q-gutter-y-md">
      <!-- Kartica za kameru i unos registarske oznake -->
      <q-card class="kartica-mob q-pa-md">
        <div class="text-h6 text-weight-bold q-mb-sm">{{ $t('kontrola.naslov') }}</div>

        <!-- Pregled fotografije s kamere (običan <img> radi podrške za Android file URI) -->
        <div v-if="foto" class="q-mb-sm relative-position">
          <img :src="foto" class="pregled-kamere" alt="Fotografija vozila" />
          <q-btn
            round
            dense
            size="sm"
            icon="close"
            color="dark"
            class="absolute-top-right q-ma-xs"
            @click="foto = null"
          />
        </div>
        <div
          v-else
          class="q-pa-lg text-center rounded-borders q-mb-sm"
          style="border: 2px dashed rgba(13, 71, 161, 0.25)"
        >
          <q-icon name="photo_camera" size="44px" color="grey-5" />
          <div class="text-caption text-grey-7 q-mt-xs">{{ $t('kontrola.uputaKamera') }}</div>
        </div>

        <!-- Gumbi kamera i galerija (@capacitor/camera) -->
        <div class="row q-col-gutter-sm q-mb-md">
          <div class="col-6">
            <q-btn
              unelevated
              color="primary"
              icon="photo_camera"
              no-caps
              class="full-width"
              :label="$t('kontrola.uslikaj')"
              @click="uslikaj"
            />
          </div>
          <div class="col-6">
            <q-btn
              outline
              color="primary"
              icon="photo_library"
              no-caps
              class="full-width"
              :label="$t('kontrola.galerija')"
              @click="izGalerije"
            />
          </div>
        </div>

        <!-- Ručni unos registarske oznake ispod fotografije (kasnije automatski puni ML model) -->
        <q-form @submit="provjeri">
          <q-input
            v-model="registracija"
            :label="$t('kontrola.upisiTablicu')"
            :hint="$t('kontrola.tablicaUputa')"
            outlined
            maxlength="20"
            input-class="text-uppercase text-weight-bold text-h6"
            class="q-mb-md"
            :rules="[
              (v) => !!v?.trim() || $t('greske.obavezno'),
              (v) => normalizirajRegistraciju(v).length >= 3 || $t('greske.neispravnaTablica'),
            ]"
            @update:model-value="(v) => (registracija = urediUnosRegistracije(v))"
          >
            <template #prepend><q-icon name="directions_car" color="primary" /></template>
            <template v-if="registracija" #append>
              <q-icon name="close" class="cursor-pointer" @click="ocistiSve" />
            </template>
          </q-input>

          <q-btn
            type="submit"
            color="primary"
            size="lg"
            unelevated
            no-caps
            icon="search"
            class="full-width"
            :label="$t('kontrola.provjeriGumb')"
            :loading="provjeravam"
            :disable="!online"
          />
        </q-form>
      </q-card>

      <!-- Rezultat provjere naplate -->
      <q-card
        v-if="rezultat"
        class="kartica-mob overflow-hidden"
        :style="{ borderTop: '6px solid ' + (rezultat.placeno ? '#1b873f' : '#c62828') }"
      >
        <q-card-section
          :class="rezultat.placeno ? 'bg-positive text-white' : 'bg-negative text-white'"
        >
          <div class="row items-center no-wrap">
            <q-icon
              :name="rezultat.placeno ? 'check_circle' : 'cancel'"
              size="40px"
              class="q-mr-md"
            />
            <div>
              <div class="text-h6 text-weight-bold">
                {{ rezultat.placeno ? $t('kontrola.placeno') : $t('kontrola.nijePlaceno') }}
              </div>
              <div class="text-subtitle2">{{ registracija }}</div>
            </div>
          </div>
        </q-card-section>

        <q-card-section v-if="rezultat.placeno" class="q-gutter-y-xs">
          <div class="row justify-between">
            <span class="text-grey-7">{{ $t('karte.zona') }}</span>
            <span class="text-weight-bold">{{ rezultat.zona_naziv }}</span>
          </div>
          <div class="row justify-between">
            <span class="text-grey-7">{{ $t('karte.vrijediDo') }}</span>
            <span class="text-weight-bold text-positive">
              {{ formatDatumVrijeme(rezultat.vrijeme_isteka) }}
            </span>
          </div>
          <div class="row justify-between">
            <span class="text-grey-7">{{ $t('kontrola.preostalo') }}</span>
            <span class="text-weight-bold">
              {{ formatTrajanjeMinuta(rezultat.preostalo_minuta) }}
            </span>
          </div>
          <div v-if="rezultat.vlasnik_ime" class="row justify-between">
            <span class="text-grey-7">{{ $t('kontrola.korisnik') }}</span>
            <span>{{ rezultat.vlasnik_ime }}</span>
          </div>
        </q-card-section>

        <q-card-section v-else>
          <p class="q-mb-none text-negative">{{ $t('kontrola.nemaVazeceKarte') }}</p>
        </q-card-section>

        <q-separator />

        <!-- GPS lokacija i napomena za spremanje zapisnika kontrole -->
        <q-card-section class="q-gutter-y-sm">
          <q-field :label="$t('kontrola.lokacijaKontrole')" stack-label outlined dense>
            <template #prepend><q-icon name="place" color="primary" /></template>
            <template #control>
              <div v-if="lokacija" class="self-center full-width text-caption">
                {{ lokacija.lat.toFixed(5) }}, {{ lokacija.lng.toFixed(5) }}
              </div>
              <div v-else class="self-center full-width text-caption text-grey-7">
                {{ $t('plati.nemaLokacije') }}
              </div>
            </template>
            <template #append>
              <q-btn
                flat
                round
                dense
                icon="my_location"
                :loading="trazimLokaciju"
                @click="dohvatiLokaciju"
              />
            </template>
          </q-field>

          <q-input
            v-model="napomena"
            :label="$t('kontrola.napomena')"
            outlined
            dense
            type="textarea"
            autogrow
          />

          <div class="row q-col-gutter-sm q-pt-xs">
            <div class="col-7">
              <q-btn
                unelevated
                color="primary"
                icon="save"
                no-caps
                class="full-width"
                :label="$t('kontrola.spremiZapisnik')"
                :loading="spremam"
                @click="spremiZapisnik"
              />
            </div>
            <div class="col-5">
              <q-btn
                outline
                color="primary"
                icon="share"
                no-caps
                class="full-width"
                :label="$t('karte.podijeli')"
                @click="podijeliRezultat"
              />
            </div>
          </div>
        </q-card-section>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { Capacitor } from '@capacitor/core'
import { Camera } from '@capacitor/camera'
import { Geolocation } from '@capacitor/geolocation'
import { Share } from '@capacitor/share'
import {
  jeAnprAktivan,
  normalizirajRegistraciju,
  urediUnosRegistracije,
  prepoznajRegistraciju,
} from '@/services/anpr'
import { provjeriRegistraciju, spremiFotoKontrole, spremiKontrolu } from '@/services/kontrola'
import { kartaUrl, porukaGreskeBaze } from '@/services/parking'
import { postavke } from '@/services/postavke'
import { online } from '@/services/mreza'
import { formatDatumVrijeme, formatTrajanjeMinuta } from '@/utils/format'

const $q = useQuasar()
const { t } = useI18n()

const foto = ref(null)
const registracija = ref('')
const rezultat = ref(null)
const napomena = ref('')
const lokacija = ref(null)

const trazimLokaciju = ref(false)
const provjeravam = ref(false)
const spremam = ref(false)

const OPCIJE_SLIKE = { quality: 70, webUseInput: true }

async function postaviSliku(slika) {
  foto.value = slika.uri ? Capacitor.convertFileSrc(slika.uri) : slika.webPath
  rezultat.value = null

  // Priprema za kasniji ML model: ako je ANPR URL postavljen, automatski popunjava tablicu
  if (jeAnprAktivan) {
    try {
      const anpr = await prepoznajRegistraciju(foto.value)
      if (anpr.registracija) {
        registracija.value = urediUnosRegistracije(anpr.registracija)
      }
    } catch {
      $q.notify({ type: 'warning', message: t('kontrola.anprGreska') })
    }
  }
}

async function uslikaj() {
  try {
    const slika = await Camera.takePhoto(OPCIJE_SLIKE)
    await postaviSliku(slika)
  } catch {
    // korisnik je odustao ili kamera nije dostupna
  }
}

async function izGalerije() {
  try {
    const { results } = await Camera.chooseFromGallery(OPCIJE_SLIKE)
    if (results?.length) await postaviSliku(results[0])
  } catch {
    // korisnik je odustao
  }
}

async function dohvatiLokaciju() {
  trazimLokaciju.value = true
  try {
    const poz = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 })
    lokacija.value = { lat: poz.coords.latitude, lng: poz.coords.longitude }
  } catch {
    $q.notify({ type: 'warning', message: t('plati.lokacijaNedostupna') })
  } finally {
    trazimLokaciju.value = false
  }
}

onMounted(() => {
  if (postavke.autoLokacija) dohvatiLokaciju()
})

async function provjeri() {
  provjeravam.value = true
  try {
    rezultat.value = await provjeriRegistraciju(registracija.value)
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  } finally {
    provjeravam.value = false
  }
}

async function spremiZapisnik() {
  if (!rezultat.value) return
  spremam.value = true
  try {
    const putanjaFoto = foto.value ? await spremiFotoKontrole(foto.value) : null
    await spremiKontrolu({
      registracijaUnos: registracija.value,
      statusNaplate: rezultat.value.placeno ? 'placeno' : 'nije_placeno',
      kartaId: rezultat.value.karta_id ?? null,
      foto: putanjaFoto,
      lat: lokacija.value?.lat ?? null,
      lng: lokacija.value?.lng ?? null,
      napomena: napomena.value,
    })
    $q.notify({ type: 'positive', message: t('kontrola.zapisnikSpremljen') })
    ocistiSve()
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  } finally {
    spremam.value = false
  }
}

async function podijeliRezultat() {
  if (!rezultat.value) return
  const statusTekst = rezultat.value.placeno ? t('kontrola.placeno') : t('kontrola.nijePlaceno')
  const tekst = [
    `${t('kontrola.naslov')}: ${registracija.value}`,
    `Status: ${statusTekst}`,
    rezultat.value.placeno
      ? `${t('karte.zona')}: ${rezultat.value.zona_naziv} (${t('karte.vrijediDo')}: ${formatDatumVrijeme(rezultat.value.vrijeme_isteka)})`
      : '',
    napomena.value ? `${t('kontrola.napomena')}: ${napomena.value}` : '',
    lokacija.value ? kartaUrl(lokacija.value.lat, lokacija.value.lng) : '',
  ]
    .filter(Boolean)
    .join('\n')

  try {
    await Share.share({ title: `${t('kontrola.naslov')} - ${registracija.value}`, text: tekst })
  } catch {
    // korisnik je zatvorio dijalog dijeljenja
  }
}

function ocistiSve() {
  foto.value = null
  registracija.value = ''
  rezultat.value = null
  napomena.value = ''
}
</script>
