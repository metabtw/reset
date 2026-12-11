import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: 'RESET — Personal Life OS', short_name: 'RESET',
    description: 'Kişisel takip ve dönüşüm alanın.',
    start_url: '/', scope: '/', lang: 'tr', display: 'standalone',
    background_color: '#101310', theme_color: '#101310',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
