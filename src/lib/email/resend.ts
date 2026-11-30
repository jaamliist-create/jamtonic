import 'server-only'

/**
 * Envoi de courriels par Resend (API HTTP, sans dépendance).
 * Resend ne fait qu'acheminer : la liste des abonnés vit dans la base du band.
 * Sans configuration, rien ne part et l'appelant le sait (jamais d'erreur muette côté public).
 */

const ENDPOINT = 'https://api.resend.com/emails/batch'
/** Maximum accepté par Resend dans un envoi groupé. */
export const BATCH_SIZE = 100

export type OutgoingEmail = {
  to: string
  subject: string
  html: string
  text: string
  headers?: Record<string, string>
}

/** Clé et expéditeur présents : les alertes internes peuvent partir. */
export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
}

/** Adresse postale du band, exigée dans chaque courriel aux abonnés (LCAP). Jamais inventée. */
export function postalAddress(): string | null {
  return process.env.EMAIL_POSTAL_ADDRESS?.trim() || null
}

/** Les courriels aux abonnés exigent en plus l'adresse postale. */
export function subscriberEmailConfigured(): boolean {
  return emailConfigured() && postalAddress() !== null
}

/**
 * Envoie un lot (100 courriels au plus), un destinataire par courriel.
 * Renvoie true seulement si Resend a accepté le lot entier.
 * La clé d'idempotence évite un double envoi si le même lot est rejoué.
 */
export async function sendEmails(emails: OutgoingEmail[], idempotencyKey?: string): Promise<boolean> {
  if (emails.length === 0) return true
  if (emails.length > BATCH_SIZE) throw new Error(`Lot trop grand : ${emails.length} courriels`)
  const key = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  if (!key || !from) return false
  const replyTo = process.env.EMAIL_REPLY_TO || undefined

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(
        emails.map((e) => ({
          from,
          to: [e.to],
          subject: e.subject,
          html: e.html,
          text: e.text,
          ...(replyTo ? { reply_to: replyTo } : {}),
          ...(e.headers ? { headers: e.headers } : {}),
        })),
      ),
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) {
      // Le corps de l'erreur ne contient pas les destinataires : on peut le journaliser.
      console.error('[courriel]', res.status, (await res.text()).slice(0, 300))
      return false
    }
    return true
  } catch (e) {
    console.error('[courriel]', e instanceof Error ? e.message : e)
    return false
  }
}
