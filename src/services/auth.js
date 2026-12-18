// Servis za autentifikaciju i uloge korisnika preko Supabase Auth + tablice "profili"
import { ref, computed } from 'vue'
import { supabase, jeSupabaseKonfiguriran } from '@/boot/supabase'

export const korisnik = ref(null) // objekt iz Supabase Auth (id, email, user_metadata)
export const profil = ref(null) // redak iz tablice profili ({ id, ime, uloga })
export const authSpreman = ref(false)

export const jePrijavljen = computed(() => !!korisnik.value)
export const jeAdmin = computed(() => profil.value?.uloga === 'admin')
export const imeKorisnika = computed(
  () => profil.value?.ime || korisnik.value?.user_metadata?.ime || korisnik.value?.email || '',
)

let pokrenuto = null

async function ucitajProfil(user) {
  if (!user) {
    profil.value = null
    return null
  }
  const { data } = await supabase
    .from('profili')
    .select('id, ime, uloga')
    .eq('id', user.id)
    .maybeSingle()

  profil.value = data || {
    id: user.id,
    ime: user.user_metadata?.ime || user.email,
    uloga: 'user',
  }
  return profil.value
}

// Jednokratna inicijalizacija sesije i slušatelja promjene prijave
export function osigurajAuth() {
  if (pokrenuto) return pokrenuto
  pokrenuto = (async () => {
    if (!jeSupabaseKonfiguriran) {
      authSpreman.value = true
      return
    }
    try {
      const { data } = await supabase.auth.getSession()
      korisnik.value = data.session?.user ?? null
      await ucitajProfil(korisnik.value)
    } catch {
      korisnik.value = null
      profil.value = null
    } finally {
      authSpreman.value = true
    }

    supabase.auth.onAuthStateChange((_dogadaj, session) => {
      korisnik.value = session?.user ?? null
      // Dohvat profila izvan sinkronog callbacka da se izbjegne blokiranje Supabase auth locka
      setTimeout(() => {
        ucitajProfil(korisnik.value)
      }, 0)
    })
  })()
  return pokrenuto
}

export async function registracija(ime, email, lozinka) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password: lozinka,
    options: { data: { ime: ime.trim() } },
  })
  if (error) throw error
  korisnik.value = data.user
  await ucitajProfil(data.user)
  return data.user
}

export async function prijava(email, lozinka) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password: lozinka,
  })
  if (error) throw error
  korisnik.value = data.user
  await ucitajProfil(data.user)
  return { user: data.user, profil: profil.value }
}

export async function odjava() {
  await supabase.auth.signOut()
  korisnik.value = null
  profil.value = null
}

const GRESKE = {
  invalid_credentials: 'auth.greske.neispravniPodaci',
  user_already_exists: 'auth.greske.zauzeto',
  email_exists: 'auth.greske.zauzeto',
  weak_password: 'auth.greske.kratkaLozinka',
  email_address_invalid: 'auth.greske.email',
  email_not_confirmed: 'auth.greske.emailNijePotvrden',
}

export function porukaGreskeAuth(err, t) {
  if (!jeSupabaseKonfiguriran) return t('greske.nemaSupabase')
  if (err?.name === 'AuthRetryableFetchError' || err?.message?.includes('fetch')) {
    return t('auth.greske.mreza')
  }
  return t(GRESKE[err?.code] || 'auth.greske.nepoznata')
}
