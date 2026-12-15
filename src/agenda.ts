import { addDays, startOfDay, toDateKey } from '@rouftomb/core'

import type { NormalizedEvent } from './types'

export interface AgendaDay {
  day: Date
  key: string
  allDay: NormalizedEvent[]
  timed: NormalizedEvent[]
}

export interface AgendaOptions {
  /** Nombre de jours affichés à partir de `date`. Défaut : 7. */
  days?: number
  /** Garder les jours sans événement (défaut : `false`). */
  includeEmptyDays?: boolean
}

function dayOffset(day: Date, from: Date): number {
  const MS_PER_DAY = 24 * 60 * 60 * 1000

  return Math.round(
    (startOfDay(day).getTime() - startOfDay(from).getTime()) / MS_PER_DAY
  )
}

/**
 * Liste chronologique sur `days` jours à partir de `date`.
 *
 * Un événement est rattaché au **premier** jour de la fenêtre qu'il touche :
 * une astreinte commencée la veille apparaît sur le premier jour affiché, un
 * événement de plusieurs jours seulement sur son jour de début. Un événement
 * « journée entière » passe avant les événements horaires du même jour.
 */
export function buildAgenda(
  events: NormalizedEvent[],
  date: Date,
  { days = 7, includeEmptyDays = false }: AgendaOptions = {}
): AgendaDay[] {
  const start = startOfDay(date)
  const span = Math.max(1, Math.trunc(days))
  const buckets = Array.from({ length: span }, (_, index) => {
    const day = addDays(start, index)

    return {
      day,
      key: toDateKey(day),
      allDay: [] as NormalizedEvent[],
      timed: [] as NormalizedEvent[]
    }
  })

  for (const event of events) {
    const startIndex = Math.max(0, dayOffset(event.start, start))
    const endIndex = Math.min(span - 1, dayOffset(event.end, start))

    if (endIndex < 0 || startIndex > span - 1) continue
    if (event.end.getTime() <= start.getTime()) continue

    const bucket = buckets[startIndex]

    if (event.allDay) bucket.allDay.push(event)
    else bucket.timed.push(event)
  }

  const byStart = (a: NormalizedEvent, b: NormalizedEvent) =>
    a.start.getTime() - b.start.getTime() || a.title.localeCompare(b.title)

  const result = buckets.map(bucket => ({
    ...bucket,
    allDay: [...bucket.allDay].sort(byStart),
    timed: [...bucket.timed].sort(byStart)
  }))

  return includeEmptyDays
    ? result
    : result.filter(bucket => bucket.allDay.length + bucket.timed.length > 0)
}
