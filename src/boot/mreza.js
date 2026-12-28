// Boot datoteka: saznajemo status mreže prije prikaza prve stranice
import { defineBoot } from '#q-app'
import { pratiMrezu } from '@/services/mreza'

export default defineBoot(async () => {
  await pratiMrezu()
})
