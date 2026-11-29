import { describe, expect, it } from 'vitest'
import { homeJsonLd, pageMetadata, serializeJsonLd } from '@/lib/domain/seo'

const base = { siteUrl: 'https://exemple.test', socials: [], songs: [], concerts: [] }

describe('données structurées de l’accueil', () => {
  it('décrit le site et le band, sans rien inventer quand tout est vide', () => {
    const graph = homeJsonLd(base)['@graph']
    expect(graph.map((n) => n['@type'])).toEqual(['WebSite', 'MusicGroup'])
    expect(graph[1]).not.toHaveProperty('sameAs')
    expect(graph[1]).not.toHaveProperty('track')
  })

  it('ajoute le répertoire, les réseaux et les concerts annoncés', () => {
    const graph = homeJsonLd({
      ...base,
      socials: ['https://exemple.test/reseau'],
      songs: [{ title: 'Une tune', artist: 'Un artiste' }],
      concerts: [
        { slug: 'abc123', name: 'Jam du jeudi', venue: 'Le Bar', starts_on: '2027-01-14', starts_at: '20:30:00' },
        { slug: 'def456', name: 'Sans salle', venue: null, starts_on: '2027-02-01', starts_at: null },
      ],
    })['@graph']
    expect(graph[1]).toMatchObject({
      sameAs: ['https://exemple.test/reseau'],
      track: [{ '@type': 'MusicRecording', name: 'Une tune', byArtist: { name: 'Un artiste' } }],
    })
    expect(graph[2]).toMatchObject({
      '@type': 'MusicEvent',
      startDate: '2027-01-14T20:30:00',
      location: { '@type': 'Place', name: 'Le Bar' },
    })
    expect(graph[3]).toMatchObject({ startDate: '2027-02-01' })
    expect(graph[3]).not.toHaveProperty('location')
  })

  it('ne laisse aucun « < » fermer la balise script', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>' })
    expect(out).not.toContain('<')
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>' })
  })
})

describe('métadonnées d’une page publique', () => {
  it('pose l’adresse canonique et le titre de partage', () => {
    const m = pageMetadata({ path: '/vote', title: 'Vote', description: 'Texte' })
    expect(m.alternates).toEqual({ canonical: '/vote' })
    expect(m.openGraph).toMatchObject({ title: 'Vote · JamTonic', url: '/vote' })
  })
})
