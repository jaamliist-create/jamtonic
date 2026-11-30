/**
 * Gabarits des courriels JamTonic (fonctions pures, testables).
 * Tout texte venu d'une saisie (tune, session, lieu) est échappé avant d'entrer dans le HTML.
 */

export type EmailContent = { subject: string; html: string; text: string }

/** Pied obligatoire des courriels aux abonnés (LCAP) : qui écrit, où, comment arrêter. */
export type SubscriberFooter = {
  unsubscribeUrl: string
  postalAddress: string
  contactEmail?: string | null
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function layout(body: string, footer: string): string {
  return `<!doctype html>
<html lang="fr-CA">
<body style="margin:0;padding:24px 16px;background:#042735;font-family:Arial,Helvetica,sans-serif;color:#f5e8d4;">
<div style="max-width:520px;margin:0 auto;">
<p style="margin:0 0 24px;font-size:22px;font-weight:bold;letter-spacing:1px;color:#f5e8d4;">JamTonic</p>
${body}
<div style="margin-top:32px;padding-top:16px;border-top:1px solid #1d3b47;font-size:12px;line-height:1.6;color:#9db0b8;">
${footer}
</div>
</div>
</body>
</html>`
}

function button(url: string, label: string): string {
  return `<p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#ffc735;color:#021a24;font-weight:bold;text-decoration:none;">${escapeHtml(label)}</a></p>`
}

function paragraph(html: string): string {
  return `<p style="margin:0 0 12px;font-size:16px;line-height:1.5;color:#f5e8d4;">${html}</p>`
}

function subscriberFooterHtml(f: SubscriberFooter): string {
  const contact = f.contactEmail ? ` · ${escapeHtml(f.contactEmail)}` : ''
  return `JamTonic · ${escapeHtml(f.postalAddress)}${contact}<br>
Tu reçois ce courriel parce que tu t’es abonné aux nouvelles de JamTonic.
<a href="${escapeHtml(f.unsubscribeUrl)}" style="color:#9db0b8;">Me désabonner</a>`
}

function subscriberFooterText(f: SubscriberFooter): string {
  const contact = f.contactEmail ? ` · ${f.contactEmail}` : ''
  return `--\nJamTonic · ${f.postalAddress}${contact}\nMe désabonner : ${f.unsubscribeUrl}`
}

/** Premier courriel : rien d'autre ne part tant que la personne n'a pas confirmé. */
export function confirmationEmail(opts: { confirmUrl: string } & SubscriberFooter): EmailContent {
  const html = layout(
    paragraph('Tu as demandé à être tenu au courant des prochains concerts de JamTonic.') +
      paragraph('Il reste une étape : confirme que c’est bien toi.') +
      button(opts.confirmUrl, 'Confirmer mon abonnement') +
      paragraph('<span style="font-size:14px;color:#9db0b8;">Si ce n’est pas toi, ignore ce courriel : tu ne recevras rien d’autre.</span>'),
    subscriberFooterHtml(opts),
  )
  const text = [
    'Tu as demandé à être tenu au courant des prochains concerts de JamTonic.',
    'Il reste une étape : confirme que c’est bien toi.',
    '',
    `Confirmer mon abonnement : ${opts.confirmUrl}`,
    '',
    'Si ce n’est pas toi, ignore ce courriel : tu ne recevras rien d’autre.',
    '',
    subscriberFooterText(opts),
  ].join('\n')
  return { subject: 'Confirme ton abonnement à JamTonic', html, text }
}

export type AnnouncementDetails = {
  name: string
  /** Date déjà mise en forme (« vendredi 12 décembre 2026 »). */
  day: string
  /** Heure déjà mise en forme, ou vide. */
  time: string
  /** Lieu en résumé (règle de venueSummary), ou null. */
  place: string | null
  url: string
}

/** Les lignes « quand » et « où », communes au courriel et à l'aperçu dans l'espace. */
export function announcementLines(d: AnnouncementDetails): string[] {
  const when = d.time ? `${d.day} · ${d.time}` : d.day
  return d.place ? [when, d.place] : [when]
}

export function announcementSubject(d: AnnouncementDetails): string {
  return `${d.name} — ${d.day}`
}

/** Annonce d'un concert. Ne part que sur le geste d'un membre. */
export function announcementEmail(d: AnnouncementDetails, footer: SubscriberFooter): EmailContent {
  const lines = announcementLines(d)
  const html = layout(
    paragraph('On jamme bientôt, et tu es invité.') +
      `<p style="margin:16px 0 8px;font-size:26px;font-weight:bold;line-height:1.2;color:#ffc735;">${escapeHtml(d.name)}</p>` +
      lines.map((l) => paragraph(escapeHtml(l))).join('') +
      button(d.url, 'Voir la soirée') +
      paragraph('<span style="font-size:14px;color:#9db0b8;">Sur place, tu pourras voter pour les tunes que tu veux entendre.</span>'),
    subscriberFooterHtml(footer),
  )
  const text = [
    'On jamme bientôt, et tu es invité.',
    '',
    d.name,
    ...lines,
    '',
    `Voir la soirée : ${d.url}`,
    '',
    'Sur place, tu pourras voter pour les tunes que tu veux entendre.',
    '',
    subscriberFooterText(footer),
  ].join('\n')
  return { subject: announcementSubject(d), html, text }
}

/** Alerte interne aux membres du band. */
export function suggestionAlertEmail(opts: {
  title: string
  artist: string
  pending: number
  url: string
  settingsUrl: string
}): EmailContent {
  const waiting =
    opts.pending > 1
      ? `${opts.pending} suggestions attendent dans l’espace.`
      : 'C’est la seule suggestion en attente.'
  const html = layout(
    paragraph('Le public vient de proposer une tune :') +
      `<p style="margin:16px 0 4px;font-size:22px;font-weight:bold;line-height:1.2;color:#ffc735;">${escapeHtml(opts.title)}</p>` +
      paragraph(escapeHtml(opts.artist)) +
      paragraph(escapeHtml(waiting)) +
      button(opts.url, 'Voir les suggestions'),
    `Alerte réservée aux membres du band, au plus une par demi-heure.
<a href="${escapeHtml(opts.settingsUrl)}" style="color:#9db0b8;">Couper ces alertes dans mon profil</a>`,
  )
  const text = [
    'Le public vient de proposer une tune :',
    '',
    `${opts.title} — ${opts.artist}`,
    waiting,
    '',
    `Voir les suggestions : ${opts.url}`,
    '',
    `--\nAlerte réservée aux membres du band, au plus une par demi-heure.\nCouper ces alertes : ${opts.settingsUrl}`,
  ].join('\n')
  return { subject: 'Nouvelle suggestion du public', html, text }
}

/** Lien de compte d'un membre : invitation ou nouveau mot de passe. */
export function accountLinkEmail(kind: 'invite' | 'recovery', url: string): EmailContent {
  const copy =
    kind === 'invite'
      ? {
          subject: 'Bienvenue dans l’espace JamTonic',
          intro: 'Tu as été invité à rejoindre l’espace privé du band.',
          label: 'Choisir mon mot de passe',
          ignore: 'Si tu n’attendais pas ce courriel, ignore-le.',
        }
      : {
          subject: 'Nouveau mot de passe JamTonic',
          intro: 'Clique sur le lien pour choisir un nouveau mot de passe.',
          label: 'Choisir un nouveau mot de passe',
          ignore: 'Si tu n’as rien demandé, ignore ce courriel.',
        }
  const html = layout(paragraph(escapeHtml(copy.intro)) + button(url, copy.label), escapeHtml(copy.ignore))
  const text = [copy.intro, '', `${copy.label} : ${url}`, '', `--\n${copy.ignore}`].join('\n')
  return { subject: copy.subject, html, text }
}
