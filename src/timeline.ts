import { addDays, startOfDay, startOfWeek, toDateKey } from '@rouftomb/core'
import type { WeekStartsOn } from '@rouftomb/core'

import type { NormalizedEvent } from './types'

/** Libellé de repli pour les événements sans `groupLabel` ni `user`. */
export const UNGROUPED = ''

export interface TimelineLayoutOptions {
  weekStartsOn?: WeekStartsOn
}

export interface TimelineItem {
  /** Événement d'origine (non rogné). */
  event: NormalizedEvent
  /** Couloir dans la ligne du groupe, pour éviter les recouvrements. */
  lane: number
  /** Position sur l'axe, de 0 (début de période) à 1 (fin). */
  startRatio: number
  endRatio: number
  /** L'événement a commencé avant la période : la barre est coupée à gauche. */
  continuesBefore: boolean
  /** L'événement se termine après la période : la barre est coupée à droite. */
  continuesAfter: boolean
}

export interface TimelineRow {
  /** `groupLabel`, `user`, ou `''` pour les événements non assignés. */
  group: string
  items: TimelineItem[]
  /** Nombre de couloirs nécessaires (≥ 1). */
  lanes: number
}

/** Clé de regroupement : `groupLabel` prime sur `user`. */
export function getEventGroup(event: NormalizedEvent): string {
  return event.groupLabel ?? event.user ?? UNGROUPED
}

interface LaneItem {
  event: NormalizedEvent
  start: number
  end: number
  continuesBefore: boolean
  continuesAfter: boolean
  lane: number
}

function assignLanes(
  items: {
    event: NormalizedEvent
    start: number
    end: number
    continuesBefore: boolean
    continuesAfter: boolean
  }[]
): LaneItem[] {
  const laneEnds: number[] = []
  const placed: LaneItem[] = []

  for (const item of items) {
    let lane = laneEnds.findIndex(end => end <= item.start)

    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(item.end)
    } else {
      laneEnds[lane] = item.end
    }

    placed.push({ ...item, lane })
  }

  return placed
}

/**
 * Dispose les événements d'une période sur une frise horizontale, groupés par
 * ressource.
 *
 * Différence avec la vue semaine : un événement de nuit reste **une seule**
 * barre continue (il n'est pas découpé à minuit), et un événement « journée
 * entière » couvre des jours complets. Les ratios renvoyés sont relatifs à la
 * période affichée, donc le rendu n'a aucune date à manipuler.
 */
export function buildTimelineLayout(
  events: NormalizedEvent[],
  date: Date,
  { weekStartsOn = 1 }: TimelineLayoutOptions = {}
): TimelineRow[] {
  const first = startOfWeek(date, weekStartsOn)
  const rangeStart = first.getTime()
  const rangeEnd = addDays(first, 7).getTime()
  const span = rangeEnd - rangeStart

  const buckets = new Map<
    string,
    {
      event: NormalizedEvent
      start: number
      end: number
      continuesBefore: boolean
      continuesAfter: boolean
    }[]
  >()

  for (const event of events) {
    const rawStart = event.allDay
      ? startOfDay(event.start).getTime()
      : event.start.getTime()
    const rawEnd = event.allDay
      ? addDays(startOfDay(event.end), 1).getTime()
      : event.end.getTime()

    const clippedStart = Math.max(rawStart, rangeStart)
    const clippedEnd = Math.min(rawEnd, rangeEnd)

    if (clippedEnd <= clippedStart) continue

    const group = getEventGroup(event)
    const bucket = buckets.get(group)

    const item = {
      event,
      start: clippedStart,
      end: clippedEnd,
      continuesBefore: rawStart < rangeStart,
      continuesAfter: rawEnd > rangeEnd
    }

    if (bucket) bucket.push(item)
    else buckets.set(group, [item])
  }

  const rows: TimelineRow[] = []

  for (const [group, items] of buckets) {
    items.sort((a, b) => a.start - b.start || b.end - a.end)

    const placed = assignLanes(items)

    rows.push({
      group,
      lanes: Math.max(1, ...placed.map(item => item.lane + 1)),
      items: placed.map(
        ({ event, start, end, lane, continuesBefore, continuesAfter }) => ({
          event,
          lane,
          startRatio: (start - rangeStart) / span,
          endRatio: (end - rangeStart) / span,
          continuesBefore,
          continuesAfter
        })
      )
    })
  }

  // Groupes triés, non assignés en dernier.
  return rows.sort((a, b) => {
    if (a.group === b.group) return 0
    if (a.group === UNGROUPED) return 1
    if (b.group === UNGROUPED) return -1

    return a.group.localeCompare(b.group)
  })
}

/** Jours affichés sur l'axe de la timeline. */
export function getTimelineDays(
  date: Date,
  weekStartsOn: WeekStartsOn = 1
): { day: Date; key: string }[] {
  const first = startOfWeek(date, weekStartsOn)

  return Array.from({ length: 7 }, (_, index) => {
    const day = addDays(first, index)

    return { day, key: toDateKey(day) }
  })
}
