'use client'

import { useEffect, useState } from 'react'
import { adoptEmailSession, verifyEmailLink } from '@/lib/actions/auth'

const INVALID = '/connexion?erreur=lien'

/**
 * Lien de nos courriels : le jeton n'est échangé qu'au clic sur le bouton
 * (une simple visite, par exemple d'un antipourriel, ne le consomme pas).
 */
export function EmailLinkButton({ tokenHash, type, next }: { tokenHash: string; type: string; next: string }) {
  const [busy, setBusy] = useState(false)

  function open() {
    setBusy(true)
    verifyEmailLink(tokenHash, type)
      .then((ok) => window.location.replace(ok ? next : INVALID))
      .catch(() => window.location.replace(INVALID))
  }

  return (
    <button
      type="button"
      onClick={open}
      disabled={busy}
      className="btn btn-primary min-h-11 w-full text-base"
      data-testid="email-link-continue"
    >
      {busy ? 'Un instant…' : 'Continuer'}
    </button>
  )
}

/**
 * Lit les jetons laissés dans le fragment de l'adresse par un lien de courriel,
 * ouvre la session côté serveur, puis continue vers `next`.
 */
export function EmailLinkSession({ next }: { next: string }) {
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const access = params.get('access_token')
    const refresh = params.get('refresh_token')
    // Les jetons ne restent ni dans la barre d'adresse ni dans l'historique.
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    if (!access || !refresh) {
      window.location.replace(INVALID)
      return
    }
    adoptEmailSession(access, refresh)
      .then((ok) => window.location.replace(ok ? next : INVALID))
      .catch(() => window.location.replace(INVALID))
  }, [next])

  return (
    <p role="status" className="text-sm text-muted">
      Un instant, on t’ouvre la porte…
    </p>
  )
}
