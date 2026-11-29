import type { MetadataRoute } from 'next'
import { env } from '@/lib/env'

/** Pages publiques indexables. Les pages de soirée (/s/…) et l'espace du band n'y figurent pas. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${env.siteUrl}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${env.siteUrl}/vote`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${env.siteUrl}/confidentialite`, changeFrequency: 'yearly', priority: 0.2 },
  ]
}
