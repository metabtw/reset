import { notFound } from 'next/navigation'
import { Section } from '@/components/section'

export default async function Page({params}: {params:Promise<{panel:string}>}) {
  const {panel} = await params
  if(!['parameters','privacy'].includes(panel)) notFound()
  return <Section section={panel} />
}
