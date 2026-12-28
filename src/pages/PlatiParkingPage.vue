<template>
  <q-page padding>
    <div class="sadrzaj-stranice">
      <q-card class="kartica-mob q-pa-md">
        <div class="text-h6 text-weight-bold q-mb-md">{{ $t('plati.naslov') }}</div>

        <q-form class="q-gutter-md" @submit="potvrdiPlacanje">
          <!-- 1. Registarska oznaka + brzi odabir spremljenih vozila -->
          <div>
            <div v-if="vozila.length" class="q-mb-xs">
              <div class="text-caption text-grey-7 q-mb-xs">{{ $t('plati.spremljenaVozila') }}</div>
              <q-chip
                v-for="v in vozila"
                :key="v.id"
                clickable
                :outline="registracija !== v.registracija"
                color="primary"
                :text-color="registracija === v.registracija ? 'white' : 'primary'"
                icon="directions_car"
                @click="registracija = v.registracija"
              >
                {{ v.registracija }}
              </q-chip>
            </div>

            <q-input
              v-model="registracija"
              :label="$t('plati.registracija')"
              :hint="$t('plati.registracijaUputa')"
              outlined
              maxlength="20"
              input-class="text-uppercase text-weight-bold"
              :rules="[
                (v) => !!v?.trim() || $t('greske.obavezno'),
                (v) => normalizirajRegistraciju(v).length >= 3 || $t('greske.neispravnaTablica'),
              ]"
              @update:model-value="(v) => (registracija = urediUnosRegistracije(v))"
            >
              <template #prepend><q-icon name="directions_car" color="primary" /></template>
            </q-input>

            <!-- Informativna traka ako odabrano vozilo već ima aktivnu kartu -->
            <q-banner
              v-if="aktivnaKartaOdabranogVozila"
              dense
              rounded
              class="bg-amber-1 text-dark q-mt-sm"
            >
              <template #avatar>
                <q-icon name="info" color="warning" />
              </template>
              <div class="text-caption">
                {{
                  $t('plati.aktivnaNapomena', {
                    reg: aktivnaKartaOdabranogVozila.registracija,
                    zona: aktivnaKartaOdabranogVozila.zona?.naziv || '',
                    vrijeme: formatSatMinuta(aktivnaKartaOdabranogVozila.vrijeme_isteka),
                  })
                }}
              </div>
            </q-banner>
          </div>

          <!-- 2. Odabir zone parkinga -->
          <div>
            <div class="text-subtitle2 q-mb-xs">{{ $t('plati.odaberiZonu') }}</div>
            <div class="q-gutter-y-sm">
              <q-card
                v-for="z in zone"
                :key="z.id"
                flat
                bordered
                class="zona-kartica q-pa-sm"
                :class="{ 'zona-kartica--aktivna': zonaId === z.id }"
                @click="zonaId = z.id"
              >
                <div class="row items-center no-wrap">
                  <q-avatar
                    size="36px"
                    text-color="white"
                    :style="{ backgroundColor: z.boja }"
                    class="q-mr-sm text-weight-bold"
                  >
                    {{ z.sifra }}
                  </q-avatar>
                  <div class="col">
                    <div class="text-weight-bold">{{ z.naziv }}</div>
                    <div v-if="z.opis" class="text-caption text-grey-7">{{ z.opis }}</div>
                  </div>
                  <div class="text-right q-ml-sm">
                    <div class="text-subtitle1 text-weight-bold text-primary">
                      {{ formatEuro(z.cijena_po_satu) }}
                    </div>
                    <div class="text-caption text-grey-7">/ h</div>
                  </div>
                </div>
              </q-card>
            </div>
          </div>

          <!-- 3. Trajanje (broj sati) -->
          <div>
            <div class="text-subtitle2 q-mb-xs">{{ $t('plati.trajanje') }}</div>
            <q-btn-toggle
              v-model="brojSati"
              :options="opcijeSati"
              spread
              unelevated
              no-caps
              toggle-color="primary"
              color="grey-3"
              text-color="dark"
            />
          </div>

          <!-- 4. Način plaćanja -->
          <q-select
            v-model="nacinPlacanjaId"
            :options="naciniPlacanja"
            option-value="id"
            option-label="naziv"
            emit-value
            map-options
            outlined
            :label="$t('plati.nacinPlacanja')"
            :rules="[(v) => !!v || $t('greske.obavezno')]"
          >
            <template #prepend><q-icon name="payment" color="primary" /></template>
            <template #option="scope">
              <q-item v-bind="scope.itemProps">
                <q-item-section avatar
                  ><q-icon :name="scope.opt.ikona || 'payment'"
                /></q-item-section>
                <q-item-section>{{ scope.opt.naziv }}</q-item-section>
              </q-item>
            </template>
          </q-select>

          <!-- 5. GPS lokacija parkiranog vozila (@capacitor/geolocation) -->
          <q-field :label="$t('plati.lokacijaVozila')" stack-label outlined dense>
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

          <!-- Sažetak obračuna -->
          <q-card v-if="odabranaZona" flat bordered class="q-pa-md bg-blue-1 text-dark">
            <div class="row items-center justify-between">
              <div>
                <div class="text-caption">{{ $t('plati.vrijediDo') }}</div>
                <div class="text-subtitle1 text-weight-bold">{{ predvideniIstek }}</div>
              </div>
              <div class="text-right">
                <div class="text-caption">{{ $t('plati.ukupnoZaPlatiti') }}</div>
                <div class="text-h5 text-weight-bold text-primary">
                  {{ formatEuro(ukupniIznos) }}
                </div>
              </div>
            </div>
          </q-card>

          <!-- Veliki gumb za plaćanje -->
          <q-btn
            type="submit"
            color="primary"
            size="lg"
            unelevated
            no-caps
            icon="check_circle"
            class="full-width"
            :label="$t('plati.potvrdiGumb')"
            :loading="slanje"
            :disable="!online || !zonaId"
          />
        </q-form>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { Geolocation } from '@capacitor/geolocation'
import {
  dohvatiZone,
  dohvatiCacheZona,
  dohvatiNacinePlacanja,
  dohvatiMojaVozila,
  dohvatiMojeKarte,
  dohvatiAktivnuKartuZaVozilo,
  platiParking,
  produziParking,
  porukaGreskeBaze,
} from '@/services/parking'
import { normalizirajRegistraciju, urediUnosRegistracije } from '@/services/anpr'
import { postavke } from '@/services/postavke'
import { online } from '@/services/mreza'
import { formatEuro, formatSatMinuta, jeKartaAktivna } from '@/utils/format'

const $q = useQuasar()
const { t } = useI18n()
const router = useRouter()

const registracija = ref(postavke.zadanaRegistracija || '')
const zone = ref([])
const zonaId = ref(null)
const naciniPlacanja = ref([])
const nacinPlacanjaId = ref(null)
const vozila = ref([])
const mojeKarte = ref([])
const brojSati = ref(1)
const lokacija = ref(null)
const trazimLokaciju = ref(false)
const slanje = ref(false)

const opcijeSati = [1, 2, 3, 4, 5].map((s) => ({ label: `${s} h`, value: s }))

const aktivnaKartaOdabranogVozila = computed(() => {
  const norm = normalizirajRegistraciju(registracija.value)
  if (!norm) return null
  return mojeKarte.value.find((k) => k.registracija_norm === norm && jeKartaAktivna(k)) || null
})

const odabranaZona = computed(() => zone.value.find((z) => z.id === zonaId.value) || null)
const ukupniIznos = computed(() =>
  odabranaZona.value ? Number(odabranaZona.value.cijena_po_satu) * brojSati.value : 0,
)
const predvideniIstek = computed(() => {
  const istek = new Date(Date.now() + brojSati.value * 3600 * 1000)
  return formatSatMinuta(istek.toISOString())
})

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

async function ucitajPodatke() {
  try {
    const [z, np, mv, mk] = await Promise.all([
      dohvatiZone(true),
      dohvatiNacinePlacanja(),
      dohvatiMojaVozila(),
      dohvatiMojeKarte(),
    ])
    zone.value = z
    naciniPlacanja.value = np
    vozila.value = mv
    mojeKarte.value = mk
    if (!zonaId.value && z.length) zonaId.value = z[0].id
    if (!nacinPlacanjaId.value && np.length) nacinPlacanjaId.value = np[0].id
    if (!registracija.value && mv.length) registracija.value = mv[0].registracija
  } catch (err) {
    zone.value = dohvatiCacheZona()
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  }
}

onMounted(() => {
  ucitajPodatke()
  if (postavke.autoLokacija) dohvatiLokaciju()
})

async function izvrsiPlacanje() {
  slanje.value = true
  try {
    await platiParking({
      registracija: registracija.value,
      zonaId: zonaId.value,
      nacinPlacanjaId: nacinPlacanjaId.value,
      brojSati: brojSati.value,
      lat: lokacija.value?.lat ?? null,
      lng: lokacija.value?.lng ?? null,
    })
    $q.notify({ type: 'positive', message: t('plati.uspjesno') })
    router.push('/karte')
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  } finally {
    slanje.value = false
  }
}

async function izvrsiProduzenje(kartaId) {
  slanje.value = true
  try {
    await produziParking(kartaId, 1)
    $q.notify({ type: 'positive', message: t('karte.produzenoPoruka') })
    router.push('/karte')
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  } finally {
    slanje.value = false
  }
}

async function potvrdiPlacanje() {
  slanje.value = true
  let aktivna = null
  try {
    aktivna = await dohvatiAktivnuKartuZaVozilo(registracija.value)
  } catch (err) {
    slanje.value = false
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
    return
  }
  slanje.value = false

  // 1. Isto vozilo već ima aktivnu kartu u ISTOJ zoni -> ponudi produženje za +1h
  if (aktivna && Number(aktivna.zona_id) === Number(zonaId.value)) {
    $q.dialog({
      title: t('plati.vecPlacenoIstaZonaNaslov'),
      message: t('plati.vecPlacenoIstaZonaPoruka', {
        reg: aktivna.registracija,
        zona: aktivna.zona?.naziv || odabranaZona.value?.naziv || '',
        vrijeme: formatSatMinuta(aktivna.vrijeme_isteka),
      }),
      cancel: { label: t('opcenito.odustani'), flat: true, noCaps: true },
      ok: { label: t('plati.produziZa1hGumb'), color: 'positive', unelevated: true, noCaps: true },
      persistent: true,
    }).onOk(() => izvrsiProduzenje(aktivna.id))
    return
  }

  // 2. Isto vozilo već ima aktivnu kartu u DRUGOJ zoni -> traži potvrdu korisnika
  if (aktivna && Number(aktivna.zona_id) !== Number(zonaId.value)) {
    $q.dialog({
      title: t('plati.vecPlacenoDrugaZonaNaslov'),
      message: t('plati.vecPlacenoDrugaZonaPoruka', {
        reg: aktivna.registracija,
        staraZona: aktivna.zona?.naziv || '',
        vrijeme: formatSatMinuta(aktivna.vrijeme_isteka),
        novaZona: odabranaZona.value?.naziv || '',
      }),
      cancel: { label: t('opcenito.odustani'), flat: true, noCaps: true },
      ok: { label: t('plati.platiSvejednoGumb'), color: 'warning', unelevated: true, noCaps: true },
      persistent: true,
    }).onOk(() => izvrsiPlacanje())
    return
  }

  // 3. Nema aktivne karte -> izvrši novo plaćanje
  await izvrsiPlacanje()
}
</script>
