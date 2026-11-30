import type { Metadata, Viewport } from 'next'
import { Barlow_Condensed, DM_Sans } from 'next/font/google'
import { env } from '@/lib/env'
import { SUBTITLE } from '@/lib/domain/copy'
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_TITLE } from '@/lib/domain/seo'
import './globals.css'

const display = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['700', '800'],
  style: ['italic'],
  variable: '--font-display',
  display: 'swap',
})

const body = DM_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: SITE_TITLE, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: SITE_KEYWORDS,
  category: 'music',
  authors: [{ name: SITE_NAME, url: env.siteUrl }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: 'black-translucent' },
  // Déclarées ici : dès que « icons » est défini, les fichiers icon.png et favicon.ico
  // de src/app ne sont plus annoncés automatiquement.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icon.png', type: 'image/png', sizes: '96x96' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
  // L'image de partage vient de src/app/opengraph-image.png (1200 × 630).
  openGraph: {
    title: SITE_TITLE,
    description: SUBTITLE,
    siteName: SITE_NAME,
    locale: 'fr_CA',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SUBTITLE },
  robots: env.indexable
    ? {
        index: true,
        follow: true,
        googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
      }
    : { index: false, follow: false },
  // Facultatif : codes de validation Google Search Console et Bing Webmaster Tools.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined,
  },
}

export const viewport: Viewport = {
  themeColor: '#063B50',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-CA" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  )
}
