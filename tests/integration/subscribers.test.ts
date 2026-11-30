/**
 * Abonnés et annonces, vérifiés contre la base Supabase LOCALE
 * (vraies politiques RLS, vraies fonctions SQL). Prérequis : `npm run supabase:start`.
 *
 * Chaque exécution crée ses propres données (préfixe unique) et les supprime à la fin.
 */
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''
const secret = process.env.SUPABASE_SECRET_KEY ?? ''

if (!/127\.0\.0\.1|localhost/.test(url)) {
  throw new Error('Les tests d’intégration ne tournent que sur la base locale (voir .env.local).')
}

const run = randomUUID().slice(0, 8)
const mail = (name: string) => `abo-${run}-${name}@jamtonic.test`
const CONSENT = 'Texte de consentement de test.'
const options = { auth: { persistSession: false, autoRefreshToken: false } }

const admin = createClient(url, secret, options)
const anon = createClient(url, anonKey, options)

let owner: SupabaseClient
let member: SupabaseClient
let memberId = ''
const userIds: string[] = []

async function createUser(name: string, isOwner: boolean) {
  const email = `abo-membre-${run}-${name}@jamtonic.test`
  const password = `Pw-${randomUUID()}`
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error || !data.user) throw new Error(`createUser ${name}: ${error?.message}`)
  userIds.push(data.user.id)
  const { error: e } = await admin
    .from('profiles')
    .insert({ id: data.user.id, display_name: name, is_owner: isOwner })
  if (e) throw new Error(e.message)
  const client = createClient(url, anonKey, options)
  const signIn = await client.auth.signInWithPassword({ email, password })
  if (signIn.error) throw new Error(signIn.error.message)
  return { client, id: data.user.id, email }
}

const subscribe = async (email: string, slug?: string) => {
  const { data, error } = await admin.rpc('subscribe_public', {
    p_email: email,
    p_source: slug ? 'soiree' : 'accueil',
    p_consent: CONSENT,
    p_slug: slug,
  })
  if (error) throw new Error(error.message)
  return data as { result: string; id?: string }
}

const statusOf = async (email: string) => {
  const { data } = await admin.from('subscribers').select('status').eq('email', email).maybeSingle()
  return data?.status ?? null
}

async function confirmed(name: string) {
  const res = await subscribe(mail(name))
  await admin.rpc('confirm_subscriber', { p_id: res.id })
  return res.id as string
}

async function session(name: string) {
  const { data, error } = await owner
    .from('concert_sessions')
    .insert({ name: `ABO ${run} ${name}`, starts_on: '2030-01-01', status: 'programmee', address: '12, rue des Tests' })
    .select('id, slug')
    .single()
  if (error) throw new Error(error.message)
  return data as { id: string; slug: string }
}

beforeAll(async () => {
  owner = (await createUser('proprio', true)).client
  const m = await createUser('membre', false)
  member = m.client
  memberId = m.id
})

afterAll(async () => {
  await admin.from('subscribers').delete().like('email', `abo-${run}-%`)
  await admin.from('concert_sessions').delete().like('name', `ABO ${run}%`)
  for (const id of userIds) await admin.auth.admin.deleteUser(id)
})

describe('11. Les courriels des abonnés ne sont lisibles que par le propriétaire', () => {
  it('ni l’anonyme ni un membre ordinaire ne lisent la liste ou les annonces', async () => {
    await confirmed('prive')
    for (const table of ['subscribers', 'concert_announcements']) {
      const { data, error } = await anon.from(table).select('*').limit(1)
      expect(error).not.toBeNull()
      expect(data).toBeNull()
    }
    expect((await member.from('subscribers').select('email')).data).toEqual([])
    expect((await member.from('concert_announcements').select('*')).error).not.toBeNull()

    const mine = await owner.from('subscribers').select('email').eq('email', mail('prive'))
    expect(mine.data).toHaveLength(1)
  })

  it('les fonctions serveur sont fermées à l’anonyme et aux membres', async () => {
    const id = randomUUID()
    for (const client of [anon, member, owner]) {
      expect((await client.rpc('subscribe_public', { p_email: mail('pirate'), p_source: 'accueil', p_consent: CONSENT })).error).not.toBeNull()
      expect((await client.rpc('confirm_subscriber', { p_id: id })).error).not.toBeNull()
      expect((await client.rpc('unsubscribe_subscriber', { p_id: id })).error).not.toBeNull()
      expect((await client.rpc('announcement_recipients', { p_session: id })).error).not.toBeNull()
      expect((await client.rpc('suggestion_alert_recipients', { p_internal_domain: 'x.test' })).error).not.toBeNull()
    }
    expect((await anon.rpc('announcement_summary', { p_session: id })).error).not.toBeNull()
  })

  it('seul le propriétaire efface un abonné ; personne n’en crée ni n’en modifie directement', async () => {
    const id = await confirmed('efface')
    await member.from('subscribers').delete().eq('id', id)
    expect(await statusOf(mail('efface'))).toBe('confirme')
    expect((await owner.from('subscribers').insert({ email: mail('direct'), source: 'accueil', consent_text: CONSENT })).error).not.toBeNull()
    expect((await owner.from('subscribers').update({ status: 'confirme' }).eq('id', id)).error).not.toBeNull()

    expect((await owner.from('subscribers').delete().eq('id', id)).error).toBeNull()
    expect(await statusOf(mail('efface'))).toBeNull()
  })
})

describe('12. Un abonné ne reçoit rien sans avoir confirmé', () => {
  it('en attente, puis confirmé ; un courriel connu ne révèle rien', async () => {
    const email = mail('parcours')
    const first = await subscribe(`  ${email.toUpperCase()} `)
    expect(first.result).toBe('pending')
    expect(await statusOf(email)).toBe('en_attente')

    const again = await subscribe(email)
    expect(again).toMatchObject({ result: 'pending', id: first.id })

    expect((await admin.rpc('confirm_subscriber', { p_id: first.id })).data).toBe('confirmed')
    expect(await statusOf(email)).toBe('confirme')
    expect((await subscribe(email)).result).toBe('already')
    expect(await statusOf(email)).toBe('confirme')
  })

  it('refuse un courriel ou un consentement invalide', async () => {
    expect((await subscribe('pas-un-courriel')).result).toBe('invalid')
    const { data } = await admin.rpc('subscribe_public', { p_email: mail('vide'), p_source: 'accueil', p_consent: '' })
    expect((data as { result: string }).result).toBe('invalid')
    expect(await statusOf(mail('vide'))).toBeNull()
  })

  it('désabonnement immédiat ; un vieux lien de confirmation ne réabonne pas', async () => {
    const email = mail('depart')
    const id = await confirmed('depart')
    expect((await admin.rpc('unsubscribe_subscriber', { p_id: id })).data).toBe('unsubscribed')
    expect(await statusOf(email)).toBe('desabonne')
    expect((await admin.rpc('confirm_subscriber', { p_id: id })).data).toBe('not_found')
    expect(await statusOf(email)).toBe('desabonne')

    // Se réinscrire redemande une confirmation.
    expect((await subscribe(email)).result).toBe('pending')
    expect(await statusOf(email)).toBe('en_attente')
    expect((await admin.rpc('unsubscribe_subscriber', { p_id: randomUUID() })).data).toBe('not_found')
  })

  it('garde la soirée d’origine, jamais un brouillon', async () => {
    const s = await session('origine')
    await subscribe(mail('soiree'), s.slug)
    const { data } = await admin.from('subscribers').select('source, session_id').eq('email', mail('soiree')).single()
    expect(data).toEqual({ source: 'soiree', session_id: s.id })

    await subscribe(mail('inconnue'), 'zzzzzzzzzz')
    const lost = await admin.from('subscribers').select('source, session_id').eq('email', mail('inconnue')).single()
    expect(lost.data).toEqual({ source: 'accueil', session_id: null })
  })
})

describe('13. Une annonce n’atteint que les confirmés, une seule fois', () => {
  it('destinataires : confirmés pas encore notifiés ; le membre ne voit que des nombres', async () => {
    const s = await session('annonce')
    const a = await confirmed('a')
    const b = await confirmed('b')
    await subscribe(mail('attente'))
    const parti = await confirmed('parti')
    await admin.rpc('unsubscribe_subscriber', { p_id: parti })

    const ids = async () => {
      const { data, error } = await admin.rpc('announcement_recipients', { p_session: s.id })
      if (error) throw new Error(error.message)
      return (data as { id: string; email: string }[]).map((r) => r.id)
    }
    const before = await ids()
    expect(before).toEqual(expect.arrayContaining([a, b]))
    expect(before).not.toContain(parti)

    await admin.from('concert_announcements').insert({ session_id: s.id, subscriber_id: a, sent_by: memberId })
    const after = await ids()
    expect(after).toContain(b)
    expect(after).not.toContain(a)

    const { data: summary, error } = await member.rpc('announcement_summary', { p_session: s.id })
    expect(error).toBeNull()
    expect(summary?.[0]).toMatchObject({ sent: 1 })
    expect(Object.keys(summary?.[0] ?? {}).sort()).toEqual(['confirmed', 'last_sent_at', 'pending', 'sent'])
  })

  it('l’adresse est publique sur une session annoncée ; la préférence d’alerte est personnelle', async () => {
    const s = await session('adresse')
    const { data } = await anon.rpc('public_get_session', { p_slug: s.slug })
    expect(data?.[0]).toMatchObject({ address: '12, rue des Tests' })
    const listed = await anon.from('public_concerts').select('address').eq('slug', s.slug).single()
    expect(listed.data).toEqual({ address: '12, rue des Tests' })

    expect((await member.from('profiles').update({ notify_suggestions: false }).eq('id', memberId)).error).toBeNull()
    const { data: recipients } = await admin.rpc('suggestion_alert_recipients', { p_internal_domain: 'comptes.jamtonic.test' })
    const emails = (recipients as { email: string }[]).map((r) => r.email)
    expect(emails).toContain(`abo-membre-${run}-proprio@jamtonic.test`)
    expect(emails).not.toContain(`abo-membre-${run}-membre@jamtonic.test`)
  })
})
