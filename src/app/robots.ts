import type { MetadataRoute } from 'next'
import { env } from '@/lib/env'

export default function robots(): MetadataRoute.Robots {
  // Aperçus et environnements de test : rien n'est indexable.
  if (!env.indexable) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Les pages de soirée (/s/…) restent explorables : elles portent leur propre « noindex ».
      disallow: ['/espace', '/auth/', '/connexion', '/definir-mot-de-passe', '/mot-de-passe-oublie'],
    },
    sitemap: `${env.siteUrl}/sitemap.xml`,
    host: env.siteUrl,
  }
}
