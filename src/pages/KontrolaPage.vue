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
            @click="oslobodiFoto"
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

        <!-- Status automatskog AI prepoznavanja tablice -->
        <q-banner v-if="ocitavamTablicu" dense rounded class="bg-blue-1 text-primary q-mb-md">
          <template #avatar>
            <q-spinner color="primary" size="22px" />
          </template>
          <div class="text-caption text-weight-medium">{{ $t('kontrola.anprUcitavanje') }}</div>
        </q-banner>

        <!-- Obavijest o radu bez interneta (lokalna pohrana i naknadno slanje) -->
        <q-banner v-if="!online" dense rounded class="bg-amber-1 text-dark q-mb-md">
          <template #avatar>
            <q-icon name="cloud_off" color="warning" />
          </template>
          <div class="text-caption">{{ $t('kontrola.offlineNapomena') }}</div>
        </q-banner>

        <!-- Unos registarske oznake (automatski puni ANPR model ili ručni ispravak) -->
        <q-form @submit="online ? provjeri() : spremiOffline()">
          <q-input
            v-model="registracija"
            :label="$t('kontrola.upisiTablicu')"
            :hint="$t('kontrola.tablicaUputa')"
            outlined
            maxlength="20"
            input-class="text-uppercase text-weight-bold text-h6"
            class="q-mb-md"
            :loading="ocitavamTablicu"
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

          <!-- Kad nema interneta: GPS i napomena su dostupni odmah za lokalno spremanje -->
          <div v-if="!online" class="q-gutter-y-sm q-mb-md">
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
          </div>

          <q-btn
            v-if="online"
            type="submit"
            color="primary"
            size="lg"
            unelevated
            no-caps
            icon="search"
            class="full-width"
            :label="$t('kontrola.provjeriGumb')"
            :loading="provjeravam"
          />
          <q-btn
            v-else
            type="submit"
            color="warning"
            text-color="dark"
            size="lg"
            unelevated
            no-caps
            icon="save"
            class="full-width"
            :label="$t('kontrola.spremiLokalnoGumb')"
            :loading="spremam"
          />
        </q-form>
      </q-card>

      <!-- Kontrole spremljene na uređaj koje čekaju povratak interneta -->
      <RedZaSlanje />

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
import { ref, onMounted, onUnmounted } from 'vue'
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
import { dodajURed } from '@/services/red'
import { kartaUrl, porukaGreskeBaze } from '@/services/parking'
import { postavke } from '@/services/postavke'
import { online } from '@/services/mreza'
import { formatDatumVrijeme, formatTrajanjeMinuta } from '@/utils/format'
import RedZaSlanje from '@/components/RedZaSlanje.vue'

const $q = useQuasar()
const { t } = useI18n()

const foto = ref(null)
const registracija = ref('')
const rezultat = ref(null)
const napomena = ref('')
const lokacija = ref(null)

const trazimLokaciju = ref(false)
const ocitavamTablicu = ref(false)
const provjeravam = ref(false)
const spremam = ref(false)

const OPCIJE_SLIKE = { quality: 70, webUseInput: true }

function oslobodiFoto() {
  if (foto.value?.startsWith('blob:')) {
    URL.revokeObjectURL(foto.value)
  }
  foto.value = null
}

function mozePrikazatiSliku(url) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    img.src = url
  })
}

async function postaviSliku(slika) {
  oslobodiFoto()
  const izvor = slika.webPath || (slika.uri ? Capacitor.convertFileSrc(slika.uri) : null)
  const jeHeic = /\.heic$|\.heif$/i.test(slika.uri || '')
  const jpegThumbnail = slika.thumbnail ? `data:image/jpeg;base64,${slika.thumbnail}` : null

  // Samsung galerija često sprema fotografije u HEIC formatu koji WebView <img> ne podržava;
  // tada koristimo JPEG koji je Capacitor Camera već dekodirao u slika.thumbnail
  if (jeHeic && jpegThumbnail) {
    foto.value = jpegThumbnail
  } else if (izvor) {
    try {
      const res = await fetch(izvor)
      const rawBlob = await res.blob()
      const imgBlob = rawBlob.type?.startsWith('image/')
        ? rawBlob
        : new Blob([rawBlob], { type: 'image/jpeg' })
      const blobUrl = URL.createObjectURL(imgBlob)
      if (await mozePrikazatiSliku(blobUrl)) {
        foto.value = blobUrl
      } else {
        URL.revokeObjectURL(blobUrl)
        foto.value = jpegThumbnail || izvor
      }
    } catch {
      foto.value = jpegThumbnail || izvor
    }
  } else if (jpegThumbnail) {
    foto.value = jpegThumbnail
  }

  if (!foto.value) return
  rezultat.value = null

  // Automatsko prepoznavanje tablice putem YOLOv5s + fast-plate-ocr ANPR servisa
  // (samo popunjava polje; kontrolor zatim pregleda oznaku i klikne "Provjeri naplatu")
  if (jeAnprAktivan) {
    ocitavamTablicu.value = true
    try {
      const anpr = await prepoznajRegistraciju(foto.value)
      if (anpr.registracija) {
        registracija.value = urediUnosRegistracije(anpr.registracija)
        const postotak = Math.round((anpr.pouzdanost ?? 0) * 100)
        $q.notify({
          type: 'positive',
          message: t('kontrola.anprPrepoznato', { reg: registracija.value, postotak }),
          timeout: 2500,
        })
      } else {
        $q.notify({ type: 'info', message: t('kontrola.anprNijePronadena') })
      }
    } catch {
      $q.notify({ type: 'warning', message: t('kontrola.anprGreska') })
    } finally {
      ocitavamTablicu.value = false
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

async function spremiOffline() {
  spremam.value = true
  try {
    await dodajURed(
      {
        registracijaUnos: registracija.value,
        statusNaplate: rezultat.value
          ? rezultat.value.placeno
            ? 'placeno'
            : 'nije_placeno'
          : null,
        kartaId: rezultat.value?.karta_id ?? null,
        lat: lokacija.value?.lat ?? null,
        lng: lokacija.value?.lng ?? null,
        napomena: napomena.value,
      },
      foto.value,
    )
    $q.notify({ type: 'warning', message: t('red.spremljenoLokalno'), timeout: 3500 })
    ocistiSve()
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  } finally {
    spremam.value = false
  }
}

async function spremiZapisnik() {
  if (!rezultat.value) return
  if (!online.value) {
    await spremiOffline()
    return
  }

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
    // Ako je veza pukla usred spremanja, zapis ne propada nego ide u lokalni red
    if (!online.value || err?.message?.includes('fetch')) {
      spremam.value = false
      await spremiOffline()
      return
    }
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
  oslobodiFoto()
  registracija.value = ''
  rezultat.value = null
  napomena.value = ''
}

onUnmounted(oslobodiFoto)
</script>
