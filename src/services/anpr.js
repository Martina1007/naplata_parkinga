// Modul za obradu i prepoznavanje registarskih oznaka (ANPR)
// Trenutno pripremljeno za ručni unos nakon fotografiranja;
// kada ML model bude istreniran, dovoljno je povezati API poziv u funkciji prepoznajRegistraciju().

const ANPR_API_URL = (import.meta.env.VITE_ANPR_API_URL || '').trim()

export const jeAnprAktivan = Boolean(ANPR_API_URL)

// Normalizacija za usporedbu s bazom: "ri-123 ab" -> "RI123AB"
export function normalizirajRegistraciju(tekst) {
  return String(tekst || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

// Lijepi prikaz velikim slovima bez suvišnih razmaka
export function urediUnosRegistracije(tekst) {
  return String(tekst || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-\s]/g, '')
    .trim()
}

// Pripremljeno sučelje za kasniju integraciju istreniranog ML modela
export async function prepoznajRegistraciju(adresaSlike) {
  if (!ANPR_API_URL || !adresaSlike) {
    return { dostupno: false, registracija: null, pouzdanost: null }
  }

  const blob = await (await fetch(adresaSlike)).blob()
  const formData = new FormData()
  formData.append('image', blob, 'tablica.jpg')

  const odgovor = await fetch(ANPR_API_URL, { method: 'POST', body: formData })
  if (!odgovor.ok) {
    throw new Error('ANPR servis nije dostupan')
  }
  const podaci = await odgovor.json()
  return {
    dostupno: true,
    registracija: podaci.registracija || podaci.plate || null,
    pouzdanost: podaci.pouzdanost ?? podaci.confidence ?? null,
  }
}
