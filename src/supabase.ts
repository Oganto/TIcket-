import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseEnabled = Boolean(url && anon)
export const supabase: SupabaseClient | null = supabaseEnabled ? createClient(url!, anon!) : null

/** Username-only login: admins never type an email to sign in. */
export const internalEmail = (username: string) =>
  `${username.trim().toLowerCase()}@thetakeover.local`
