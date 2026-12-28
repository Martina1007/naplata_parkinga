// Servis za administratorsku terensku kontrolu (provjera tablice, upload slike u Storage, povijest kontrola)
import { supabase } from '@/boot/supabase'
import { normalizirajRegistraciju } from './anpr'

const SPREMNIK = 'kontrole'

// Provjera statusa naplate preko zaštićene SQL RPC funkcije (provjerava je_admin())
export async function provjeriRegistraciju(registracija) {
  const { data, error } = await supabase.rpc('provjeri_registraciju', {
    p_registracija: registracija,
  })
  if (error) throw error
  return data
}

// Upload fotografije s kamere u Supabase Storage: kontrole/<admin_id>/<timestamp>.jpg
export async function spremiFotoKontrole(adresaSlike) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const datoteka = await (await fetch(adresaSlike)).blob()
  const putanja = `${user.id}/${Date.now()}.jpg`

  const { error } = await supabase.storage
    .from(SPREMNIK)
    .upload(putanja, datoteka, { contentType: 'image/jpeg' })
  if (error) throw error
  return putanja
}

export function urlFotoKontrole(putanja) {
  if (!putanja) return null
  return supabase.storage.from(SPREMNIK).getPublicUrl(putanja).data.publicUrl
}

// Spremanje zapisnika terenske kontrole u bazu
export async function spremiKontrolu({
  registracijaUnos,
  statusNaplate,
  kartaId = null,
  foto = null,
  lat = null,
  lng = null,
  napomena = null,
  vrijemeKontrole = null,
}) {
  const redak = {
    registracija_unos: registracijaUnos.trim().toUpperCase(),
    registracija_norm: normalizirajRegistraciju(registracijaUnos),
    status_naplate: statusNaplate,
    karta_id: kartaId,
    foto,
    lat,
    lng,
    napomena: napomena?.trim() || null,
  }
  if (vrijemeKontrole) {
    redak.vrijeme_kontrole = vrijemeKontrole
  }

  const { data, error } = await supabase.from('kontrole').insert(redak).select().single()
  if (error) throw error
  return data
}

export async function dohvatiKontrole() {
  const { data, error } = await supabase
    .from('kontrole')
    .select('*, karta:parkirne_karte(vrijeme_isteka, iznos, zona:zone_parkinga(sifra, naziv))')
    .order('vrijeme_kontrole', { ascending: false })
  if (error) throw error
  return data
}

export async function obrisiKontrolu(kontrola) {
  if (kontrola.foto) {
    await supabase.storage.from(SPREMNIK).remove([kontrola.foto])
  }
  const { error } = await supabase.from('kontrole').delete().eq('id', kontrola.id)
  if (error) throw error
}
