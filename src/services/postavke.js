// Trajne postavke aplikacije u lokalnoj pohrani (localStorage) - 4 opcije
import { reactive, watch } from 'vue'

const KLJUC = 'naplata_parkinga_postavke'
const ZADANO = {
  jezik: 'hr',
  tamniNacin: false,
  autoLokacija: true,
  zadanaRegistracija: '',
}

function ucitaj() {
  try {
    return { ...ZADANO, ...JSON.parse(localStorage.getItem(KLJUC)) }
  } catch {
    return { ...ZADANO }
  }
}

export const postavke = reactive(ucitaj())

watch(postavke, () => {
  localStorage.setItem(KLJUC, JSON.stringify(postavke))
})
