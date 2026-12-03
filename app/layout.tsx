import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Downloader Codes',
  description: 'Códigos digitales de 1 solo uso para aplicaciones de descarga.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es">
      <body className="bg-slate-950 antialiased">{children}</body>
    </html>
  )
}