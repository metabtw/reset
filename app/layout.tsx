import type { Metadata, Viewport } from 'next'
import { GeistSans } from 'geist/font/sans'
import './globals.css'
import { Connection } from '@/components/connection'

export const metadata: Metadata = {
  title: 'RESET — Personal Life OS',
  description: 'Kişisel takip ve dönüşüm alanın.',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'RESET' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
}
export const viewport: Viewport = { themeColor: '#101310', viewportFit: 'cover', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr" className={GeistSans.variable}><body>{children}<Connection /></body></html>
}
