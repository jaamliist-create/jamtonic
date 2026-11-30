'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useActionForm } from '@/components/ui/form'
import {
  confirmSubscription,
  subscribeToNews,
  unsubscribe,
  type LinkState,
  type SubscribeState,
} from '@/lib/actions/subscriptions'
import { CONSENT_TEXT, LINK_INVALID } from '@/lib/domain/consent'

const INITIAL: SubscribeState = { status: 'idle' }

/** « Avertis-moi » : un courriel, un bouton. L'abonnement ne compte qu'après confirmation. */
export function SubscribeForm({ slug }: { slug?: string }) {
  const { state, onSubmit, pending } = useActionForm(subscribeToNews, INITIAL)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state.status === 'pending') formRef.current?.reset()
  }, [state])

  return (
    <form ref={formRef} onSubmit={onSubmit} data-testid="subscribe-form" className="space-y-3">
      {slug ? <input type="hidden" name="slug" value={slug} /> : null}
      {/* Champ piège : invisible pour les humains, irrésistible pour les robots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Ne pas remplir
          <input name="site_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor="subscribe-email">
            Ton courriel
          </label>
          <input
            id="subscribe-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            maxLength={254}
            placeholder="toi@exemple.com"
            className="field"
          />
        </div>
        <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary md:px-8">
          {pending ? 'Envoi…' : 'Avertis-moi'}
        </button>
      </div>
      <p className="text-xs leading-relaxed text-muted">
        {CONSENT_TEXT} Un courriel de confirmation suivra.{' '}
        <Link href="/confidentialite" className="underline underline-offset-2">
          Confidentialité
        </Link>
      </p>
      {state.status === 'pending' ? (
        <p role="status" data-testid="subscribe-success" className="rounded-2xl border border-lime/40 bg-lime/10 p-4 font-semibold text-cream">
          Regarde tes courriels pour confirmer.
        </p>
      ) : null}
      {state.status === 'error' ? (
        <p role="alert" className="font-semibold text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  )
}

const LINK_INITIAL: LinkState = { status: 'idle' }

/**
 * Bouton unique des pages « confirmer » et « se désabonner ».
 * L'action part d'un tap, jamais de l'ouverture du lien : les antipourriels préchargent les liens.
 */
export function SubscriptionLinkAction({ kind, token }: { kind: 'confirm' | 'unsubscribe'; token: string }) {
  const confirm = kind === 'confirm'
  const { state, onSubmit, pending } = useActionForm(confirm ? confirmSubscription : unsubscribe, LINK_INITIAL)

  if (state.status === 'done') {
    return (
      <div role="status" data-testid="subscription-done" className="space-y-4">
        <p className="display text-2xl text-lime">{confirm ? 'C’est confirmé !' : 'C’est fait.'}</p>
        <p className="text-sm text-cream/85">
          {confirm
            ? 'On t’écrit dès qu’un concert est annoncé.'
            : 'Tu ne recevras plus de courriel de JamTonic. Sans rancune !'}
        </p>
        <Link href="/" className="btn btn-secondary w-full">
          Retour à l’accueil
        </Link>
      </div>
    )
  }
  if (state.status === 'invalid') {
    return (
      <div role="alert" className="space-y-4">
        <p className="text-sm text-cream/85">
          {LINK_INVALID} {confirm ? 'Tu peux te réinscrire depuis l’accueil.' : ''}
        </p>
        <Link href="/#concerts" className="btn btn-secondary w-full">
          Retour à l’accueil
        </Link>
      </div>
    )
  }
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="t" value={token} />
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        data-testid={confirm ? 'confirm-subscription' : 'unsubscribe-button'}
        className={`btn w-full text-base ${confirm ? 'btn-primary' : 'btn-secondary'}`}
      >
        {pending ? 'Un instant…' : confirm ? 'Confirmer mon abonnement' : 'Me désabonner'}
      </button>
      {state.status === 'error' ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  )
}
