// Rute mobilne aplikacije Naplata parkinga
const routes = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', component: () => import('@/pages/IndexPage.vue') },
      { path: 'prijava', component: () => import('@/pages/PrijavaPage.vue') },
      { path: 'registracija', component: () => import('@/pages/RegistracijaPage.vue') },

      // Klijentski ekrani (prijavljeni korisnici)
      {
        path: 'plati',
        component: () => import('@/pages/PlatiParkingPage.vue'),
        meta: { trebaPrijava: true },
      },
      {
        path: 'karte',
        component: () => import('@/pages/MojeKartePage.vue'),
        meta: { trebaPrijava: true },
      },
      {
        path: 'vozila',
        component: () => import('@/pages/MojaVozilaPage.vue'),
        meta: { trebaPrijava: true },
      },

      // Administratorski ekrani (terenska kontrola i upravljanje zonama)
      {
        path: 'kontrola',
        component: () => import('@/pages/KontrolaPage.vue'),
        meta: { trebaPrijava: true, samoAdmin: true },
      },
      {
        path: 'povijest-kontrola',
        component: () => import('@/pages/PovijestKontrolaPage.vue'),
        meta: { trebaPrijava: true, samoAdmin: true },
      },
      {
        path: 'zone',
        component: () => import('@/pages/ZonePage.vue'),
        meta: { trebaPrijava: true, samoAdmin: true },
      },

      // Zajednički ekrani (dostupni svima)
      { path: 'postavke', component: () => import('@/pages/PostavkePage.vue') },
      { path: 'o-aplikaciji', component: () => import('@/pages/OAplikacijiPage.vue') },
    ],
  },

  {
    path: '/:catchAll(.*)*',
    component: () => import('@/pages/ErrorNotFound.vue'),
  },
]

export default routes
