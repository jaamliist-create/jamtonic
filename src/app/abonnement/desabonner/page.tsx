import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthShell } from '@/components/auth-shell'
import { SubscriptionLinkAction } from '@/components/public/subscribe-form'
import { LINK_INVALID } from '@/lib/domain/consent'
import { subscriberFromToken } from '@/lib/email/notify'

export const metadata: Metadata = { title: 'Me désabonner', robots: { index: false } }

/** Arrivée depuis « Me désabonner ». Sans compte, effet immédiat au tap. */
export default async function DesabonnerPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams
  const token = typeof t === 'string' && subscriberFromToken(t) ? t : null

  if (!token) {
    return (
      <AuthShell title="Oups" intro={LINK_INVALID}>
        <Link href="/" className="btn btn-secondary w-full">
          Retour à l’accueil
        </Link>
      </AuthShell>
    )
  }
  return (
    <AuthShell title="Te désabonner ?" intro="Tu ne recevras plus aucun courriel de JamTonic.">
      <SubscriptionLinkAction kind="unsubscribe" token={token} />
    </AuthShell>
  )
}
