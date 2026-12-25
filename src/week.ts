import { addDays, startOfDay, startOfWeek, toDateKey } from '@rouftomb/core'
import type { WeekStartsOn } from '@rouftomb/core'

import { layoutOverlaps } from './layout'
import type { NormalizedEvent } from './types'

const MINUTES_PER_DAY = 24 * 60

export interface WeekLayoutOptions {
  /** 7 (semaine) ou 1 (jour). */
  days?: 1 | 7
  weekStartsOn?: WeekStartsOn
  /** Première heure affichée (0 à 23). Défaut : 0. */
  startHour?: number
  /** Dernière heure affichée (1 à 24, exclue). Défaut : 24. */
  endHour?: number
}

export interface TimedPosition {
  /** Événement **d'origine** (non rogné), pour les callbacks. */
  event: NormalizedEvent
  column: number
  columns: number
  /** Minutes depuis le haut de la grille (`startHour`). */
  startMinutes: number
  endMinutes: number
}

export interface DayColumn {
  day: Date
  /** `yyyy-MM-dd` */
  key: string
  allDay: NormalizedEvent[]
  timed: TimedPosition[]
}

/** Bornes valides de la grille : `startHour` dans 0-23, `endHour` dans 1-24. */
export function resolveHourRange(
  startHour = 0,
  endHour = 24
): { startHour: number; endHour: number } {
  const start = Math.min(Math.max(Math.trunc(startHour), 0), 23)
  const end = Math.min(Math.max(Math.trunc(endHour), start + 1), 24)

  return { startHour: start, endHour: end }
}

/** Jours affichés par la vue semaine (7) ou jour (1). */
export function getWeekDays(
  date: Date,
  days: 1 | 7 = 7,
  weekStartsOn: WeekStartsOn = 1
): Date[] {
  if (days === 1) return [startOfDay(date)]

  const first = startOfWeek(date, weekStartsOn)

  return Array.from({ length: 7 }, (_, index) => addDays(first, index))
}

/**
 * Calcule la grille horaire d'une semaine (ou d'un jour).
 *
 * Chaque événement est **rogné** sur le jour affiché et sur la plage horaire
 * visible : un événement de 22 h à 2 h occupe 22 h → minuit le premier jour, puis
 * minuit → 2 h le lendemain. Le layout des chevauchements travaille sur ces
 * segments rognés - sans quoi un événement de nuit bloquerait toute la journée
 * suivante.
 */
export function buildWeekLayout(
  events: NormalizedEvent[],
  date: Date,
  options: WeekLayoutOptions = {}
): DayColumn[] {
  const { days = 7, weekStartsOn = 1 } = options
  const { startHour, endHour } = resolveHourRange(
    options.startHour,
    options.endHour
  )

  return getWeekDays(date, days, weekStartsOn).map(day => {
    const key = toDateKey(day)
    const dayStart = startOfDay(day)
    const gridStart = dayStart.getTime() + startHour * 60 * 60 * 1000
    const gridEnd = dayStart.getTime() + endHour * 60 * 60 * 1000
    const dayEnd = dayStart.getTime() + MINUTES_PER_DAY * 60 * 1000

    const onDay = events.filter(
      event =>
        event.start.getTime() < dayEnd && event.end.getTime() > dayStart.getTime()
    )

    const allDay = onDay.filter(event => event.allDay)
    const originals = new Map<NormalizedEvent, NormalizedEvent>()
    const clipped: NormalizedEvent[] = []

    for (const event of onDay) {
      if (event.allDay) continue

      const start = Math.max(event.start.getTime(), gridStart)
      const end = Math.min(event.end.getTime(), gridEnd, dayEnd)

      if (end <= start) continue

      // Clone rogné pour le layout ; l'original est conservé pour les clics.
      const segment: NormalizedEvent = {
        ...event,
        start: new Date(start),
        end: new Date(end)
      }

      originals.set(segment, event)
      clipped.push(segment)
    }

    const timed = layoutOverlaps(clipped, { includeAllDay: false }).map(
      ({ event, column, columns }) => {
        const original = originals.get(event) ?? event

        return {
          event: original,
          column,
          columns,
          startMinutes: (event.start.getTime() - gridStart) / (60 * 1000),
          endMinutes: (event.end.getTime() - gridStart) / (60 * 1000)
        }
      }
    )

    return { day, key, allDay, timed }
  })
}

/**
 * Décalage vertical (en pixels) de la ligne de l'heure courante.
 *
 * `null` quand l'instant courant tombe hors de la plage affichée : la ligne
 * n'aurait pas de place dans la grille. Les secondes comptent, sans quoi la
 * ligne sauterait d'une minute à l'autre.
 */
export function currentTimeOffset(
  now: Date,
  options: { startHour?: number; endHour?: number; hourHeight?: number } = {}
): number | null {
  const { startHour, endHour } = resolveHourRange(
    options.startHour,
    options.endHour
  )
  const hourHeight = options.hourHeight ?? 44
  const minutes =
    now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60
  const from = startHour * 60
  const to = endHour * 60

  if (minutes < from || minutes >= to) return null

  return ((minutes - from) / 60) * hourHeight
}

/** Étiquettes d'heures (`8`, `9`, …) pour la gouttière. */
export function getHourTicks(startHour = 0, endHour = 24): number[] {
  const range = resolveHourRange(startHour, endHour)

  return Array.from(
    { length: range.endHour - range.startHour + 1 },
    (_, index) => range.startHour + index
  )
}
