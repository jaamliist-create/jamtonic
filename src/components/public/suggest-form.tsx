'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useActionForm } from '@/components/ui/form'
import { submitSuggestion, type SuggestState } from '@/lib/actions/public'
import { CONSENT_TEXT, SUBSCRIBE_LABEL } from '@/lib/domain/consent'
import { SUGGEST_THANKS } from '@/lib/domain/copy'

const INITIAL: SuggestState = { status: 'idle' }

function Submit({ pending }: { pending: boolean }) {
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary w-full text-base md:w-auto md:px-8">
      {pending ? 'Envoi…' : 'Propose une tune'}
    </button>
  )
}

/**
 * Suggestion du public : titre et artiste. Le courriel n'est demandé que si la personne
 * coche la case d'abonnement (non cochée par défaut) ; il n'est jamais lié à la suggestion.
 */
export function SuggestForm({ slug, canSubscribe = false }: { slug?: string; canSubscribe?: boolean }) {
  const { state, onSubmit, pending } = useActionForm(submitSuggestion, INITIAL)
  const formRef = useRef<HTMLFormElement>(null)
  const [subscribe, setSubscribe] = useState(false)
  const key = slug ?? 'home'

  useEffect(() => {
    if (state.status === 'ok') {
      formRef.current?.reset()
      setSubscribe(false)
    }
  }, [state])

  return (
    <form ref={formRef} onSubmit={onSubmit} data-testid="suggest-form" className="space-y-3">
      {slug ? <input type="hidden" name="slug" value={slug} /> : null}
      {/* Champ piège : invisible pour les humains, irrésistible pour les robots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Ne pas remplir
          <input name="site_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="label" htmlFor={`sug-title-${slug ?? 'home'}`}>
            Titre
          </label>
          <input
            id={`sug-title-${slug ?? 'home'}`}
            name="title"
            required
            maxLength={120}
            autoComplete="off"
            placeholder="Le titre de la tune"
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor={`sug-artist-${slug ?? 'home'}`}>
            Artiste
          </label>
          <input
            id={`sug-artist-${slug ?? 'home'}`}
            name="artist"
            required
            maxLength={120}
            autoComplete="off"
            placeholder="Qui la chante ?"
            className="field"
          />
        </div>
      </div>
      {canSubscribe ? (
        <div className="space-y-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              name="subscribe"
              checked={subscribe}
              onChange={(e) => setSubscribe(e.target.checked)}
              data-testid="subscribe-check"
              className="size-5 shrink-0 accent-[var(--jt-tonic)]"
            />
            <span className="font-semibold">{SUBSCRIBE_LABEL}</span>
          </label>
          {subscribe ? (
            <div className="md:max-w-md">
              <label className="label" htmlFor={`sug-email-${key}`}>
                Ton courriel
              </label>
              <input
                id={`sug-email-${key}`}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="toi@exemple.com"
                data-testid="subscribe-email"
                className="field"
              />
              <p className="mt-2 text-xs leading-relaxed text-cream/75">
                {CONSENT_TEXT} Un courriel de confirmation suivra.{' '}
                <Link href="/confidentialite" className="underline underline-offset-2">
                  Confidentialité
                </Link>
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
      <Submit pending={pending} />
      {state.status === 'ok' ? (
        <p role="status" data-testid="suggest-success" className="rounded-2xl border border-lime/40 bg-lime/10 p-4 font-semibold text-cream">
          {SUGGEST_THANKS}
        </p>
      ) : null}
      {state.status === 'ok' && state.subscription === 'pending' ? (
        <p role="status" data-testid="subscribe-pending" className="rounded-2xl border border-tonic/40 bg-tonic/10 p-4 font-semibold text-cream">
          Regarde tes courriels pour confirmer ton abonnement.
        </p>
      ) : null}
      {state.status === 'ok' && state.subscription === 'failed' ? (
        <p role="alert" className="font-semibold text-danger">
          Ta proposition est bien reçue, mais l’abonnement n’a pas passé. Réessaie plus tard.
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
