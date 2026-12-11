import { redirect } from 'next/navigation'
import { session } from '@/lib/supabase'
import { getProfile } from '@/lib/repository'
import { ProfileForm } from '@/components/profile-form'
import { Brand } from '@/components/brand'

export const dynamic = "force-dynamic"

export default async function Onboarding() {
  const auth = await session()
  if(!auth) redirect('/login')
  if(await getProfile(auth.client)) redirect('/dashboard')
  return <main className="auth-screen"><div className="auth-panel onboarding"><Brand/><h1>Programını oluştur</h1><ProfileForm onboarding /></div></main>
}
