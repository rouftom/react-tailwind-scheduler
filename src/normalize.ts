import { combineDateTime, parseDateKey, startOfDay } from '@rouftomb/core'

import type {
  DateInput,
  EventInput,
  LegacyEvent,
  NormalizeIssue,
  NormalizeOptions,
  NormalizeResult,
  NormalizedEvent
} from './types'

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const LEGACY_HOUR = /^(\d{1,2}):(\d{2})\s*([ap])\.?m\.?$/i

function isValidDate(date: Date): boolean {
  return !Number.isNaN(date.getTime())
}

/**
 * Convertit une entrée en `Date` locale.
 *
 * - `Date` : copie (jamais mutée) ;
 * - `yyyy-MM-dd` : minuit **local** (pas de décalage UTC comme `new Date(str)`) ;
 * - tout le reste : ISO 8601 via `new Date`.
 *
 * Une heure seule (`08:15`) n'est pas une date : `null`.
 */
export function parseDateInput(value: DateInput): Date | null {
  if (value instanceof Date) {
    return isValidDate(value) ? new Date(value) : null
  }

  if (typeof value !== 'string') return null

  const trimmed = value.trim()

  if (DATE_KEY.test(trimmed)) return parseDateKey(trimmed)

  // Une heure seule ne peut pas être interprétée sans jour de référence.
  if (/^\d{1,2}:\d{2}$/.test(trimmed)) return null

  const parsed = new Date(trimmed)

  return isValidDate(parsed) ? parsed : null
}

/** `04:00 AM` → `{ hours: 4, minutes: 0 }` (12 AM = 0 h, 12 PM = 12 h). */
export function parseLegacyHour(
  value?: string
): { hours: number; minutes: number } | null {
  if (!value) return null

  const match = LEGACY_HOUR.exec(value.trim())

  if (!match) {
    const [hours, minutes] = value.split(':').map(Number)

    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null

    return { hours, minutes }
  }

  const rawHours = Number(match[1])
  const minutes = Number(match[2])
  const isPm = match[3].toLowerCase() === 'p'

  return { hours: (rawHours % 12) + (isPm ? 12 : 0), minutes }
}

/**
 * Convertit un événement v2 (`date` + `startHour`/`endHour`) en `EventInput`.
 *
 * Sert de pont de migration, pas de compatibilité permanente : la gamme
 * Tailwind n'expose que le modèle `start`/`end`.
 */
export function fromLegacyEvent(event: LegacyEvent): EventInput {
  const day = parseDateKey(event.date)
  const start = parseLegacyHour(event.startHour)
  const end = parseLegacyHour(event.endHour)

  const startDate = start
    ? combineDateTime(day, toTimeKeyFromParts(start))
    : day
  const endDate = end
    ? combineDateTime(day, toTimeKeyFromParts(end))
    : undefined

  return {
    id: event.id,
    title: event.label,
    start: startDate,
    end: endDate,
    color: event.color,
    groupLabel: event.groupLabel,
    user: event.user,
    attendees: Array.isArray(event.attendees) ? event.attendees : [],
    meta: { icon: event.icon }
  }
}

function toTimeKeyFromParts(parts: { hours: number; minutes: number }): string {
  return `${String(parts.hours).padStart(2, '0')}:${String(parts.minutes).padStart(2, '0')}`
}

function sortNormalized(a: NormalizedEvent, b: NormalizedEvent): number {
  const byStart = a.start.getTime() - b.start.getTime()
  if (byStart !== 0) return byStart

  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1

  const byEnd = a.end.getTime() - b.end.getTime()
  if (byEnd !== 0) return byEnd

  return String(a.id).localeCompare(String(b.id))
}

/** Tri stable : début, journée entière d'abord, fin, puis identifiant. */
export function sortEvents(events: NormalizedEvent[]): NormalizedEvent[] {
  return [...events].sort(sortNormalized)
}

/**
 * Valide, complète et trie des événements.
 *
 * Les entrées douteuses ne sont pas silencieusement perdues : elles sont
 * corrigées quand c'est sans ambiguïté (fin absente, fin avant début) et
 * signalées dans `issues`. Un `start` inexploitable est écarté.
 */
export function normalizeEvents(
  inputs: EventInput[],
  { defaultDurationMinutes = 60 }: NormalizeOptions = {}
): NormalizeResult {
  const issues: NormalizeIssue[] = []
  const events: NormalizedEvent[] = []
  const seen = new Set<string>()

  inputs.forEach((input, index) => {
    const id = input?.id

    if (id === undefined || id === null) {
      issues.push({ index, reason: 'missing-id' })
      return
    }

    const key = String(id)

    if (seen.has(key)) {
      issues.push({ index, id, reason: 'duplicate-id' })
      return
    }

    seen.add(key)

    const start = parseDateInput(input?.start)

    if (!start) {
      issues.push({ index, id, reason: 'invalid-start' })
      return
    }

    const allDay = input.allDay === true
    const startDate = allDay ? startOfDay(start) : start

    let end: Date | null = null

    if (input.end !== undefined) {
      end = parseDateInput(input.end)

      if (!end) {
        issues.push({ index, id, reason: 'invalid-end' })
      }
    }

    if (allDay) {
      const lastDay = end ? startOfDay(end) : startOfDay(startDate)

      end = new Date(lastDay.getTime() + 24 * 60 * 60 * 1000 - 1)
    } else if (!end) {
      end = new Date(startDate.getTime() + defaultDurationMinutes * 60 * 1000)
    }

    if (end.getTime() <= startDate.getTime()) {
      issues.push({ index, id, reason: 'end-before-start' })
      end = new Date(startDate.getTime() + defaultDurationMinutes * 60 * 1000)
    }

    events.push({
      id,
      title: input.title ?? '',
      start: startDate,
      end,
      allDay,
      color: input.color,
      groupLabel: input.groupLabel,
      user: input.user,
      attendees: Array.isArray(input.attendees)
        ? input.attendees.filter(attendee => Boolean(attendee?.name?.trim()))
        : [],
      meta: input.meta ?? {},
      source: input
    })
  })

  return { events: sortEvents(events), issues }
}
