import { addDays, differenceInDays, startOfDay, toDateKey } from '@rouftomb/core'

import type { NormalizedEvent, PositionedEvent } from './types'

export interface LayoutOptions {
  /** Inclure les événements « journée entière » (défaut : oui). */
  includeAllDay?: boolean
}

/**
 * Dispose les événements qui se chevauchent en colonnes.
 *
 * Algorithme : tri par début, découpage en **grappes** (un événement appartient
 * à la grappe courante tant qu'il commence avant la fin la plus tardive vue),
 * puis affectation gloutonne de la première colonne libre. `columns` est le
 * nombre de colonnes de la grappe : chaque carte occupe `1 / columns` de la
 * largeur, ce qui règle le chevauchement (issue #21) et les événements de plus
 * d'une heure (issue #5).
 */
export function layoutOverlaps(
  events: NormalizedEvent[],
  { includeAllDay = true }: LayoutOptions = {}
): PositionedEvent[] {
  const considered = includeAllDay
    ? events
    : events.filter(event => !event.allDay)

  const sorted = [...considered].sort((a, b) => {
    const byStart = a.start.getTime() - b.start.getTime()
    if (byStart !== 0) return byStart

    const byEnd = b.end.getTime() - a.end.getTime()

    if (byEnd !== 0) return byEnd

    return String(a.id).localeCompare(String(b.id))
  })

  const positioned: PositionedEvent[] = []
  let cluster: NormalizedEvent[] = []
  let clusterEnd = Number.NEGATIVE_INFINITY

  const flush = () => {
    if (cluster.length === 0) return

    const columnEnds: number[] = []
    const assignment = new Map<NormalizedEvent, number>()

    for (const event of cluster) {
      const startTime = event.start.getTime()
      let column = columnEnds.findIndex(end => end <= startTime)

      if (column === -1) {
        column = columnEnds.length
        columnEnds.push(event.end.getTime())
      } else {
        columnEnds[column] = event.end.getTime()
      }

      assignment.set(event, column)
    }

    const columns = columnEnds.length

    for (const event of cluster) {
      positioned.push({
        event,
        column: assignment.get(event) ?? 0,
        columns
      })
    }

    cluster = []
    clusterEnd = Number.NEGATIVE_INFINITY
  }

  for (const event of sorted) {
    if (cluster.length > 0 && event.start.getTime() >= clusterEnd) {
      flush()
    }

    cluster.push(event)
    clusterEnd = Math.max(clusterEnd, event.end.getTime())
  }

  flush()

  return positioned
}

const MAX_SPLIT_DAYS = 366

/**
 * Jours couverts par un événement (bornes incluses), en `Date` à minuit.
 *
 * Un événement « journée entière » qui finit à 23:59:59.999 compte pour un seul
 * jour ; un événement de 22 h à 2 h le lendemain compte pour deux.
 */
export function getEventDays(event: NormalizedEvent): Date[] {
  const first = startOfDay(event.start)
  const last = startOfDay(event.end)
  const span = Math.min(
    Math.max(differenceInDays(first, last), 0),
    MAX_SPLIT_DAYS
  )

  return Array.from({ length: span + 1 }, (_, index) => addDays(first, index))
}

/**
 * Indexe les événements par jour (`yyyy-MM-dd`), en découpant ceux qui
 * traversent minuit.
 *
 * Sert aux vues semaine/jour, qui itèrent par colonne de jour.
 */
export function groupEventsByDay(
  events: NormalizedEvent[]
): Map<string, NormalizedEvent[]> {
  const byDay = new Map<string, NormalizedEvent[]>()

  for (const event of events) {
    for (const day of getEventDays(event)) {
      const key = toDateKey(day)
      const bucket = byDay.get(key)

      if (bucket) {
        bucket.push(event)
      } else {
        byDay.set(key, [event])
      }
    }
  }

  return byDay
}
