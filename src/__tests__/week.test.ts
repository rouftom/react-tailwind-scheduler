import { describe, expect, test } from 'bun:test'

import { toDateKey } from '@rouftomb/core'

import { normalizeEvents } from '../normalize'
import {
  buildWeekLayout,
  currentTimeOffset,
  getHourTicks,
  getWeekDays,
  resolveHourRange
} from '../week'

const wednesday = new Date(2026, 11, 16)

const normalize = (inputs: Parameters<typeof normalizeEvents>[0]) =>
  normalizeEvents(inputs).events

describe('getWeekDays', () => {
  test('semaine du lundi au dimanche', () => {
    expect(getWeekDays(wednesday).map(toDateKey)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20'
    ])
  })

  test('démarre le dimanche si demandé', () => {
    expect(getWeekDays(wednesday, 7, 0)[0]).toEqual(new Date(2026, 11, 13))
  })

  test('days = 1 isole le jour', () => {
    expect(getWeekDays(wednesday, 1).map(toDateKey)).toEqual(['2026-12-16'])
  })
})

describe('resolveHourRange', () => {
  test('borne la plage', () => {
    expect(resolveHourRange(-3, 30)).toEqual({ startHour: 0, endHour: 24 })
    expect(resolveHourRange(8, 8)).toEqual({ startHour: 8, endHour: 9 })
    expect(resolveHourRange(7.9, 19.2)).toEqual({ startHour: 7, endHour: 19 })
  })

  test('getHourTicks inclut la borne de fin', () => {
    expect(getHourTicks(8, 11)).toEqual([8, 9, 10, 11])
    expect(getHourTicks()).toHaveLength(25)
  })
})

describe('buildWeekLayout', () => {
  test('répartit les événements sur les bons jours', () => {
    const layout = buildWeekLayout(
      normalize([
        { id: 'a', title: 'Lundi', start: '2026-12-14T09:00:00' },
        { id: 'b', title: 'Mercredi', start: '2026-12-16T09:00:00' }
      ]),
      wednesday
    )

    expect(layout).toHaveLength(7)
    expect(layout[0].timed.map(item => item.event.id)).toEqual(['a'])
    expect(layout[2].timed.map(item => item.event.id)).toEqual(['b'])
    expect(layout[1].timed).toEqual([])
  })

  test('rogne un événement de nuit sur les deux jours', () => {
    const layout = buildWeekLayout(
      normalize([
        {
          id: 'nuit',
          title: 'Astreinte',
          start: '2026-12-16T22:00:00',
          end: '2026-12-17T02:00:00'
        }
      ]),
      wednesday
    )

    const [first] = layout[2].timed
    const [second] = layout[3].timed

    expect(first.startMinutes).toBe(22 * 60)
    expect(first.endMinutes).toBe(24 * 60)
    expect(second.startMinutes).toBe(0)
    expect(second.endMinutes).toBe(2 * 60)
    // Les callbacks reçoivent l'événement d'origine, pas le segment rogné.
    expect(first.event.end.getDate()).toBe(17)
  })

  test('rogne aussi sur la plage horaire visible', () => {
    const layout = buildWeekLayout(
      normalize([
        {
          id: 'matin',
          title: 'Tôt',
          start: '2026-12-16T07:00:00',
          end: '2026-12-16T09:30:00'
        }
      ]),
      wednesday,
      { startHour: 8, endHour: 18 }
    )

    expect(layout[2].timed[0].startMinutes).toBe(0)
    expect(layout[2].timed[0].endMinutes).toBe(90)
  })

  test('ignore un événement hors plage', () => {
    const layout = buildWeekLayout(
      normalize([
        {
          id: 'nuit',
          title: 'Trop tard',
          start: '2026-12-16T21:00:00',
          end: '2026-12-16T23:00:00'
        }
      ]),
      wednesday,
      { startHour: 8, endHour: 18 }
    )

    expect(layout[2].timed).toEqual([])
  })

  test('sépare les événements journée entière', () => {
    const layout = buildWeekLayout(
      normalize([
        { id: 'off', title: 'Férié', start: '2026-12-16', allDay: true },
        { id: 'a', title: 'Réunion', start: '2026-12-16T09:00:00' }
      ]),
      wednesday
    )

    expect(layout[2].allDay.map(event => event.id)).toEqual(['off'])
    expect(layout[2].timed.map(item => item.event.id)).toEqual(['a'])
  })

  test('partage la largeur des événements simultanés', () => {
    const layout = buildWeekLayout(
      normalize([
        { id: 'a', title: 'A', start: '2026-12-16T09:00:00', end: '2026-12-16T11:00:00' },
        { id: 'b', title: 'B', start: '2026-12-16T09:30:00', end: '2026-12-16T10:30:00' }
      ]),
      wednesday
    )

    expect(
      layout[2].timed.map(({ event, column, columns }) => ({
        id: event.id,
        column,
        columns
      }))
    ).toEqual([
      { id: 'a', column: 0, columns: 2 },
      { id: 'b', column: 1, columns: 2 }
    ])
  })
})

describe('currentTimeOffset', () => {
  test('place la ligne à la minute courante', () => {
    // 9 h 30 avec des heures de 44 px : 9,5 h depuis le haut de la grille.
    expect(
      currentTimeOffset(new Date(2026, 11, 16, 9, 30), { hourHeight: 44 })
    ).toBe(418)
    // Une grille qui démarre à 8 h décale la ligne de 8 h.
    expect(
      currentTimeOffset(new Date(2026, 11, 16, 9, 30), {
        startHour: 8,
        hourHeight: 40
      })
    ).toBe(60)
  })

  test('compte les secondes', () => {
    expect(
      currentTimeOffset(new Date(2026, 11, 16, 0, 0, 30), { hourHeight: 60 })
    ).toBe(0.5)
  })

  test('renvoie null hors de la plage affichée', () => {
    expect(
      currentTimeOffset(new Date(2026, 11, 16, 7, 59), { startHour: 8 })
    ).toBeNull()
    expect(
      currentTimeOffset(new Date(2026, 11, 16, 18, 0), { endHour: 18 })
    ).toBeNull()
  })
})
