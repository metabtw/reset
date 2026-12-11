import { notFound } from 'next/navigation'
import { demoData } from '@/lib/catalog'
import { dayInZone } from '@/lib/tracking'
import { AppShell } from '@/components/shell'
import { Section } from '@/components/section'

export const dynamic = "force-dynamic"

export default function Demo() {
  if(process.env.RESET_ENABLE_DEMO!=='1') notFound()
  return <AppShell initial={demoData(dayInZone())} email="" demo><Section section="dashboard" /></AppShell>
}
