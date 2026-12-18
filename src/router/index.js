import { defineRouter } from '#q-app'
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router'
import routes from './routes.js'
import { osigurajAuth, jePrijavljen, jeAdmin } from '@/services/auth'

export default defineRouter(() => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  })

  // Zaštita stranica prema prijavi (Supabase sesija) i ulozi korisnika (user / admin)
  Router.beforeEach(async (to) => {
    await osigurajAuth()

    if (to.meta.trebaPrijava && !jePrijavljen.value) {
      return { path: '/prijava', query: { povratak: to.fullPath } }
    }
    if (to.meta.samoAdmin && !jeAdmin.value) {
      return '/'
    }
  })

  return Router
})
