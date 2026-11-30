import { NextResponse, type NextRequest } from 'next/server'
import { subscriberFromToken } from '@/lib/email/notify'
import { networkKey } from '@/lib/security/participant'
import { allow, LIMITS } from '@/lib/security/rate-limit'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Désabonnement en un clic des messageries (en-têtes List-Unsubscribe et
 * List-Unsubscribe-Post). POST seulement : un GET ne désabonne jamais.
 * Le jeton signé prouve que la requête vient du courriel de l'abonné.
 */
export async function POST(request: NextRequest) {
  const id = subscriberFromToken(request.nextUrl.searchParams.get('t'))
  if (!id) return NextResponse.json({ ok: false }, { status: 400 })
  try {
    if (!(await allow('subscription:link', await networkKey(), LIMITS.subscriptionLinkByNetwork))) {
      return NextResponse.json({ ok: false }, { status: 429 })
    }
    const { error } = await createAdminClient().rpc('unsubscribe_subscriber', { p_id: id })
    if (error) throw error
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[désabonnement]', e instanceof Error ? e.message : e)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
