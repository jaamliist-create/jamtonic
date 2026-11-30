'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Send } from 'lucide-react'
import { announceConcert } from '@/lib/actions/subscriptions'
import type { ActionResult } from '@/lib/domain/types'

export type AnnouncePreview = { subject: string; name: string; lines: string[] }

/**
 * Annonce d'un concert aux abonnés. Toujours un geste volontaire, en deux temps :
 * « Notifier » montre à combien de personnes ça part, « Confirmer l'envoi » envoie.
 * Le membre ne voit que des nombres, jamais les courriels.
 */
export function AnnouncePanel({
  sessionId,
  toNotify,
  alreadySent,
  lastSentAt,
  blocked,
  preview,
}: {
  sessionId: string
  /** Abonnés confirmés qui n'ont pas encore reçu cette annonce. */
  toNotify: number
  alreadySent: number
  /** Date du dernier envoi, déjà mise en forme. */
  lastSentAt: string | null
  /** Raison pour laquelle l'envoi est impossible, ou null. */
  blocked: string | null
  preview: AnnouncePreview
}) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)

  const people = (n: number) => `${n} abonné${n > 1 ? 's' : ''}`
  const send = () =>
    startTransition(async () => {
      const res = await announceConcert(sessionId)
      setResult(res)
      setConfirming(false)
      router.refresh()
    })

  return (
    <div data-testid="announce-panel" className="space-y-4">
      <p className="text-sm text-muted">
        Un courriel avec la date et le lieu, envoyé seulement quand tu le décides. Chaque abonné ne le
        reçoit qu’une fois.
      </p>

      {alreadySent > 0 ? (
        <p className="text-sm">
          Déjà envoyée à {people(alreadySent)}
          {lastSentAt ? ` · dernier envoi le ${lastSentAt}` : ''}.
        </p>
      ) : null}

      <details className="rounded-2xl border border-line">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-bold">
          Aperçu du courriel
        </summary>
        <div className="space-y-1 border-t border-line p-4 text-sm">
          <p className="text-muted">Objet : {preview.subject}</p>
          <p className="display pt-2 text-xl text-tonic">{preview.name}</p>
          {preview.lines.map((line) => (
            <p key={line} className="first-letter:uppercase">
              {line}
            </p>
          ))}
          <p className="pt-2 text-muted">Bouton « Voir la soirée », puis le lien de désabonnement.</p>
        </div>
      </details>

      {blocked ? (
        <>
          <button type="button" disabled data-testid="announce-button" className="btn btn-primary w-full sm:w-auto">
            <Send size={18} aria-hidden /> Notifier les abonnés
          </button>
          <p className="text-sm text-muted">{blocked}</p>
        </>
      ) : confirming ? (
        <div className="space-y-3 rounded-2xl border border-tonic/50 bg-tonic/10 p-4">
          <p className="font-bold">Envoyer l’annonce à {people(toNotify)} ? On ne peut pas la rappeler.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              aria-busy={pending}
              onClick={send}
              data-testid="announce-confirm"
              className="btn btn-primary"
            >
              {pending ? 'Envoi…' : 'Confirmer l’envoi'}
            </button>
            <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="btn btn-secondary">
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setResult(null)
            setConfirming(true)
          }}
          data-testid="announce-button"
          className="btn btn-primary w-full sm:w-auto"
        >
          <Send size={18} aria-hidden /> Notifier {people(toNotify)}
        </button>
      )}

      {result ? (
        result.ok ? (
          <p role="status" className="text-sm font-medium text-lime">
            {result.message}
          </p>
        ) : (
          <p role="alert" className="text-sm font-medium text-danger">
            {result.error}
          </p>
        )
      ) : null}
    </div>
  )
}
