// Servis za zone parkinga, načine plaćanja, vozila korisnika i parkirne karte (Supabase + lokalni cache)
import { copyToClipboard } from 'quasar'
import { supabase } from '@/boot/supabase'
import { normalizirajRegistraciju } from './anpr'

const CACHE_KARTE = 'naplata_parkinga_cache_karte'
const CACHE_ZONE = 'naplata_parkinga_cache_zone'

// ----- Zone parkinga -----
export async function dohvatiZone(samoAktivne = true) {
  let upit = supabase.from('zone_parkinga').select('*').order('sifra', { ascending: true })
  if (samoAktivne) upit = upit.eq('aktivna', true)
  const { data, error } = await upit
  if (error) throw error
  if (samoAktivne) {
    localStorage.setItem(CACHE_ZONE, JSON.stringify(data))
  }
  return data
}

export function dohvatiCacheZona() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_ZONE)) || []
  } catch {
    return []
  }
}

export async function spremiZonu(zona) {
  const payload = {
    sifra: zona.sifra.trim().toUpperCase(),
    naziv: zona.naziv.trim(),
    cijena_po_satu: Number(zona.cijena_po_satu),
    boja: zona.boja || '#1565c0',
    opis: zona.opis?.trim() || null,
    aktivna: Boolean(zona.aktivna),
  }
  if (zona.id) {
    const { data, error } = await supabase
      .from('zone_parkinga')
      .update(payload)
      .eq('id', zona.id)
      .select()
      .single()
    if (error) throw error
    return data
  }
  const { data, error } = await supabase.from('zone_parkinga').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function obrisiZonu(id) {
  const { error } = await supabase.from('zone_parkinga').delete().eq('id', id)
  if (error) throw error
}

// ----- Načini plaćanja -----
export async function dohvatiNacinePlacanja() {
  const { data, error } = await supabase
    .from('nacini_placanja')
    .select('*')
    .eq('aktivan', true)
    .order('id', { ascending: true })
  if (error) throw error
  return data
}

// ----- Moja vozila -----
export async function dohvatiMojaVozila() {
  const { data, error } = await supabase
    .from('moja_vozila')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function dodajVozilo(registracija, opis = '') {
  const regCisto = registracija.trim().toUpperCase()
  const regNorm = normalizirajRegistraciju(regCisto)
  const { data, error } = await supabase
    .from('moja_vozila')
    .insert({
      registracija: regCisto,
      registracija_norm: regNorm,
      opis: opis.trim() || null,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function obrisiVozilo(id) {
  const { error } = await supabase.from('moja_vozila').delete().eq('id', id)
  if (error) throw error
}

// ----- Parkirne karte (s offline predmemorijom u localStorage) -----
export async function dohvatiMojeKarte() {
  const { data, error } = await supabase
    .from('parkirne_karte')
    .select(
      '*, zona:zone_parkinga(sifra, naziv, boja, cijena_po_satu), nacin:nacini_placanja(naziv, ikona)',
    )
    .order('vrijeme_pocetka', { ascending: false })
  if (error) throw error
  localStorage.setItem(CACHE_KARTE, JSON.stringify(data))
  return data
}

export function dohvatiCacheKarata() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KARTE)) || []
  } catch {
    return []
  }
}

// Provjerava ima li prijavljeni korisnik već aktivnu parkirnu kartu za unesenu registraciju
export async function dohvatiAktivnuKartuZaVozilo(registracija) {
  const regNorm = normalizirajRegistraciju(registracija)
  if (!regNorm) return null

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from('parkirne_karte')
    .select('*, zona:zone_parkinga(id, sifra, naziv, boja, cijena_po_satu)')
    .eq('user_id', user.id)
    .eq('registracija_norm', regNorm)
    .gt('vrijeme_isteka', new Date().toISOString())
    .order('vrijeme_isteka', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return data
}

// Poziva sigurnu RPC funkciju na bazi (baza računa iznos i vrijeme_isteka)
export async function platiParking({
  registracija,
  zonaId,
  nacinPlacanjaId,
  brojSati,
  lat = null,
  lng = null,
}) {
  const { data, error } = await supabase.rpc('plati_parking', {
    p_registracija: registracija,
    p_zona_id: zonaId,
    p_nacin_placanja_id: nacinPlacanjaId,
    p_broj_sati: brojSati,
    p_lat: lat,
    p_lng: lng,
  })
  if (error) throw error
  return data
}

// Produženje postojeće karte (+1h ili više)
export async function produziParking(kartaId, dodatniSati = 1) {
  const { data, error } = await supabase.rpc('produzi_parking', {
    p_karta_id: kartaId,
    p_dodatni_sati: dodatniSati,
  })
  if (error) throw error
  return data
}

export function kartaUrl(lat, lng) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
}

export function formatKoordinate(lat, lng) {
  return `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`
}

export function otvoriNaKarti(lat, lng) {
  if (lat == null || lng == null) return
  window.open(kartaUrl(lat, lng), '_blank', 'noopener')
}

export async function kopirajKoordinate(lat, lng, $q, t) {
  if (lat == null || lng == null) return
  try {
    await copyToClipboard(formatKoordinate(lat, lng))
    $q.notify({ type: 'positive', message: t('karte.koordinateKopirane'), timeout: 1800 })
  } catch {
    $q.notify({ type: 'warning', message: t('greske.opcenita') })
  }
}

export function porukaGreskeBaze(err, t) {
  if (err?.message?.includes('fetch')) return t('auth.greske.mreza')
  if (err?.code === '23505') return t('greske.postoji')
  if (err?.code === '23503') return t('greske.koristiSe')
  return err?.message || t('greske.opcenita')
}
