import Link from 'next/link'
import { redirect } from 'next/navigation'
import { session } from '@/lib/supabase'
import { Brand } from '@/components/brand'
import { LoginForm } from './form'

export const dynamic = "force-dynamic"

export default async function Login() {
  if (await session()) redirect('/dashboard')
  return <main className="auth-screen"><div className="auth-panel">
    <Brand /><h1>Tekrar hoş geldin.</h1><p className="muted">Kişisel alanına erişmek için giriş yap.</p>
    <LoginForm />
    {process.env.RESET_ENABLE_DEMO === '1' && <Link href="/demo" className="muted">Örnek panoyu aç →</Link>}
  </div></main>
}
