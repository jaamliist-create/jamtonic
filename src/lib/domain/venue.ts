/** Longueur d'une ligne de téléphone : au-delà, on ne garde que le nom du lieu. */
export const VENUE_SUMMARY_MAX = 60

/**
 * Lieu en résumé (« Prochains concerts », courriel d'annonce).
 * Le nom d'abord ; l'adresse s'ajoute seulement si l'ensemble reste court.
 * Sans nom, l'adresse sert de lieu. L'adresse complète reste sur la page de la soirée.
 */
export function venueSummary(
  venue: string | null | undefined,
  address: string | null | undefined,
): string | null {
  const name = venue?.trim() ?? ''
  const where = address?.trim() ?? ''
  if (name) {
    const both = `${name} — ${where}`
    return where && both.length <= VENUE_SUMMARY_MAX ? both : name
  }
  if (!where) return null
  return where.length <= VENUE_SUMMARY_MAX ? where : `${where.slice(0, VENUE_SUMMARY_MAX - 1).trimEnd()}…`
}
