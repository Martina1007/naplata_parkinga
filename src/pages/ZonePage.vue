<template>
  <q-page padding>
    <div class="sadrzaj-stranice q-gutter-y-md">
      <div class="row items-center">
        <div class="text-h6 text-weight-bold col">{{ $t('zone.naslov') }}</div>
        <q-btn
          color="primary"
          icon="add"
          no-caps
          :label="$t('opcenito.dodaj')"
          @click="otvoriDodavanje"
        />
      </div>

      <q-list v-if="zone.length" bordered separator class="kartica-mob">
        <q-item v-for="z in zone" :key="z.id">
          <q-item-section avatar>
            <q-avatar text-color="white" :style="{ backgroundColor: z.boja }">
              {{ z.sifra }}
            </q-avatar>
          </q-item-section>

          <q-item-section>
            <q-item-label class="text-weight-bold">
              {{ z.naziv }}
              <q-badge
                v-if="!z.aktivna"
                color="grey"
                :label="$t('zone.neaktivna')"
                class="q-ml-xs"
              />
            </q-item-label>
            <q-item-label caption>{{ formatEuro(z.cijena_po_satu) }} / h</q-item-label>
            <q-item-label v-if="z.opis" caption>{{ z.opis }}</q-item-label>
          </q-item-section>

          <q-item-section side>
            <div class="row no-wrap">
              <q-btn flat round dense icon="edit" @click="otvoriUredivanje(z)" />
              <q-btn flat round dense icon="delete" color="negative" @click="obrisi(z)" />
            </div>
          </q-item-section>
        </q-item>
      </q-list>
    </div>

    <!-- Dijalog za unos / uređivanje zone parkinga -->
    <q-dialog v-model="prikaziFormu">
      <q-card class="full-width" style="max-width: 430px">
        <q-form @submit="spremi">
          <q-card-section>
            <div class="text-h6">
              {{ forma.id ? $t('zone.urediZonu') : $t('zone.novaZona') }}
            </div>
          </q-card-section>

          <q-card-section class="row q-col-gutter-sm">
            <div class="col-4">
              <q-input
                v-model="forma.sifra"
                :label="$t('zone.sifra')"
                outlined
                dense
                maxlength="10"
                :rules="[(v) => !!v?.trim() || $t('greske.obavezno')]"
              />
            </div>
            <div class="col-8">
              <q-input
                v-model="forma.naziv"
                :label="$t('zone.naziv')"
                outlined
                dense
                maxlength="120"
                :rules="[(v) => !!v?.trim() || $t('greske.obavezno')]"
              />
            </div>
            <div class="col-6">
              <q-input
                v-model.number="forma.cijena_po_satu"
                :label="$t('zone.cijena')"
                suffix="€/h"
                type="number"
                step="0.1"
                min="0"
                outlined
                dense
                :rules="[(v) => (typeof v === 'number' && v >= 0) || $t('greske.neispravanBroj')]"
              />
            </div>
            <div class="col-6">
              <q-input v-model="forma.boja" :label="$t('zone.boja')" type="color" outlined dense />
            </div>
            <div class="col-12">
              <q-input v-model="forma.opis" :label="$t('zone.opis')" outlined dense />
            </div>
            <div class="col-12">
              <q-toggle v-model="forma.aktivna" :label="$t('zone.aktivna')" color="positive" />
            </div>
          </q-card-section>

          <q-card-actions align="right">
            <q-btn v-close-popup flat no-caps :label="$t('opcenito.odustani')" />
            <q-btn
              type="submit"
              color="primary"
              no-caps
              :label="$t('opcenito.spremi')"
              :loading="spremanje"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { dohvatiZone, spremiZonu, obrisiZonu, porukaGreskeBaze } from '@/services/parking'
import { formatEuro } from '@/utils/format'

const $q = useQuasar()
const { t } = useI18n()

const zone = ref([])
const prikaziFormu = ref(false)
const spremanje = ref(false)
const forma = reactive({
  id: null,
  sifra: '',
  naziv: '',
  cijena_po_satu: 1,
  boja: '#1565c0',
  opis: '',
  aktivna: true,
})

async function ucitaj() {
  try {
    zone.value = await dohvatiZone(false)
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  }
}

onMounted(ucitaj)

function otvoriDodavanje() {
  Object.assign(forma, {
    id: null,
    sifra: '',
    naziv: '',
    cijena_po_satu: 1,
    boja: '#1565c0',
    opis: '',
    aktivna: true,
  })
  prikaziFormu.value = true
}

function otvoriUredivanje(z) {
  Object.assign(forma, {
    id: z.id,
    sifra: z.sifra,
    naziv: z.naziv,
    cijena_po_satu: Number(z.cijena_po_satu),
    boja: z.boja,
    opis: z.opis || '',
    aktivna: Boolean(z.aktivna),
  })
  prikaziFormu.value = true
}

async function spremi() {
  spremanje.value = true
  try {
    await spremiZonu(forma)
    prikaziFormu.value = false
    $q.notify({ type: 'positive', message: t('opcenito.spremljeno') })
    await ucitaj()
  } catch (err) {
    $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
  } finally {
    spremanje.value = false
  }
}

function obrisi(z) {
  $q.dialog({
    title: t('opcenito.brisanje'),
    message: t('opcenito.potvrdaBrisanja', { naziv: z.naziv }),
    cancel: { label: t('opcenito.odustani'), flat: true },
    ok: { label: t('opcenito.obrisi'), color: 'negative' },
    persistent: true,
  }).onOk(async () => {
    try {
      await obrisiZonu(z.id)
      $q.notify({ type: 'positive', message: t('opcenito.obrisano') })
      await ucitaj()
    } catch (err) {
      $q.notify({ type: 'negative', message: porukaGreskeBaze(err, t) })
    }
  })
}
</script>
