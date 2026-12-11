'use server'
import { z } from 'zod'
import { redirect } from 'next/navigation'
import { db } from '@/lib/supabase'

export async function signIn(_: string, form: FormData) {
  const input = z.object({ email:z.email(), password:z.string().min(1).max(200) }).safeParse(Object.fromEntries(form))
  if (!input.success) return 'E-posta adresini ve parolanı kontrol et.'
  const client = await db()
  if (!client) return 'Bağlantı yapılandırması tamamlanmadı.'
  const { error } = await client.auth.signInWithPassword(input.data)
  if (error) return 'E-posta adresi veya parola geçersiz.'
  redirect('/dashboard')
}

export async function signOut() {
  const client = await db()
  if (client) {
    await client.auth.signOut({scope:'local'})
  }
  redirect('/login')
}
