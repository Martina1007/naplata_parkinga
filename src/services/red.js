// Red za slanje (offline pohrana) - terenske kontrole spremljene bez interneta
// Metapodaci zapisa: localStorage; fotografija: datoteka na uređaju (@capacitor/filesystem, Directory.Data)
import { ref, computed } from 'vue'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { korisnik, trenutniKorisnik } from '@/services/auth'
import { provjeriRegistraciju, spremiFotoKontrole, spremiKontrolu } from '@/services/kontrola'
import { online } from '@/services/mreza'

const KLJUC = 'naplata_parkinga_red_kontrola'

function ucitajRed() {
  try {
    return JSON.parse(localStorage.getItem(KLJUC)) ?? []
  } catch {
    return []
  }
}

const red = ref(ucitajRed())

// U web pregledniku Filesystem plugin učitava se pri prvom pozivu - učitamo ga odmah dok ima interneta
Filesystem.checkPermissions().catch(() => {})

// Svaki kontrolor vidi i šalje samo svoje zapise (isti mobitel može koristiti više korisnika)
export const mojRed = computed(() => red.value.filter((z) => z.user_id === korisnik.value?.id))

function spremiRed() {
  localStorage.setItem(KLJUC, JSON.stringify(red.value))
}

// Slika (blob/webPath URL) -> base64 tekst (jer Filesystem sprema tekst)
async function uBase64(adresaSlike) {
  const datoteka = await (await fetch(adresaSlike)).blob()
  return new Promise((resolve, reject) => {
    const citac = new FileReader()
    citac.onload = () => resolve(String(citac.result).split(',')[1])
    citac.onerror = () => reject(citac.error)
    citac.readAsDataURL(datoteka)
  })
}

// Dodavanje nove kontrole u lokalni red za slanje; vrijeme_kontrole je točno vrijeme unosa, ne slanja
export async function dodajURed(podaci, adresaSlike) {
  const id = Date.now()
  let slika = null

  if (adresaSlike) {
    slika = `red_kontrola_${id}.jpg`
    const data = await uBase64(adresaSlike)
    await Filesystem.writeFile({ path: slika, data, directory: Directory.Data })
  }

  const vrijemeKontrole = new Date().toISOString()
  red.value.unshift({
    id,
    user_id: korisnik.value?.id,
    vrijeme_kontrole: vrijemeKontrole,
    slika,
    foto: null,
    registracija_unos: podaci.registracijaUnos.trim().toUpperCase(),
    status_naplate: podaci.statusNaplate ?? null, // null = provjerit će se automatski kad se vrati internet
    karta_id: podaci.kartaId ?? null,
    lat: podaci.lat ?? null,
    lng: podaci.lng ?? null,
    napomena: podaci.napomena?.trim() || null,
  })
  spremiRed()
}

// Čitanje privremene slike iz uređaja (za prikaz u <img> i za slanje u Supabase Storage)
export async function slikaIzReda(slika) {
  const { data } = await Filesystem.readFile({ path: slika, directory: Directory.Data })
  return `data:image/jpeg;base64,${data}`
}

// Uklanjanje zapisa iz reda i brisanje privremene datoteke fotografije s uređaja
export async function makniIzReda(zapis) {
  red.value = red.value.filter((z) => z.id !== zapis.id)
  spremiRed()
  if (zapis.slika) {
    await Filesystem.deleteFile({ path: zapis.slika, directory: Directory.Data }).catch(() => {})
  }
}

let slanjeUTijeku = false // sprječava dvostruko slanje istih zapisa

// Automatsko ili ručno slanje svih kontrola iz reda; vraća broj uspješno poslanih
export async function posaljiRed() {
  if (slanjeUTijeku || !online.value || !mojRed.value.length) return 0
  slanjeUTijeku = true
  let poslano = 0

  try {
    // Supabase mora potvrditi aktivnu sesiju; ako je još obnavlja, red čeka sljedeću priliku
    if (!(await trenutniKorisnik())) return 0

    // Radimo na kopiji popisa jer makniIzReda mijenja reaktivni niz
    for (const zapis of [...mojRed.value]) {
      // 1. Ako je zapis unesen bez interneta pa status naplate još nije provjeren, provjeri ga sada
      if (!zapis.status_naplate) {
        const provjera = await provjeriRegistraciju(zapis.registracija_unos)
        zapis.status_naplate = provjera?.placeno ? 'placeno' : 'nije_placeno'
        zapis.karta_id = provjera?.karta_id ?? null
        spremiRed()
      }

      // 2. Fotografija u Supabase Storage; putanju odmah pamtimo da se kod ponovnog prekida ne šalje dvaput
      if (zapis.slika && !zapis.foto) {
        zapis.foto = await spremiFotoKontrole(await slikaIzReda(zapis.slika))
        spremiRed()
      }

      // 3. Zapisnik u tablicu kontrole s izvornim vremenom kada je uslikano
      await spremiKontrolu({
        registracijaUnos: zapis.registracija_unos,
        statusNaplate: zapis.status_naplate,
        kartaId: zapis.karta_id,
        foto: zapis.foto,
        lat: zapis.lat,
        lng: zapis.lng,
        napomena: zapis.napomena,
        vrijemeKontrole: zapis.vrijeme_kontrole,
      })

      // 4. Tek kad Supabase potvrdi, uklanjamo iz lokalnog reda i brišemo privremenu sliku
      await makniIzReda(zapis)
      poslano++
    }
  } catch {
    // Veza se ponovno prekinula - neposlani zapisi ostaju sigurno u redu
  } finally {
    slanjeUTijeku = false
  }

  return poslano
}
