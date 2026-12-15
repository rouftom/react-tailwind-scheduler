import type { NormalizedEvent } from './types'

/**
 * Recherche plein texte simple sur les événements.
 *
 * Le pliage (NFD + suppression des diacritiques + minuscules) rend la recherche
 * insensible aux accents et à la casse : `medecin` trouve « Médecin ». C'est le
 * comportement attendu en français, et `Intl` n'offre pas d'équivalent
 * portable pour une recherche par sous-chaîne.
 */
export function foldForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** Champs indexés : titre, regroupement et personne. */
export function getEventSearchText(event: NormalizedEvent): string {
  return [event.title, event.groupLabel, event.user]
    .filter((part): part is string => Boolean(part))
    .join(' ')
}

export function eventMatchesQuery(
  event: NormalizedEvent,
  query: string
): boolean {
  const needle = foldForSearch(query.trim())

  if (needle === '') return true

  return foldForSearch(getEventSearchText(event)).includes(needle)
}

/**
 * Filtre la liste par requête. Une requête vide renvoie **le même tableau**
 * (identité préservée pour les `useMemo` des vues).
 */
export function filterEvents(
  events: NormalizedEvent[],
  query: string
): NormalizedEvent[] {
  if (query.trim() === '') return events

  return events.filter(event => eventMatchesQuery(event, query))
}
