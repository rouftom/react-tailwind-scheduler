/**
 * Modèle d'événements de la gamme Tailwind.
 *
 * Contrairement à l'API MUI v2 (`date` + `startHour`/`endHour` en chaînes), on
 * travaille avec un **intervalle réel** `start`/`end` : c'est ce qui permet de
 * rendre correctement les événements de plus d'une heure (issue #5) et les
 * chevauchements (issue #21).
 */

export type EventId = string | number

/** Date acceptée en entrée : `Date`, ISO 8601, ou `yyyy-MM-dd` (heure locale). */
export type DateInput = Date | string

/** Participant affiché en pile sur un événement. */
export interface EventAttendee {
  name: string
  /** Photo (URL). Sans photo, les initiales et `color` prennent le relais. */
  avatar?: string
  /** Couleur de repli de la pastille (hex, `rgb()`…). */
  color?: string
}

export interface EventInput {
  id: EventId
  title: string
  start: DateInput
  /** Par défaut : `start` + `defaultDurationMinutes` (60 min). */
  end?: DateInput
  /** Journée entière : l'heure est ignorée, `end` vaut la fin de journée. */
  allDay?: boolean
  /** Couleur CSS libre (variable de thème, hex, `rgb()`…). */
  color?: string
  /** Regroupement affiché dans la timeline et la recherche. */
  groupLabel?: string
  /** Personne ou ressource associée. */
  user?: string
  /** Participants affichés en pile. */
  attendees?: EventAttendee[]
  /** Données libres conservées telles quelles. */
  meta?: Record<string, unknown>
}

/** Événement validé et converti en `Date`. */
export interface NormalizedEvent {
  id: EventId
  title: string
  start: Date
  end: Date
  allDay: boolean
  color?: string
  groupLabel?: string
  user?: string
  attendees: EventAttendee[]
  meta: Record<string, unknown>
  /** Entrée d'origine, pour les callbacks. */
  source: EventInput
}

/** Forme historique `react-mui-scheduler` v2, acceptée par `fromLegacyEvent`. */
export interface LegacyEvent {
  id: EventId
  label: string
  /** `yyyy-MM-dd` */
  date: string
  /** `hh:mm a` (ex. `04:00 AM`) */
  startHour?: string
  endHour?: string
  color?: string
  groupLabel?: string
  user?: string
  attendees?: EventAttendee[]
  icon?: unknown
  [key: string]: unknown
}

export type NormalizeIssueReason =
  | 'missing-id'
  | 'invalid-start'
  | 'invalid-end'
  | 'end-before-start'
  | 'duplicate-id'

export interface NormalizeIssue {
  /** Index de l'événement dans le tableau d'entrée. */
  index: number
  id?: EventId
  reason: NormalizeIssueReason
}

export interface NormalizeOptions {
  /** Durée par défaut quand `end` est absent. */
  defaultDurationMinutes?: number
}

export interface NormalizeResult {
  events: NormalizedEvent[]
  /** Entrées ignorées ou corrigées, à remonter à l'appelant. */
  issues: NormalizeIssue[]
}

export interface PositionedEvent {
  event: NormalizedEvent
  /** Colonne 0-indexée dans la grappe de chevauchements. */
  column: number
  /** Nombre total de colonnes de la grappe (largeur = 1 / columns). */
  columns: number
}
