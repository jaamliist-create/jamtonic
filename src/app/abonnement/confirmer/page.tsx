import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthShell } from '@/components/auth-shell'
import { SubscriptionLinkAction } from '@/components/public/subscribe-form'
import { LINK_INVALID } from '@/lib/domain/consent'
import { subscriberFromToken } from '@/lib/email/notify'

export const metadata: Metadata = { title: 'Confirmer mon abonnement', robots: { index: false } }

/** Arrivée depuis le courriel de confirmation. Ouvrir la page ne confirme rien : il faut taper le bouton. */
export default async function ConfirmerPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams
  const token = typeof t === 'string' && subscriberFromToken(t) ? t : null

  if (!token) {
    return (
      <AuthShell title="Oups" intro={`${LINK_INVALID} Tu peux te réinscrire depuis l’accueil.`}>
        <Link href="/#concerts" className="btn btn-secondary w-full">
          Retour à l’accueil
        </Link>
      </AuthShell>
    )
  }
  return (
    <AuthShell title="Encore un tap" intro="Confirme que tu veux recevoir les annonces de concerts de JamTonic.">
      <SubscriptionLinkAction kind="confirm" token={token} />
    </AuthShell>
  )
}
