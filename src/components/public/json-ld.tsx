import { serializeJsonLd } from '@/lib/domain/seo'

/** Données structurées schema.org, lues par les moteurs de recherche. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
}
