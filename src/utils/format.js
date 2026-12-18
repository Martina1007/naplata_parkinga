// Pomoćne funkcije za prikaz cijena, datuma i preostalog vremena parkinga

export function formatEuro(iznos) {
  const broj = Number(iznos || 0)
  return (
    broj.toLocaleString('hr-HR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' €'
  )
}

export function formatDatumVrijeme(iso) {
  if (!iso) return '–'
  return new Date(iso).toLocaleString('hr-HR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatSatMinuta(iso) {
  if (!iso) return '–'
  return new Date(iso).toLocaleTimeString('hr-HR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function jeKartaAktivna(karta, sadaMs = Date.now()) {
  if (!karta?.vrijeme_isteka) return false
  return new Date(karta.vrijeme_isteka).getTime() > sadaMs
}

export function preostaloMinuta(karta, sadaMs = Date.now()) {
  if (!karta?.vrijeme_isteka) return 0
  const razlika = new Date(karta.vrijeme_isteka).getTime() - sadaMs
  return Math.max(0, Math.ceil(razlika / 60000))
}

export function formatTrajanjeMinuta(minuta) {
  const m = Math.max(0, Number(minuta || 0))
  const sati = Math.floor(m / 60)
  const ost = m % 60
  if (sati > 0 && ost > 0) return `${sati} h ${ost} min`
  if (sati > 0) return `${sati} h`
  return `${ost} min`
}
