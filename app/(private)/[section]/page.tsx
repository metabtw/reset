import { notFound } from 'next/navigation'
import { sections } from '@/lib/schema'
import { Section } from '@/components/section'

export default async function Page({params}: {params:Promise<{section:string}>}) {
  const {section} = await params
  if(!['dashboard','calendar','habits','analytics','settings',...sections].includes(section)) notFound()
  return <Section section={section} />
}
