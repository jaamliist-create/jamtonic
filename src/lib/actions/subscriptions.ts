'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { env } from '@/lib/env'
import { formatDay, formatTime, todayIso } from '@/lib/domain/format'
import { subscriberEmailSchema, uuidSchema } from '@/lib/domain/schemas'
import type { ActionResult } from '@/lib/domain/types'
import { venueSummary } from '@/lib/domain/venue'
import {
  requestSubscription,
  subscriberFooter,
  subscriberFromToken,
  subscriberLinks,
  unsubscribeHeaders,
} from '@/lib/email/notify'
import { BATCH_SIZE, sendEmails, subscriberEmailConfigured } from '@/lib/email/resend'
import { announcementEmail } from '@/lib/email/templates'
import { memberOrNull, NOT_MEMBER } from '@/lib/security/member'
import { networkKey } from '@/lib/security/participant'
import { allow, LIMITS } from '@/lib/security/rate-limit'

/**
 * Abonnés et annonces.
 *   * Public : s'abonner, confirmer, se désabonner (limite de fréquence, puis fonction SQL).
 *   * Membres : annoncer un concert — toujours un geste volontaire, jamais un automatisme.
 *   * Propriétaire : effacer un abonné.
 */

const SLUG_RE = /^[a-z0-9]{6,20}$/
const SLOW_DOWN = 'Wô, pas si vite ! Réessaie dans quelques minutes.'
const OWNER_ONLY = { ok: false as const, error: 'Réservé au propriétaire technique.' }

export type SubscribeState = { status: 'idle' | 'pending' | 'error'; error?: string }

/** Formulaire « Avertis-moi » de l'accueil. */
export async function subscribeToNews(_prev: SubscribeState, formData: FormData): Promise<SubscribeState> {
  // Champ piège : un robot le remplit, on fait semblant d'accepter.
  if (String(formData.get('site_web') ?? '') !== '') return { status: 'pending' }

  const email = subscriberEmailSchema.safeParse(formData.get('email'))
  if (!email.success) return { status: 'error', error: 'Courriel invalide.' }
  const rawSlug = String(formData.get('slug') ?? '')

  let outcome: Awaited<ReturnType<typeof requestSubscription>>
  try {
    outcome = await requestSubscription({
      email: email.data,
      net: await networkKey(),
      slug: SLUG_RE.test(rawSlug) ? rawSlug : undefined,
    })
  } catch (e) {
    console.error('[abonnement]', e)
    outcome = 'error'
  }
  switch (outcome) {
    case 'pending':
      return { status: 'pending' }
    case 'slow_down':
      return { status: 'error', error: SLOW_DOWN }
    case 'unavailable':
      return { status: 'error', error: 'L’abonnement n’est pas disponible pour le moment.' }
    default:
      return { status: 'error', error: 'Oups, ça n’a pas passé. Réessaie dans un instant.' }
  }
}

export type LinkState = { status: 'idle' | 'done' | 'invalid' | 'error'; error?: string }

async function runLinkAction(
  formData: FormData,
  fn: 'confirm_subscriber' | 'unsubscribe_subscriber',
): Promise<LinkState> {
  const id = subscriberFromToken(String(formData.get('t') ?? ''))
  if (!id) return { status: 'invalid' }
  try {
    if (!(await allow('subscription:link', await networkKey(), LIMITS.subscriptionLinkByNetwork))) {
      return { status: 'error', error: SLOW_DOWN }
    }
    const { data, error } = await createAdminClient().rpc(fn, { p_id: id })
    if (error) throw error
    return data === 'not_found' ? { status: 'invalid' } : { status: 'done' }
  } catch (e) {
    console.error('[abonnement]', e)
    return { status: 'error', error: 'Oups, ça n’a pas passé. Réessaie dans un instant.' }
  }
}

/** Bouton de la page de confirmation. Le lien du courriel seul ne confirme rien. */
export async function confirmSubscription(_prev: LinkState, formData: FormData): Promise<LinkState> {
  return runLinkAction(formData, 'confirm_subscriber')
}

/** Bouton de la page de désabonnement : effet immédiat, sans compte. */
export async function unsubscribe(_prev: LinkState, formData: FormData): Promise<LinkState> {
  return runLinkAction(formData, 'unsubscribe_subscriber')
}

/**
 * Annonce d'un concert aux abonnés confirmés qui ne l'ont pas encore reçue.
 * Envoi par lots ; un lot n'est noté « envoyé » qu'une fois accepté par Resend,
 * donc une relance reprend exactement ce qui manque.
 */
export async function announceConcert(sessionId: string): Promise<ActionResult> {
  const member = await memberOrNull()
  if (!member) return NOT_MEMBER
  if (!uuidSchema.safeParse(sessionId).success) return { ok: false, error: 'Session introuvable.' }
  if (!subscriberEmailConfigured()) {
    return { ok: false, error: 'L’envoi de courriels n’est pas configuré.' }
  }

  const supabase = await createClient()
  const { data: session } = await supabase
    .from('concert_sessions')
    .select('id, slug, name, venue, address, starts_on, starts_at, status, listed')
    .eq('id', sessionId)
    .maybeSingle()
  if (!session) return { ok: false, error: 'Session introuvable.' }
  if (session.status !== 'programmee' && session.status !== 'active') {
    return { ok: false, error: 'Passe la session à « Programmée » avant de l’annoncer.' }
  }
  if (!session.listed) return { ok: false, error: 'Cette session n’est pas affichée sur le site.' }
  if (session.status !== 'active' && session.starts_on < todayIso()) {
    return { ok: false, error: 'La date de ce concert est passée.' }
  }

  const admin = createAdminClient()
  const { data: recipients, error } = await admin.rpc('announcement_recipients', { p_session: session.id })
  if (error) return { ok: false, error: 'Lecture des abonnés impossible. Réessaie.' }
  if (!recipients?.length) return { ok: false, error: 'Tous les abonnés ont déjà reçu l’annonce.' }

  const details = {
    name: session.name,
    day: formatDay(session.starts_on),
    time: formatTime(session.starts_at),
    place: venueSummary(session.venue, session.address),
    url: `${env.siteUrl}/s/${session.slug}`,
  }

  let sent = 0
  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const lot = recipients.slice(i, i + BATCH_SIZE)
    const emails = lot.map((r) => {
      const links = subscriberLinks(r.id)
      return {
        to: r.email,
        ...announcementEmail(details, subscriberFooter(links.unsubscribeUrl)),
        headers: unsubscribeHeaders(links.oneClickUrl),
      }
    })
    const accepted = await sendEmails(emails, `annonce/${session.id}/${lot[0]?.id}/${lot.length}`)
    if (!accepted) break
    const { error: recordError } = await admin.from('concert_announcements').upsert(
      lot.map((r) => ({ session_id: session.id, subscriber_id: r.id, sent_by: member.userId })),
      { onConflict: 'session_id,subscriber_id', ignoreDuplicates: true },
    )
    if (recordError) {
      console.error('[annonce]', recordError.message)
      break
    }
    sent += lot.length
  }

  revalidatePath(`/espace/sessions/${session.id}`)
  const left = recipients.length - sent
  if (sent === 0) return { ok: false, error: 'L’envoi a échoué : rien n’est parti. Réessaie dans un instant.' }
  if (left > 0) {
    return {
      ok: false,
      error: `Annonce partie à ${sent} abonné${sent > 1 ? 's' : ''}, il en reste ${left}. Relance pour le reste.`,
    }
  }
  return { ok: true, message: `Annonce envoyée à ${sent} abonné${sent > 1 ? 's' : ''}.` }
}

/** Préférence du membre : recevoir ou non l'alerte de suggestion. */
export async function setSuggestionAlerts(on: boolean): Promise<ActionResult> {
  const member = await memberOrNull()
  if (!member) return NOT_MEMBER
  if (typeof on !== 'boolean') return { ok: false, error: 'Valeur invalide.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('profiles')
    .update({ notify_suggestions: on })
    .eq('id', member.userId)
  if (error) return { ok: false, error: error.message }
  revalidatePath('/espace/groupe')
  return { ok: true, message: on ? 'Alertes activées.' : 'Alertes coupées.' }
}

/** Effacement d'un abonné (demande de suppression). La RLS n'autorise que le propriétaire. */
export async function deleteSubscriber(id: string): Promise<ActionResult> {
  const member = await memberOrNull()
  if (!member) return NOT_MEMBER
  if (!member.profile.is_owner) return OWNER_ONLY
  if (!uuidSchema.safeParse(id).success) return { ok: false, error: 'Abonné introuvable.' }
  const supabase = await createClient()
  const { error } = await supabase.from('subscribers').delete().eq('id', id)
  if (error) return { ok: false, error: error.message }
  revalidatePath('/espace/groupe')
  return { ok: true, message: 'Abonné supprimé.' }
}
