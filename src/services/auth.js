// Servis za autentifikaciju i uloge korisnika preko Supabase Auth + tablice "profili"
// Prijavljeni korisnik i profil pamte se i u localStorage, pa prijava vrijedi i bez interneta
import { ref, computed } from 'vue'
import { supabase, jeSupabaseKonfiguriran } from '@/boot/supabase'

const KLJUC_KORISNIK = 'naplata_parkinga_korisnik'
const KLJUC_PROFIL = 'naplata_parkinga_profil'

function ucitajJson(kljuc) {
  try {
    return JSON.parse(localStorage.getItem(kljuc))
  } catch {
    return null
  }
}

export const korisnik = ref(ucitajJson(KLJUC_KORISNIK))
export const profil = ref(ucitajJson(KLJUC_PROFIL))
export const authSpreman = ref(false)

export const jePrijavljen = computed(() => !!korisnik.value)
export const jeAdmin = computed(() => profil.value?.uloga === 'admin')
export const imeKorisnika = computed(
  () => profil.value?.ime || korisnik.value?.user_metadata?.ime || korisnik.value?.email || '',
)

function spremiLokalno(user, prof) {
  if (user) {
    localStorage.setItem(KLJUC_KORISNIK, JSON.stringify(user))
  } else {
    localStorage.removeItem(KLJUC_KORISNIK)
  }
  if (prof) {
    localStorage.setItem(KLJUC_PROFIL, JSON.stringify(prof))
  } else {
    localStorage.removeItem(KLJUC_PROFIL)
  }
}

let pokrenuto = null

async function ucitajProfil(user) {
  if (!user) {
    profil.value = null
    return null
  }
  try {
    const { data, error } = await supabase
      .from('profili')
      .select('id, ime, uloga')
      .eq('id', user.id)
      .maybeSingle()

    if (!error && data) {
      profil.value = data
      spremiLokalno(user, data)
      return data
    }
  } catch {
    // Bez interneta zadržavamo ranije spremljeni profil za istog korisnika
  }

  if (profil.value?.id === user.id) {
    return profil.value
  }

  const zamjenski = {
    id: user.id,
    ime: user.user_metadata?.ime || user.email,
    uloga: 'user',
  }
  profil.value = zamjenski
  spremiLokalno(user, zamjenski)
  return zamjenski
}

// Provjerava ima li aktivnu Supabase sesiju na serveru (koristi red za slanje pri povratku mreže)
export async function trenutniKorisnik() {
  if (!jeSupabaseKonfiguriran) return null
  try {
    const { data, error } = await supabase.auth.getUser()
    if (error || !data?.user) return null
    return data.user
  } catch {
    return null
  }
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
      if (data.session?.user) {
        korisnik.value = data.session.user
        spremiLokalno(data.session.user, profil.value)
        await ucitajProfil(data.session.user)
      }
      // Ako nema sesije, a korisnik je zapamćen u localStorage (offline rad), ostaje prijavljen do odjave
    } catch {
      // Bez interneta ostaje zapamćeni korisnik iz localStorage
    } finally {
      authSpreman.value = true
    }

    supabase.auth.onAuthStateChange((dogadaj, session) => {
      if (session?.user) {
        korisnik.value = session.user
        spremiLokalno(session.user, profil.value)
        // Dohvat profila izvan sinkronog callbacka da se izbjegne blokiranje Supabase auth locka
        setTimeout(() => {
          ucitajProfil(session.user)
        }, 0)
      } else if (dogadaj === 'SIGNED_OUT') {
        korisnik.value = null
        profil.value = null
        spremiLokalno(null, null)
      }
      // Nema sesije, a nije odjava -> vjerojatno nema interneta: korisnik ostaje zapamćen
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
  try {
    await supabase.auth.signOut()
  } finally {
    korisnik.value = null
    profil.value = null
    spremiLokalno(null, null)
  }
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
