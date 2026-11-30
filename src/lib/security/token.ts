import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Signature de l'identifiant anonyme d'un spectateur (fonctions pures, testables).
 * Jeton = « <uuid>.<hmac> ». Sans la clé du serveur, impossible de fabriquer
 * un identifiant valide ni d'emprunter celui d'un autre.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function signParticipant(id: string, key: string): string {
  const sig = createHmac('sha256', key).update(`participant:${id}`).digest('base64url')
  return `${id}.${sig}`
}

export function verifyParticipant(token: string | undefined, key: string): string | null {
  if (!token) return null
  const dot = token.indexOf('.')
  if (dot < 0) return null
  const id = token.slice(0, dot)
  if (!UUID_RE.test(id)) return null
  const expected = Buffer.from(signParticipant(id, key))
  const given = Buffer.from(token)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  return id
}

/**
 * Jeton d'un abonné pour les liens de courriel (confirmer, se désabonner).
 * Même forme que celui du participant, avec un préfixe distinct : l'un ne vaut
 * jamais pour l'autre, et rien ne relie un abonné à un votant.
 */
export function signSubscriber(id: string, key: string): string {
  const sig = createHmac('sha256', key).update(`subscriber:${id}`).digest('base64url')
  return `${id}.${sig}`
}

export function verifySubscriber(token: string | undefined | null, key: string): string | null {
  if (!token) return null
  const dot = token.indexOf('.')
  if (dot < 0) return null
  const id = token.slice(0, dot)
  if (!UUID_RE.test(id)) return null
  const expected = Buffer.from(signSubscriber(id, key))
  const given = Buffer.from(token)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  return id
}

/** Empreinte d'un courriel pour la limite de fréquence : le courriel n'y est jamais en clair. */
export function hashEmail(email: string, key: string): string {
  return createHmac('sha256', key).update(`email:${email}`).digest('base64url').slice(0, 32)
}

/** Empreinte d'une adresse réseau pour un jour donné. L'adresse n'est jamais stockée. */
export function hashNetwork(ip: string, day: string, key: string): string {
  return createHmac('sha256', key).update(`net:${day}:${ip}`).digest('base64url').slice(0, 32)
}
