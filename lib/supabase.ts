import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  return url && key ? { url, key } : null
}

export async function db() {
  const settings = config()
  if (!settings) return null
  const cookieStore = await cookies()
  return createServerClient(settings.url, settings.key, { cookies:{
    getAll: () => cookieStore.getAll(),
    setAll: values => {
      try { for (const { name,value,options } of values) cookieStore.set(name,value,{ ...options, httpOnly:true }) } catch {}
    },
  } })
}

export async function session() {
  const client = await db()
  if (!client) return null
  const { data:{user} } = await client.auth.getUser()
  return user && !user.is_anonymous ? { client, user } : null
}

export function admin() {
  const settings = config()
  const key = process.env.SUPABASE_SECRET_KEY
  return settings && key ? createClient(settings.url,key,{ auth:{ persistSession:false, autoRefreshToken:false } }) : null
}
