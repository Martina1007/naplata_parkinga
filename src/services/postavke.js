// Trajne postavke aplikacije u lokalnoj pohrani (localStorage)
import { reactive, watch } from 'vue'

const KLJUC = 'naplata_parkinga_postavke'
const ZADANO = {
  jezik: 'hr',
  tamniNacin: false,
  autoLokacija: true,
  zadanaRegistracija: '',
  anprUrl: '',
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
