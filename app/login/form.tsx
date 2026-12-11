'use client'
import { useActionState,useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { signIn } from './actions'
import { Button } from '@/components/ui/button'
export function LoginForm() {
  const [message, action, pending] = useActionState(signIn,'')
  const [email,setEmail] = useState('')
  return <form action={action} className="form-stack">
    <label>E-posta<input type="email" name="email" value={email} onChange={event=>setEmail(event.target.value)} autoComplete="username" required /></label>
    <label>Parola<input type="password" name="password" autoComplete="current-password" required /></label>
    {message && <p role="alert" className="error">{message}</p>}
    <Button disabled={pending}>{pending ? 'Giriş yapılıyor…' : 'Giriş yap'} <ArrowRight size={17} /></Button>
  </form>
}
