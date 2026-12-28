// Modul za obradu i automatsko prepoznavanje registarskih oznaka (ANPR - YOLOv5s + fast-plate-ocr)
import { Capacitor } from '@capacitor/core'
import { postavke } from './postavke'

const ENV_ANPR_URL = (import.meta.env.VITE_ANPR_API_URL || '').trim()

// Zadana adresa ANPR servisa: fizički mobitel preko USB (adb reverse) koristi 127.0.0.1,
// Android emulator koristi 10.0.2.2, a web preglednik localhost
export function zadaniAnprUrl() {
  if (ENV_ANPR_URL) return ENV_ANPR_URL
  if (Capacitor.getPlatform() === 'android') {
    return 'http://127.0.0.1:8000/api/prepoznaj'
  }
  return 'http://localhost:8000/api/prepoznaj'
}

export function dohvatiKandidateAnprUrl() {
  const rucni = (postavke.anprUrl || '').trim()
  if (rucni) return [rucni]
  if (ENV_ANPR_URL) return [ENV_ANPR_URL]
  if (Capacitor.getPlatform() === 'android') {
    return ['http://127.0.0.1:8000/api/prepoznaj', 'http://10.0.2.2:8000/api/prepoznaj']
  }
  return ['http://localhost:8000/api/prepoznaj']
}

export const jeAnprAktivan = true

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

async function fetchSTimeoutom(url, opcije, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...opcije, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

// Provjera je li ANPR poslužitelj dostupan (/health)
export async function testirajAnprVezu() {
  let zadnjaGreska = new Error('ANPR servis nije dostupan')
  for (const url of dohvatiKandidateAnprUrl()) {
    const healthUrl = url.replace(/\/api\/prepoznaj\/?$/, '/health')
    try {
      const odgovor = await fetchSTimeoutom(healthUrl, {}, 3500)
      if (odgovor.ok) return await odgovor.json()
    } catch (err) {
      zadnjaGreska = err
    }
  }
  throw zadnjaGreska
}

// Slanje fotografije na lokalni FastAPI ANPR servis (YOLOv5s + fast-plate-ocr)
export async function prepoznajRegistraciju(adresaSlike) {
  const kandidati = dohvatiKandidateAnprUrl()
  if (!kandidati.length || !adresaSlike) {
    return { dostupno: false, registracija: null, pouzdanost: null }
  }

  const blob = await (await fetch(adresaSlike)).blob()
  let zadnjaGreska = new Error('ANPR servis nije dostupan')

  for (const url of kandidati) {
    const formData = new FormData()
    formData.append('image', blob, 'tablica.jpg')
    try {
      const odgovor = await fetchSTimeoutom(url, { method: 'POST', body: formData }, 20000)
      if (!odgovor.ok) {
        zadnjaGreska = new Error('ANPR servis nije dostupan')
        continue
      }
      const podaci = await odgovor.json()
      return {
        dostupno: true,
        registracija: podaci.registracija || podaci.plate || null,
        pouzdanost: podaci.pouzdanost ?? podaci.confidence ?? null,
        model: podaci.model || null,
      }
    } catch (err) {
      zadnjaGreska = err
    }
  }

  throw zadnjaGreska
}
