// Supabase klijent - jedan za cijelu aplikaciju
// URL i javni ključ čitaju se iz .env datoteke (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

export const jeSupabaseKonfiguriran = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_URL.startsWith('http'),
)

// Ako .env još nije popunjen, koristimo zamjenske vrijednosti kako aplikacija ne bi pala pri učitavanju
export const supabase = createClient(
  jeSupabaseKonfiguriran ? SUPABASE_URL : 'https://placeholder.supabase.co',
  jeSupabaseKonfiguriran ? SUPABASE_ANON_KEY : 'placeholder-anon-key',
)
