import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { env, site } from '@/lib/env'
import { CONSENT_TEXT } from '@/lib/domain/consent'
import { LOGIN_DOMAIN } from '@/lib/domain/login'
import { secret } from '@/lib/security/participant'
import { allow, LIMITS } from '@/lib/security/rate-limit'
import { hashEmail, signSubscriber, verifySubscriber } from '@/lib/security/token'
import { emailConfigured, postalAddress, sendEmails, subscriberEmailConfigured } from './resend'
import { confirmationEmail, suggestionAlertEmail, type SubscriberFooter } from './templates'

/** Liens d'un abonné : page avec bouton (un GET ne change jamais rien) et désabonnement en un clic. */
export function subscriberLinks(subscriberId: string) {
  const token = encodeURIComponent(signSubscriber(subscriberId, secret()))
  return {
    confirmUrl: `${env.siteUrl}/abonnement/confirmer?t=${token}`,
    unsubscribeUrl: `${env.siteUrl}/abonnement/desabonner?t=${token}`,
    oneClickUrl: `${env.siteUrl}/api/abonnement/desabonner?t=${token}`,
  }
}

/** Identifiant de l'abonné si le jeton est authentique, sinon null. */
export function subscriberFromToken(token: string | null | undefined): string | null {
  return verifySubscriber(token, secret())
}

export function subscriberFooter(unsubscribeUrl: string): SubscriberFooter {
  return {
    unsubscribeUrl,
    postalAddress: postalAddress() ?? '',
    contactEmail: site.contactEmail,
  }
}

/** En-têtes de désabonnement en un clic, lus par les messageries. */
export function unsubscribeHeaders(oneClickUrl: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${oneClickUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

export type SubscriptionOutcome = 'pending' | 'slow_down' | 'unavailable' | 'error'

/**
 * Demande d'abonnement du public : limite de fréquence, fonction SQL, courriel de confirmation.
 * « pending » est renvoyé que le courriel soit nouveau ou déjà abonné : on ne révèle rien.
 */
export async function requestSubscription(opts: {
  email: string
  net: string
  slug?: string
}): Promise<SubscriptionOutcome> {
  if (!subscriberEmailConfigured()) return 'unavailable'
  try {
    if (!(await allow('subscribe:net', opts.net, LIMITS.subscribeByNetwork))) return 'slow_down'
    if (!(await allow('subscribe:email', hashEmail(opts.email, secret()), LIMITS.subscribeByEmail))) {
      return 'slow_down'
    }
    const admin = createAdminClient()
    const { data, error } = await admin.rpc('subscribe_public', {
      p_email: opts.email,
      p_source: opts.slug ? 'soiree' : 'accueil',
      p_consent: CONSENT_TEXT,
      p_slug: opts.slug,
    })
    if (error) throw error
    const res = data as { result: string; id?: string }
    if (res.result === 'invalid') return 'error'
    if (res.result === 'pending' && res.id) {
      const links = subscriberLinks(res.id)
      const content = confirmationEmail({
        confirmUrl: links.confirmUrl,
        ...subscriberFooter(links.unsubscribeUrl),
      })
      const sent = await sendEmails([
        { to: opts.email, ...content, headers: unsubscribeHeaders(links.oneClickUrl) },
      ])
      if (!sent) return 'error'
    }
    return 'pending'
  } catch (e) {
    console.error('[abonnement]', e instanceof Error ? e.message : e)
    return 'error'
  }
}

/**
 * Alerte du band après une nouvelle suggestion. Ne lève jamais : une panne d'envoi
 * ne doit pas toucher le spectateur. Au plus un courriel par demi-heure.
 */
export async function notifyBandOfSuggestion(title: string, artist: string): Promise<void> {
  if (!emailConfigured()) return
  try {
    if (!(await allow('alert:suggestion', 'band', LIMITS.suggestionAlert))) return
    const admin = createAdminClient()
    const [{ data: recipients, error }, { count }] = await Promise.all([
      admin.rpc('suggestion_alert_recipients', { p_internal_domain: LOGIN_DOMAIN }),
      admin
        .from('public_suggestions')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'nouvelle'),
    ])
    if (error) throw error
    if (!recipients?.length) return
    const content = suggestionAlertEmail({
      title,
      artist,
      pending: count ?? 1,
      url: `${env.siteUrl}/espace/suggestions`,
      settingsUrl: `${env.siteUrl}/espace/groupe`,
    })
    // Un courriel par membre : personne ne voit l'adresse des autres.
    await sendEmails(recipients.map((r) => ({ to: r.email, ...content })))
  } catch (e) {
    console.error('[alerte suggestion]', e instanceof Error ? e.message : e)
  }
}
