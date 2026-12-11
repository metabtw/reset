import Link from 'next/link'
import { Brand } from '@/components/brand'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return <main className="auth-screen"><section className="auth-panel">
    <Brand />
    <h1>Sayfa bulunamadı.</h1>
    <Button asChild><Link href="/">RESET’e dön</Link></Button>
  </section></main>
}
