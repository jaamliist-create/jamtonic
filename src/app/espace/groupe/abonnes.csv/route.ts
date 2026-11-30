import { NextResponse } from 'next/server'
import { todayIso } from '@/lib/domain/format'
import { getSessionContext } from '@/lib/security/member'
import { createClient } from '@/lib/supabase/server'

/** Une cellule CSV sûre : guillemets doublés, et pas de formule à l'ouverture dans un tableur. */
function cell(value: string | null): string {
  const v = value ?? ''
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return `"${safe.replace(/"/g, '""')}"`
}

/**
 * Export des abonnés confirmés. Propriétaire technique seulement : le droit est vérifié ici,
 * et la RLS de `subscribers` le revérifie (un autre membre n'obtiendrait aucune ligne).
 */
export async function GET() {
  const ctx = await getSessionContext()
  if (!ctx?.profile?.is_owner || ctx.mustChangePassword) {
    return new NextResponse('Accès refusé', { status: 403 })
  }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('subscribers')
    .select('email, source, consent_at, confirmed_at, concert_sessions(name)')
    .eq('status', 'confirme')
    .order('confirmed_at')
  if (error) return new NextResponse('Lecture impossible', { status: 500 })

  const lines = [
    ['courriel', 'provenance', 'consentement', 'confirmation'].join(','),
    ...data.map((s) =>
      [
        cell(s.email),
        cell(s.source === 'soiree' ? (s.concert_sessions?.name ?? 'Une soirée') : 'Accueil'),
        cell(s.consent_at),
        cell(s.confirmed_at),
      ].join(','),
    ),
  ]
  // BOM : Excel lit alors les accents correctement.
  return new NextResponse(`﻿${lines.join('\r\n')}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="abonnes-jamtonic-${todayIso()}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
