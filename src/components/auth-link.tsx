'use client'

import { useEffect } from 'react'
import { adoptEmailSession } from '@/lib/actions/auth'

const INVALID = '/connexion?erreur=lien'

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
