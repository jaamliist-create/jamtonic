import { describe, expect, it } from 'vitest'
import { subscriberEmailSchema, sessionSchema } from '@/lib/domain/schemas'
import { VENUE_SUMMARY_MAX, venueSummary } from '@/lib/domain/venue'
import {
  announcementEmail,
  announcementLines,
  confirmationEmail,
  escapeHtml,
  suggestionAlertEmail,
} from '@/lib/email/templates'
import { hashEmail, signParticipant, signSubscriber, verifyParticipant, verifySubscriber } from '@/lib/security/token'

const KEY = 'k'.repeat(40)
const ID = '3f2b8c1e-6a4d-4e7b-9c1a-5d2e8f7a6b3c'
const FOOTER = {
  unsubscribeUrl: 'https://exemple.test/abonnement/desabonner?t=abc',
  postalAddress: '123, rue Principale, Montréal',
  contactEmail: null,
}

describe('lieu en résumé', () => {
  it('ajoute l’adresse seulement si l’ensemble reste court', () => {
    expect(venueSummary('Le Pub', '12, rue Ontario')).toBe('Le Pub — 12, rue Ontario')
    expect(venueSummary('Le Pub', '1234, boulevard René-Lévesque Ouest, Montréal (Québec) H3B 1A1')).toBe('Le Pub')
  })
  it('sans nom, l’adresse sert de lieu, tronquée', () => {
    expect(venueSummary(null, '12, rue Ontario')).toBe('12, rue Ontario')
    const long = venueSummary('', 'a'.repeat(120))
    expect(long).toHaveLength(VENUE_SUMMARY_MAX)
    expect(long?.endsWith('…')).toBe(true)
  })
  it('rien à afficher quand tout est vide', () => {
    expect(venueSummary(null, null)).toBeNull()
    expect(venueSummary('  ', '  ')).toBeNull()
  })
})

describe('jeton d’abonné', () => {
  it('se vérifie avec la bonne clé seulement', () => {
    const token = signSubscriber(ID, KEY)
    expect(verifySubscriber(token, KEY)).toBe(ID)
    expect(verifySubscriber(token, 'x'.repeat(40))).toBeNull()
    expect(verifySubscriber(`${ID}.faux`, KEY)).toBeNull()
    expect(verifySubscriber(undefined, KEY)).toBeNull()
    expect(verifySubscriber('pas-un-jeton', KEY)).toBeNull()
  })
  it('ne vaut jamais pour un participant, et inversement', () => {
    expect(verifyParticipant(signSubscriber(ID, KEY), KEY)).toBeNull()
    expect(verifySubscriber(signParticipant(ID, KEY), KEY)).toBeNull()
  })
  it('l’empreinte d’un courriel ne contient pas le courriel', () => {
    const hash = hashEmail('fan@exemple.test', KEY)
    expect(hash).not.toContain('fan')
    expect(hash).toBe(hashEmail('fan@exemple.test', KEY))
    expect(hash).not.toBe(hashEmail('autre@exemple.test', KEY))
  })
})

describe('validation', () => {
  it('normalise et refuse les courriels invalides', () => {
    expect(subscriberEmailSchema.parse('  Fan@Exemple.TEST ')).toBe('fan@exemple.test')
    expect(subscriberEmailSchema.safeParse('pas un courriel').success).toBe(false)
    expect(subscriberEmailSchema.safeParse(null).success).toBe(false)
  })
  it('l’adresse d’une session est facultative et bornée', () => {
    const base = { name: 'Soirée', venue: '', starts_on: '2030-01-01', listed: true, voting_open: true }
    expect(sessionSchema.parse({ ...base, address: '' }).address).toBe('')
    expect(sessionSchema.safeParse({ ...base, address: 'a'.repeat(201) }).success).toBe(false)
  })
})

describe('gabarits de courriel', () => {
  const details = {
    name: 'Soirée <b>au pub</b>',
    day: 'vendredi 12 décembre 2026',
    time: '20 h 30',
    place: 'Le Pub & Cie',
    url: 'https://exemple.test/s/abc123',
  }

  it('échappe tout ce qui vient d’une saisie', () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;')
    const mail = announcementEmail(details, FOOTER)
    expect(mail.html).not.toContain('<b>au pub</b>')
    expect(mail.html).toContain('Soirée &lt;b&gt;au pub&lt;/b&gt;')
    expect(mail.html).toContain('Le Pub &amp; Cie')
    const alert = suggestionAlertEmail({
      title: '<script>alert(1)</script>',
      artist: 'Les Tests',
      pending: 3,
      url: 'https://exemple.test/espace/suggestions',
      settingsUrl: 'https://exemple.test/espace/groupe',
    })
    expect(alert.html).not.toContain('<script>')
    expect(alert.text).toContain('3 suggestions attendent')
  })

  it('l’annonce donne la date, l’heure, le lieu et le lien', () => {
    expect(announcementLines(details)).toEqual(['vendredi 12 décembre 2026 · 20 h 30', 'Le Pub & Cie'])
    expect(announcementLines({ ...details, time: '', place: null })).toEqual(['vendredi 12 décembre 2026'])
    const mail = announcementEmail(details, FOOTER)
    expect(mail.text).toContain(details.url)
    expect(mail.subject).toContain('vendredi 12 décembre 2026')
  })

  it('chaque courriel aux abonnés porte l’adresse postale et le désabonnement', () => {
    const mails = [
      announcementEmail(details, FOOTER),
      confirmationEmail({ confirmUrl: 'https://exemple.test/abonnement/confirmer?t=abc', ...FOOTER }),
    ]
    for (const mail of mails) {
      expect(mail.html).toContain(FOOTER.postalAddress)
      expect(mail.html).toContain('Me désabonner')
      expect(mail.text).toContain(FOOTER.postalAddress)
      expect(mail.text).toContain(FOOTER.unsubscribeUrl)
    }
  })
})

describe('liens de compte', () => {
  it('invitation et nouveau mot de passe portent le lien, en clair et en HTML', async () => {
    const { accountLinkEmail } = await import('@/lib/email/templates')
    const url = 'https://exemple.test/auth/lien?token_hash=abc&type=invite'
    const invite = accountLinkEmail('invite', url)
    expect(invite.subject).toContain('Bienvenue')
    expect(invite.text).toContain(url)
    expect(invite.html).toContain('token_hash=abc&amp;type=invite')
    expect(accountLinkEmail('recovery', url).subject).toContain('mot de passe')
  })
})
