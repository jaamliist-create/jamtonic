import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth-shell'
import { EmailLinkSession } from '@/components/auth-link'

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } }

/** Arrivée d'un lien de courriel dont la session est dans le fragment de l'adresse. */
export default async function EmailLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next: nextParam = '' } = await searchParams
  // Chemins internes connus seulement (pas de redirection ouverte).
  const next = nextParam === '/definir-mot-de-passe' || nextParam.startsWith('/espace') ? nextParam : '/espace'

  return (
    <AuthShell title="Espace du band">
      <EmailLinkSession next={next} />
    </AuthShell>
  )
}
