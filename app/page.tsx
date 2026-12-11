import { redirect } from 'next/navigation'
import { session } from '@/lib/supabase'

export const dynamic = "force-dynamic"

export default async function Index() {
  if (await session()) redirect('/dashboard')
  redirect(process.env.RESET_ENABLE_DEMO === '1' ? '/demo' : '/login')
}
