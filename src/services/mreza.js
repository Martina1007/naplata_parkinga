// Praćenje statusa mreže pomoću @capacitor/network (radi na mobitelu i u pregledniku)
import { ref } from 'vue'
import { Network } from '@capacitor/network'

export const online = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)

let pokrenuto = false

export async function pratiMrezu() {
  if (pokrenuto) return
  pokrenuto = true

  try {
    const status = await Network.getStatus()
    online.value = status.connected
    Network.addListener('networkStatusChange', (noviStatus) => {
      online.value = noviStatus.connected
    })
  } catch {
    // Rezervno praćenje u web pregledniku
    window.addEventListener('online', () => (online.value = true))
    window.addEventListener('offline', () => (online.value = false))
  }
}
