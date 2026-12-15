import { describe, expect, test } from 'bun:test'

import { toDateKey } from '@rouftomb/core'

import { getEventDays, groupEventsByDay, layoutOverlaps } from '../layout'
import { normalizeEvents } from '../normalize'
import type { NormalizedEvent } from '../types'

const day = '2026-12-15'

const normalize = (
  events: { id: string; start: string; end?: string; allDay?: boolean }[]
): NormalizedEvent[] =>
  normalizeEvents(
    events.map(event => ({
      id: event.id,
      title: event.id,
      start: `${day}T${event.start}:00`,
      end: event.end ? `${day}T${event.end}:00` : undefined,
      allDay: event.allDay
    }))
  ).events

const asMap = (positioned: ReturnType<typeof layoutOverlaps>) =>
  Object.fromEntries(
    positioned.map(({ event, column, columns }) => [
      event.id,
      { column, columns }
    ])
  )

describe('layoutOverlaps', () => {
  test('des événements disjoints occupent toute la largeur', () => {
    const positioned = layoutOverlaps(
      normalize([
        { id: 'a', start: '09:00', end: '10:00' },
        { id: 'b', start: '10:00', end: '11:00' }
      ])
    )

    expect(asMap(positioned)).toEqual({
      a: { column: 0, columns: 1 },
      b: { column: 0, columns: 1 }
    })
  })

  test('deux événements simultanés se partagent la largeur', () => {
    const positioned = layoutOverlaps(
      normalize([
        { id: 'a', start: '09:00', end: '11:00' },
        { id: 'b', start: '09:30', end: '10:30' }
      ])
    )

    expect(asMap(positioned)).toEqual({
      a: { column: 0, columns: 2 },
      b: { column: 1, columns: 2 }
    })
  })

  test('une grappe transitive garde deux colonnes et réutilise la première', () => {
    const positioned = layoutOverlaps(
      normalize([
        { id: 'a', start: '09:00', end: '10:00' },
        { id: 'b', start: '09:30', end: '12:00' },
        { id: 'c', start: '10:30', end: '11:00' }
      ])
    )

    expect(asMap(positioned)).toEqual({
      a: { column: 0, columns: 2 },
      b: { column: 1, columns: 2 },
      c: { column: 0, columns: 2 }
    })
  })

  test('les événements d’une grappe suivante repartent en pleine largeur', () => {
    const positioned = layoutOverlaps(
      normalize([
        { id: 'a', start: '09:00', end: '10:00' },
        { id: 'b', start: '09:30', end: '10:30' },
        { id: 'c', start: '11:00', end: '12:00' }
      ])
    )

    expect(asMap(positioned)).toEqual({
      a: { column: 0, columns: 2 },
      b: { column: 1, columns: 2 },
      c: { column: 0, columns: 1 }
    })
  })

  test('un événement long ne bloque pas les suivants', () => {
    const positioned = layoutOverlaps(
      normalize([
        { id: 'long', start: '08:00', end: '18:00' },
        { id: 'court-1', start: '09:00', end: '10:00' },
        { id: 'court-2', start: '11:00', end: '12:00' }
      ])
    )

    expect(asMap(positioned)).toEqual({
      long: { column: 0, columns: 2 },
      'court-1': { column: 1, columns: 2 },
      'court-2': { column: 1, columns: 2 }
    })
  })

  test('peut ignorer les événements journée entière', () => {
    const events = normalize([
      { id: 'off', start: '00:00', allDay: true },
      { id: 'a', start: '09:00', end: '10:00' }
    ])

    expect(layoutOverlaps(events)).toHaveLength(2)
    expect(layoutOverlaps(events, { includeAllDay: false })).toHaveLength(1)
  })
})

describe('getEventDays', () => {
  test('un événement dans la journée ne couvre qu’un jour', () => {
    const [event] = normalize([{ id: 'a', start: '09:00', end: '10:00' }])

    expect(getEventDays(event).map(toDateKey)).toEqual([day])
  })

  test('un événement qui traverse minuit couvre deux jours', () => {
    const [event] = normalize([{ id: 'a', start: '22:00', end: '23:59' }])
    event.end = new Date(2026, 11, 16, 2, 0)

    expect(getEventDays(event).map(toDateKey)).toEqual([day, '2026-12-16'])
  })
})

describe('groupEventsByDay', () => {
  test('répartit les événements par jour, en découpant les nuits', () => {
    const events = normalize([
      { id: 'jour', start: '09:00', end: '10:00' },
      { id: 'nuit', start: '22:00', end: '23:59' }
    ])
    events[1].end = new Date(2026, 11, 16, 2, 0)

    const grouped = groupEventsByDay(events)

    expect(grouped.get(day)?.map(event => event.id)).toEqual(['jour', 'nuit'])
    expect(grouped.get('2026-12-16')?.map(event => event.id)).toEqual(['nuit'])
    expect(grouped.get('2026-12-17')).toBeUndefined()
  })
})
