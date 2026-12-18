<template>
  <div class="fullscreen bg-primary text-white text-center q-pa-md flex flex-center">
    <div>
      <div style="font-size: 18vh">404</div>
      <div class="text-h5 q-mb-md" style="opacity: 0.85">{{ $t('greske.stranicaNePostoji') }}</div>
      <q-btn
        color="white"
        text-color="primary"
        unelevated
        to="/"
        :label="$t('izbornik.pocetna')"
        no-caps
      />
    </div>
  </div>
</template>
