import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { env } from '@/lib/env'
import { LOGIN_DOMAIN } from '@/lib/domain/login'
import { emailConfigured, sendEmails } from './resend'
import { accountLinkEmail } from './templates'

const NEXT = '/definir-mot-de-passe'

export type AccountLinkResult =
  | { status: 'sent'; userId: string }
  | { status: 'exists' }
  | { status: 'failed'; error: string }

/**
 * Invitation ou nouveau mot de passe d'un membre.
 * Avec Resend configuré, Supabase ne fait que fabriquer le jeton : le courriel part
 * de notre domaine, en français, vers une page à bouton (/auth/lien).
 * Sans Resend (poste de développement), Supabase envoie son propre courriel.
 */
export async function sendAccountLink(kind: 'invite' | 'recovery', email: string): Promise<AccountLinkResult> {
  const admin = createAdminClient()

  if (!emailConfigured()) {
    const redirectTo = `${env.siteUrl}/auth/confirm?next=${NEXT}`
    if (kind === 'invite') {
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo })
      if (error || !data.user) return failure(error?.message)
      return { status: 'sent', userId: data.user.id }
    }
    const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo })
    return error ? failure(error.message) : { status: 'sent', userId: '' }
  }

  // Compte à identifiant (adresse interne fictive) : aucune boîte ne recevrait le courriel.
  if (email.toLowerCase().endsWith(`@${LOGIN_DOMAIN}`)) return { status: 'failed', error: 'adresse interne.' }

  const { data, error } = await admin.auth.admin.generateLink({ type: kind, email })
  const tokenHash = data?.properties?.hashed_token
  if (error || !data?.user || !tokenHash) return failure(error?.message)

  const url = `${env.siteUrl}/auth/lien?token_hash=${encodeURIComponent(tokenHash)}&type=${kind}&next=${encodeURIComponent(NEXT)}`
  const sent = await sendEmails([{ to: email, ...accountLinkEmail(kind, url) }])
  if (!sent) {
    // Une invitation sans courriel laisserait un compte inutilisable : on l'annule
    // pour que le propriétaire puisse réessayer.
    if (kind === 'invite') await admin.auth.admin.deleteUser(data.user.id)
    return { status: 'failed', error: 'le courriel n’a pas pu partir.' }
  }
  return { status: 'sent', userId: data.user.id }
}

function failure(message: string | undefined): AccountLinkResult {
  const text = message ?? 'erreur inconnue'
  return text.toLowerCase().includes('already') ? { status: 'exists' } : { status: 'failed', error: text }
}
