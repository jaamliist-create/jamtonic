'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { inviteMember, setMemberActive, setMemberEmail, updateProfile } from '@/lib/actions/members'
import { deleteSubscriber, setSuggestionAlerts } from '@/lib/actions/subscriptions'
import { FormMessage, SubmitButton, useActionForm } from '@/components/ui/form'

export function ProfileForm({ displayName, instrument }: { displayName: string; instrument: string }) {
  const { state, onSubmit, pending } = useActionForm(updateProfile, null)
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="display_name">
            Mon nom dans le band
          </label>
          <input id="display_name" name="display_name" required maxLength={60} defaultValue={displayName} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="instrument">
            Mon instrument (facultatif)
          </label>
          <input id="instrument" name="instrument" maxLength={60} defaultValue={instrument} className="field" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending={pending} className="btn btn-secondary">Enregistrer</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  )
}

/** Préférence du membre : alerte par courriel quand le public propose une tune. Enregistrée au tap. */
export function SuggestionAlertToggle({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useState(enabled)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="mt-4 border-t border-line pt-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          data-testid="alert-toggle"
          className="size-5 shrink-0 accent-[var(--jt-tonic)]"
          onChange={(e) => {
            const next = e.target.checked
            setOn(next)
            setError(null)
            startTransition(async () => {
              const res = await setSuggestionAlerts(next)
              if (!res.ok) {
                setOn(!next)
                setError(res.error)
              }
            })
          }}
        />
        <span>Recevoir un courriel quand le public propose une tune</span>
      </label>
      <p className="text-xs text-muted">Au plus un courriel par demi-heure, même un soir de concert.</p>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** Propriétaire technique : efface un abonné (demande de suppression). Deux taps, pas de modale. */
export function DeleteSubscriberButton({ id }: { id: string }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  if (!confirming) {
    return (
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirming(true)}>
        Supprimer
      </button>
    )
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        className="btn btn-danger btn-sm"
        onClick={() =>
          startTransition(async () => {
            const res = await deleteSubscriber(id)
            if (res.ok) router.refresh()
            else setError(res.error)
          })
        }
      >
        {pending ? 'Un instant…' : 'Confirmer'}
      </button>
      <button type="button" disabled={pending} className="btn btn-secondary btn-sm" onClick={() => setConfirming(false)}>
        Annuler
      </button>
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : null}
    </span>
  )
}

export function InviteForm() {
  const { state, onSubmit, pending } = useActionForm(inviteMember, null)
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state?.ok) ref.current?.reset()
  }, [state])
  return (
    <form ref={ref} onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
        <input name="display_name" required maxLength={60} placeholder="Prénom" aria-label="Prénom" className="field" />
        <input name="email" type="email" required placeholder="Courriel" aria-label="Courriel" className="field" />
        <SubmitButton pending={pending}>Inviter</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  )
}

/** Propriétaire technique : pose ou change le courriel réel d'un membre. */
export function MemberEmailForm({ memberId, email }: { memberId: string; email: string | null }) {
  const { state, onSubmit, pending } = useActionForm(setMemberEmail, null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (state?.ok) setOpen(false)
  }, [state])

  if (!open) {
    return (
      <>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>
          {email ? 'Changer le courriel' : 'Ajouter un courriel'}
        </button>
        {state?.ok ? <FormMessage state={state} /> : null}
      </>
    )
  }
  return (
    <form onSubmit={onSubmit} className="basis-full space-y-2">
      <input type="hidden" name="member_id" value={memberId} />
      <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
        <input
          name="email"
          type="email"
          required
          autoFocus
          defaultValue={email ?? ''}
          placeholder="Courriel"
          aria-label="Courriel"
          className="field"
        />
        <SubmitButton pending={pending} className="btn btn-secondary">Enregistrer</SubmitButton>
        <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>
          Annuler
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  )
}

export function MemberAccessButton({ memberId, active }: { memberId: string; active: boolean }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <>
      <button
        type="button"
        disabled={pending}
        className={active ? 'btn btn-danger btn-sm' : 'btn btn-secondary btn-sm'}
        onClick={() =>
          startTransition(async () => {
            const res = await setMemberActive(memberId, !active)
            if (res.ok) router.refresh()
            else setError(res.error)
          })
        }
      >
        {active ? 'Désactiver' : 'Réactiver'}
      </button>
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : null}
    </>
  )
}
