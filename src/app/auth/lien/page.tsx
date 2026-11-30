import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth-shell'
import { EmailLinkButton, EmailLinkSession } from '@/components/auth-link'

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } }

/**
 * Arrivée d'un lien de courriel.
 *   * Nos courriels (Resend) : jeton dans l'adresse, échangé au clic sur le bouton.
 *   * Courriel par défaut de Supabase : session dans le fragment, lue par le navigateur.
 */
export default async function EmailLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; token_hash?: string; type?: string }>
}) {
  const { next: nextParam = '', token_hash: tokenHash, type } = await searchParams
  // Chemins internes connus seulement (pas de redirection ouverte).
  const next = nextParam === '/definir-mot-de-passe' || nextParam.startsWith('/espace') ? nextParam : '/espace'

  if (tokenHash && type) {
    return (
      <AuthShell
        title={type === 'invite' ? 'Bienvenue dans le band' : 'Nouveau mot de passe'}
        intro="Un clic pour continuer vers le choix de ton mot de passe."
      >
        <EmailLinkButton tokenHash={tokenHash} type={type} next={next} />
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Espace du band">
      <EmailLinkSession next={next} />
    </AuthShell>
  )
}
