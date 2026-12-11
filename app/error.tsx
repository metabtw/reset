'use client'
import { Button } from '@/components/ui/button'
export default function ErrorPage({reset}:{reset:()=>void}) {
  return <main className="auth-screen"><div className="auth-panel"><h1>Bir sorun oluştu.</h1><p className="muted">Kayıtlar şu anda yüklenemedi.</p><Button onClick={reset}>Tekrar dene</Button></div></main>
}
