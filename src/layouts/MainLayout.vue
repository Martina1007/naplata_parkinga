<template>
  <q-layout view="hHh Lpr fFf">
    <!-- Gornje zaglavlje -->
    <q-header elevated class="bg-primary text-white">
      <q-toolbar>
        <q-btn
          flat
          dense
          round
          icon="menu"
          aria-label="Izbornik"
          @click="izbornikOtvoren = !izbornikOtvoren"
        />

        <q-toolbar-title class="row items-center no-wrap">
          <q-icon name="local_parking" size="26px" color="accent" class="q-mr-xs" />
          <router-link to="/" class="text-white text-weight-bold" style="text-decoration: none">
            {{ $t('app.naslov') }}
          </router-link>
        </q-toolbar-title>

        <!-- Oznaka offline načina rada (@capacitor/network) -->
        <q-chip
          v-if="!online"
          dense
          color="negative"
          text-color="white"
          icon="wifi_off"
          :label="$t('app.offline')"
          class="q-mr-xs"
        />

        <!-- Brza promjena teme -->
        <q-btn
          flat
          dense
          round
          :icon="$q.dark.isActive ? 'light_mode' : 'dark_mode'"
          @click="postavke.tamniNacin = !postavke.tamniNacin"
        />

        <!-- Gumb Prijava ili izbornik prijavljenog korisnika -->
        <q-btn
          v-if="!jePrijavljen"
          flat
          dense
          no-caps
          icon="login"
          :label="$q.screen.lt.sm ? undefined : $t('auth.prijava')"
          to="/prijava"
        />

        <q-btn v-else flat dense round icon="account_circle">
          <q-menu anchor="bottom right" self="top right">
            <q-list style="min-width: 230px">
              <q-item>
                <q-item-section avatar>
                  <q-icon :name="jeAdmin ? 'verified_user' : 'person'" color="primary" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="text-weight-bold">{{ imeKorisnika }}</q-item-label>
                  <q-item-label caption>{{ korisnik?.email }}</q-item-label>
                  <q-item-label caption>
                    <q-badge
                      :color="jeAdmin ? 'secondary' : 'primary'"
                      :label="$t('auth.uloge.' + (jeAdmin ? 'admin' : 'user'))"
                    />
                  </q-item-label>
                </q-item-section>
              </q-item>

              <q-separator />

              <q-item>
                <q-item-section avatar><q-icon name="translate" /></q-item-section>
                <q-item-section>
                  <q-btn-toggle
                    v-model="postavke.jezik"
                    :options="jezici"
                    flat
                    dense
                    toggle-color="primary"
                  />
                </q-item-section>
              </q-item>

              <q-separator />

              <q-item v-close-popup clickable :disable="!online" @click="odjavi">
                <q-item-section avatar><q-icon name="logout" color="negative" /></q-item-section>
                <q-item-section>{{ $t('auth.odjava') }}</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-toolbar>
    </q-header>

    <!-- Hamburger izbornik (q-drawer) -->
    <q-drawer v-model="izbornikOtvoren" show-if-above bordered>
      <q-list>
        <div class="row items-center q-px-md q-pt-md q-pb-sm">
          <div class="col">
            <div class="text-subtitle1 text-weight-bold text-primary">{{ $t('app.naslov') }}</div>
            <div v-if="jePrijavljen" class="text-caption text-grey-7">
              {{ imeKorisnika }} ({{ $t('auth.uloge.' + (jeAdmin ? 'admin' : 'user')) }})
            </div>
          </div>
          <q-btn
            v-if="$q.screen.lt.md"
            flat
            dense
            round
            icon="close"
            @click="izbornikOtvoren = false"
          />
        </div>

        <q-separator class="q-mb-xs" />

        <q-item
          v-for="stavka in stavkeIzbornika"
          :key="stavka.link"
          clickable
          :to="stavka.link"
          exact
        >
          <q-item-section avatar><q-icon :name="stavka.icon" /></q-item-section>
          <q-item-section>
            <q-item-label>{{ $t(stavka.label) }}</q-item-label>
          </q-item-section>
        </q-item>

        <template v-if="jePrijavljen">
          <q-separator class="q-my-sm" />
          <q-item clickable :disable="!online" @click="odjavi">
            <q-item-section avatar><q-icon name="logout" color="negative" /></q-item-section>
            <q-item-section class="text-negative">{{ $t('auth.odjava') }}</q-item-section>
          </q-item>
        </template>
      </q-list>
    </q-drawer>

    <!-- Glavni sadržaj -->
    <q-page-container>
      <q-banner v-if="!jeSupabaseKonfiguriran" class="bg-warning text-dark">
        <template #avatar><q-icon name="warning" /></template>
        {{ $t('greske.nemaSupabase') }}
      </q-banner>
      <router-view />
    </q-page-container>

    <!-- Donja navigacijska traka na mobitelu (upravljanje palcem) -->
    <q-footer
      v-if="jePrijavljen && $q.screen.lt.md"
      bordered
      :class="$q.dark.isActive ? 'bg-dark text-blue-3' : 'bg-white text-primary'"
    >
      <q-tabs
        dense
        :active-color="$q.dark.isActive ? 'blue-3' : 'primary'"
        :indicator-color="$q.dark.isActive ? 'blue-3' : 'primary'"
        :class="$q.dark.isActive ? 'text-grey-4' : 'text-grey-7'"
      >
        <template v-if="jeAdmin">
          <q-route-tab
            to="/kontrola"
            icon="photo_camera"
            :label="$t('izbornik.kontrolaKratko')"
            no-caps
          />
          <q-route-tab
            to="/povijest-kontrola"
            icon="history"
            :label="$t('izbornik.povijestKratko')"
            no-caps
          >
            <q-badge v-if="mojRed.length" color="warning" text-color="dark" floating>
              {{ mojRed.length }}
            </q-badge>
          </q-route-tab>
          <q-route-tab to="/zone" icon="map" :label="$t('izbornik.zoneKratko')" no-caps />
          <q-route-tab to="/postavke" icon="settings" :label="$t('izbornik.postavke')" no-caps />
        </template>
        <template v-else>
          <q-route-tab
            to="/plati"
            icon="local_parking"
            :label="$t('izbornik.platiKratko')"
            no-caps
          />
          <q-route-tab
            to="/karte"
            icon="confirmation_number"
            :label="$t('izbornik.karteKratko')"
            no-caps
          />
          <q-route-tab
            to="/vozila"
            icon="directions_car"
            :label="$t('izbornik.vozilaKratko')"
            no-caps
          />
          <q-route-tab to="/postavke" icon="settings" :label="$t('izbornik.postavke')" no-caps />
        </template>
      </q-tabs>
    </q-footer>
  </q-layout>
</template>

<script setup>
import { ref, computed, watch, watchEffect, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { jeSupabaseKonfiguriran } from '@/boot/supabase'
import {
  korisnik,
  jePrijavljen,
  jeAdmin,
  imeKorisnika,
  osigurajAuth,
  odjava,
} from '@/services/auth'
import { postavke } from '@/services/postavke'
import { online, pratiMrezu } from '@/services/mreza'
import { mojRed, posaljiRed } from '@/services/red'

const router = useRouter()
const $q = useQuasar()
const { t, locale } = useI18n({ useScope: 'global' })

const izbornikOtvoren = ref(false)
const jezici = [
  { label: 'HR', value: 'hr' },
  { label: 'EN', value: 'en-US' },
]

watchEffect(() => {
  $q.dark.set(postavke.tamniNacin)
  locale.value = postavke.jezik
})

onMounted(() => {
  osigurajAuth()
  pratiMrezu()
})

// Automatsko slanje kontrola iz offline reda: pri pokretanju, kad se veza vrati i kad Supabase obnovi prijavu
watch(
  [online, korisnik],
  async () => {
    const broj = await posaljiRed()
    if (broj) {
      $q.notify({ type: 'positive', message: t('red.poslano', { broj }) })
    }
  },
  { immediate: true },
)

const stavkeIzbornika = computed(() => {
  const stavke = [{ label: 'izbornik.pocetna', icon: 'home', link: '/' }]

  if (jePrijavljen.value && jeAdmin.value) {
    stavke.push(
      { label: 'izbornik.kontrola', icon: 'photo_camera', link: '/kontrola' },
      { label: 'izbornik.povijestKontrola', icon: 'fact_check', link: '/povijest-kontrola' },
      { label: 'izbornik.zone', icon: 'map', link: '/zone' },
    )
  } else if (jePrijavljen.value) {
    stavke.push(
      { label: 'izbornik.plati', icon: 'local_parking', link: '/plati' },
      { label: 'izbornik.mojeKarte', icon: 'confirmation_number', link: '/karte' },
      { label: 'izbornik.mojaVozila', icon: 'directions_car', link: '/vozila' },
    )
  }

  stavke.push(
    { label: 'izbornik.postavke', icon: 'settings', link: '/postavke' },
    { label: 'izbornik.oAplikaciji', icon: 'info', link: '/o-aplikaciji' },
  )
  return stavke
})

async function odjavi() {
  await odjava()
  router.push('/prijava')
}
</script>
