import type { Metadata } from 'next'
import {
  DeleteSubscriberButton,
  InviteForm,
  MemberAccessButton,
  MemberEmailForm,
  ProfileForm,
  SuggestionAlertToggle,
} from '@/components/espace/group-forms'
import { formatStamp } from '@/lib/domain/format'
import { PageHeader } from '@/components/espace/page-header'
import { emailToLogin, realEmail } from '@/lib/domain/login'
import { requireMember } from '@/lib/security/member'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Groupe' }

export default async function GroupPage() {
  const member = await requireMember()
  const isOwner = member.profile.is_owner
  const supabase = await createClient()

  // Les membres se voient entre eux (RLS). Les profils désactivés et les courriels
  // ne sont lus que pour le propriétaire technique, côté serveur.
  let members: {
    id: string
    display_name: string
    instrument: string | null
    is_owner: boolean
    is_active: boolean
    login?: string | null
    email?: string
    pending?: boolean
  }[]

  if (isOwner) {
    const admin = createAdminClient()
    const [{ data: profiles }, { data: users }] = await Promise.all([
      admin.from('profiles').select('id, display_name, instrument, is_owner, is_active, login').order('display_name'),
      admin.auth.admin.listUsers({ perPage: 200 }),
    ])
    const byId = new Map((users?.users ?? []).map((u) => [u.id, u]))
    members = (profiles ?? []).map((p) => ({
      ...p,
      email: byId.get(p.id)?.email,
      pending: !byId.get(p.id)?.last_sign_in_at,
    }))
  } else {
    const { data } = await supabase
      .from('profiles')
      .select('id, display_name, instrument, is_owner, is_active')
      .order('display_name')
    members = data ?? []
  }

  // Abonnés du public : la RLS ne répond qu'au propriétaire technique.
  const { data: subscribers } = isOwner
    ? await supabase
        .from('subscribers')
        .select('id, email, status, source, consent_at, confirmed_at, concert_sessions(name)')
        .order('created_at', { ascending: false })
        .limit(500)
    : { data: null }
  const count = (status: string) => (subscribers ?? []).filter((s) => s.status === status).length
  const SUBSCRIBER_STATUS = { en_attente: 'En attente', confirme: 'Confirmé', desabonne: 'Désabonné' } as const

  return (
    <>
      <PageHeader title="Groupe" intro="Les membres du band et ton profil." />

      <section className="card mb-6 p-5" aria-labelledby="profil">
        <h2 id="profil" className="display mb-4 text-2xl">
          Mon profil
        </h2>
        <ProfileForm displayName={member.profile.display_name} instrument={member.profile.instrument ?? ''} />
        <p className="mt-3 text-xs text-muted">Connecté avec {member.profile.login ?? (member.email ? emailToLogin(member.email) : null)}</p>
        <SuggestionAlertToggle enabled={member.profile.notify_suggestions} />
      </section>

      <section className="card mb-6 p-5" aria-labelledby="membres">
        <h2 id="membres" className="display mb-4 text-2xl">
          Membres
        </h2>
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {m.display_name}
                  {m.id === member.userId ? <span className="font-normal text-muted"> (toi)</span> : null}
                </p>
                <p className="truncate text-sm text-muted">
                  {[m.instrument, m.login ?? (m.email ? emailToLogin(m.email) : null), m.login ? realEmail(m.email) : null]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </p>
              </div>
              {m.pending ? <span className="chip">Invitation en attente</span> : null}
              {!m.is_active ? <span className="chip border-danger/50 text-danger">Désactivé</span> : null}
              {isOwner ? (
                <MemberEmailForm memberId={m.id} email={realEmail(m.email)} />
              ) : null}
              {isOwner && m.id !== member.userId ? <MemberAccessButton memberId={m.id} active={m.is_active} /> : null}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          Tous les membres ont les mêmes droits sur le catalogue, les playlists et les sessions.
        </p>
      </section>

      {isOwner ? (
        <section className="card mb-6 p-5" aria-labelledby="abonnes">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="abonnes" className="display text-2xl">
              Abonnés
            </h2>
            {count('confirme') > 0 ? (
              <a href="/espace/groupe/abonnes.csv" data-testid="subscribers-export" className="btn btn-secondary btn-sm">
                Exporter (CSV)
              </a>
            ) : null}
          </div>
          <p className="mb-4 mt-1 text-sm text-muted">
            Les personnes qui veulent des nouvelles du band. Toi seul vois leurs courriels ; seuls les
            confirmés reçoivent les annonces.
          </p>
          {!subscribers?.length ? (
            <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-muted">
              Personne n’est encore abonné.
            </p>
          ) : (
            <>
              <dl className="mb-4 grid grid-cols-3 gap-2 text-center">
                {(['confirme', 'en_attente', 'desabonne'] as const).map((s) => (
                  <div key={s} className="rounded-2xl border border-line p-3">
                    <dd className="display text-3xl">{count(s)}</dd>
                    <dt className="text-xs text-muted">{SUBSCRIBER_STATUS[s]}</dt>
                  </div>
                ))}
              </dl>
              <ul data-testid="subscribers-list" className="divide-y divide-line">
                {subscribers.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{s.email}</p>
                      <p className="truncate text-sm text-muted">
                        {SUBSCRIBER_STATUS[s.status]} ·{' '}
                        {s.source === 'soiree' ? (s.concert_sessions?.name ?? 'Une soirée') : 'Accueil'} ·{' '}
                        {formatStamp(s.confirmed_at ?? s.consent_at)}
                      </p>
                    </div>
                    <DeleteSubscriberButton id={s.id} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ) : null}

      {isOwner ? (
        <section className="card p-5" aria-labelledby="inviter">
          <h2 id="inviter" className="display text-2xl">
            Inviter un membre
          </h2>
          <p className="mb-4 mt-1 text-sm text-muted">
            La personne reçoit un courriel pour choisir son mot de passe. Il n’existe aucune inscription publique.
          </p>
          <InviteForm />
        </section>
      ) : null}
    </>
  )
}
