'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { loginToEmail, MUST_CHANGE_PASSWORD } from '@/lib/domain/login'
import { passwordSchema, subscriberEmailSchema } from '@/lib/domain/schemas'
import { sendAccountLink } from '@/lib/email/account'
import { networkKey, secret } from '@/lib/security/participant'
import { allow, LIMITS } from '@/lib/security/rate-limit'
import { hashEmail } from '@/lib/security/token'
import type { ActionResult } from '@/lib/domain/types'

/** N'accepte qu'un chemin interne (évite les redirections ouvertes). */
function safeNext(value: FormDataEntryValue | null): string {
  const v = typeof value === 'string' ? value : ''
  return v.startsWith('/espace') ? v : '/espace'
}

export async function signIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const login = String(formData.get('login') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!login || !password) return { ok: false, error: 'Identifiant et mot de passe requis.' }

  const INCORRECT = { ok: false as const, error: 'Identifiant ou mot de passe incorrect.' }
  let email = loginToEmail(login)
  if (!email) return INCORRECT
  if (!login.includes('@')) {
    // Identifiant : le compte peut avoir reçu depuis un vrai courriel (profiles.login fait le lien).
    const { data } = await createAdminClient().rpc('login_email', { p_login: login })
    if (data) email = data
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return INCORRECT
  redirect(safeNext(formData.get('next')))
}

/**
 * Ouvre la session à partir des jetons qu'un lien de courriel a laissés dans le fragment
 * de l'adresse. Supabase les vérifie : des jetons forgés ou expirés sont refusés.
 */
export async function adoptEmailSession(accessToken: string, refreshToken: string): Promise<boolean> {
  if (typeof accessToken !== 'string' || typeof refreshToken !== 'string') return false
  if (!accessToken || !refreshToken || accessToken.length > 4096 || refreshToken.length > 512) return false
  const supabase = await createClient()
  const { data, error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  })
  return !error && Boolean(data.session)
}

/**
 * Lien de courriel (invitation, nouveau mot de passe) : le jeton n'est échangé qu'au clic
 * sur le bouton, jamais par une simple visite — un antipourriel qui précharge le lien
 * ne le consomme donc pas.
 */
export async function verifyEmailLink(tokenHash: string, type: string): Promise<boolean> {
  if (typeof tokenHash !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(tokenHash)) return false
  if (type !== 'invite' && type !== 'recovery') return false
  if (!(await allow('account-link:net', await networkKey(), LIMITS.accountLinkByNetwork))) return false
  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
  return !error
}

export async function signOut(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/connexion')
}

export async function requestPasswordReset(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const email = String(formData.get('email') ?? '').trim()
  if (!email) return { ok: false, error: 'Courriel requis.' }
  const SENT = { ok: true as const, message: 'Si ce courriel est celui d’un membre, un lien vient de partir.' }
  const parsed = subscriberEmailSchema.safeParse(email)
  // Même réponse pour une adresse mal formée : on ne révèle rien.
  if (!parsed.success) return SENT
  const net = await networkKey()
  if (
    !(await allow('reset:net', net, LIMITS.passwordResetByNetwork)) ||
    !(await allow('reset:email', hashEmail(parsed.data, secret()), LIMITS.passwordResetByEmail))
  ) {
    return { ok: false, error: 'Wô, pas si vite ! Réessaie dans quelques minutes.' }
  }
  await sendAccountLink('recovery', parsed.data)
  // Même réponse que le compte existe ou non.
  return SENT
}

export async function setPassword(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = passwordSchema.safeParse(String(formData.get('password') ?? ''))
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalide' }
  if (parsed.data !== String(formData.get('confirm') ?? '')) {
    return { ok: false, error: 'Les deux mots de passe ne sont pas identiques.' }
  }
  const supabase = await createClient()
  const { data, error } = await supabase.auth.updateUser({ password: parsed.data })
  if (error?.code === 'same_password') {
    return { ok: false, error: 'Choisis un mot de passe différent de l’ancien.' }
  }
  if (error || !data.user) return { ok: false, error: 'Impossible d’enregistrer ce mot de passe. Réessaie.' }

  if (data.user.app_metadata[MUST_CHANGE_PASSWORD] === true) {
    // app_metadata ne se modifie qu'avec service_role ; l'identité vient de la session vérifiée.
    const { error: flagError } = await createAdminClient().auth.admin.updateUserById(data.user.id, {
      app_metadata: { [MUST_CHANGE_PASSWORD]: false },
    })
    if (flagError) {
      return { ok: false, error: 'Mot de passe enregistré, mais l’accès n’a pas pu être ouvert. Réessaie.' }
    }
  }
  redirect('/espace')
}
