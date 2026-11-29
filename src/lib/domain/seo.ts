import type { Metadata } from 'next'
import { SIGNATURE, SUBTITLE } from './copy'

/**
 * Référencement : textes des moteurs de recherche et données structurées (schema.org).
 * Rien n'est inventé : tout vient des textes du site, du répertoire public et des concerts annoncés.
 */

export const SITE_NAME = 'JamTonic'
export const SITE_TAGLINE = SIGNATURE.join(' ')
export const SITE_TITLE = `${SITE_NAME} — ${SITE_TAGLINE}`
/** Titre de l'accueil : le nom, ce qu'on est, puis la signature. */
export const HOME_TITLE = `${SITE_NAME}, band de reprises rock et pop — ${SITE_TAGLINE}`
export const SITE_DESCRIPTION = `${SITE_NAME}, band de reprises rock et pop. ${SUBTITLE} Découvre notre répertoire, vote pour tes préférées et propose une tune.`
export const SITE_KEYWORDS = [
  'JamTonic',
  'band de reprises',
  'groupe de reprises',
  'cover band',
  'reprises rock',
  'reprises pop',
  'musique live',
  'jam',
  'concert',
  'répertoire',
]

/** Métadonnées complètes d'une page publique : adresse canonique, Open Graph et carte de partage. */
export function pageMetadata(opts: {
  path: string
  title: string
  description: string
  /** Titre affiché tel quel, sans le suffixe « · JamTonic ». */
  absoluteTitle?: boolean
}): Metadata {
  const social = opts.absoluteTitle ? opts.title : `${opts.title} · ${SITE_NAME}`
  return {
    title: opts.absoluteTitle ? { absolute: opts.title } : opts.title,
    description: opts.description,
    alternates: { canonical: opts.path },
    openGraph: {
      title: social,
      description: opts.description,
      url: opts.path,
      siteName: SITE_NAME,
      locale: 'fr_CA',
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title: social, description: opts.description },
  }
}

type SeoSong = { title: string; artist: string }
type SeoConcert = {
  slug: string
  name: string
  venue: string | null
  starts_on: string
  starts_at: string | null
}

/** Graphe schema.org de l'accueil : le site, le band, son répertoire et ses concerts annoncés. */
export function homeJsonLd(opts: {
  siteUrl: string
  socials: string[]
  songs: SeoSong[]
  concerts: SeoConcert[]
}) {
  const { siteUrl } = opts
  const bandId = `${siteUrl}/#band`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#site`,
        url: `${siteUrl}/`,
        name: SITE_NAME,
        description: SUBTITLE,
        inLanguage: 'fr-CA',
        publisher: { '@id': bandId },
      },
      {
        '@type': 'MusicGroup',
        '@id': bandId,
        name: SITE_NAME,
        url: `${siteUrl}/`,
        slogan: SITE_TAGLINE,
        description: SITE_DESCRIPTION,
        genre: ['Rock', 'Pop'],
        logo: `${siteUrl}/brand/logo.png`,
        image: `${siteUrl}/opengraph-image.png`,
        ...(opts.socials.length > 0 ? { sameAs: opts.socials } : {}),
        ...(opts.songs.length > 0
          ? {
              track: opts.songs.map((s) => ({
                '@type': 'MusicRecording',
                name: s.title,
                byArtist: { '@type': 'MusicGroup', name: s.artist },
              })),
            }
          : {}),
      },
      ...opts.concerts.map((c) => ({
        '@type': 'MusicEvent',
        '@id': `${siteUrl}/s/${c.slug}#concert`,
        name: c.name,
        // Heure locale de la salle (sans décalage), comme elle est saisie par le band.
        startDate: c.starts_at ? `${c.starts_on}T${c.starts_at}` : c.starts_on,
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        url: `${siteUrl}/#concerts`,
        image: `${siteUrl}/opengraph-image.png`,
        performer: { '@id': bandId },
        organizer: { '@id': bandId },
        ...(c.venue ? { location: { '@type': 'Place', name: c.venue } } : {}),
      })),
    ],
  }
}

/** Sérialisation sûre pour une balise <script> : aucun « < » ne peut fermer la balise. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
