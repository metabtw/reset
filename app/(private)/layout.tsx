import { cache } from 'react'
import { redirect } from 'next/navigation'
import { session } from '@/lib/supabase'
import { readData } from '@/lib/repository'
import { AppShell } from '@/components/shell'

const load = cache(async () => {
  const auth = await session()
  if (!auth) redirect('/login')
  const data = await readData(auth.client)
  if (!data.profile) redirect('/onboarding')
  return { data, email:auth.user.email ?? '' }
})
export default async function Layout({ children }: {children:React.ReactNode}) {
  const { data, email } = await load()
  return <AppShell initial={data} email={email}>{children}</AppShell>
}
