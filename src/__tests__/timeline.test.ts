import { describe, expect, test } from 'bun:test'

import { normalizeEvents } from '../normalize'
import {
  buildTimelineLayout,
  getEventGroup,
  getTimelineDays
} from '../timeline'

const wednesday = new Date(2026, 11, 16)
const monday = new Date(2026, 11, 14)

const normalize = (inputs: Parameters<typeof normalizeEvents>[0]) =>
  normalizeEvents(inputs).events

const dayRatio = (days: number, hours = 0) => (days + hours / 24) / 7

describe('getEventGroup', () => {
  test('groupLabel prime sur user, sinon non assigné', () => {
    const [withLabel, withUser, bare] = normalize([
      {
        id: 1,
        title: 'A',
        start: '2026-12-14T09:00:00',
        groupLabel: 'Dr Murphy',
        user: 'Quelqu’un'
      },
      { id: 2, title: 'B', start: '2026-12-14T10:00:00', user: 'Dr Diallo' },
      { id: 3, title: 'C', start: '2026-12-14T11:00:00' }
    ])

    expect(getEventGroup(withLabel)).toBe('Dr Murphy')
    expect(getEventGroup(withUser)).toBe('Dr Diallo')
    expect(getEventGroup(bare)).toBe('')
  })
})

describe('buildTimelineLayout', () => {
  test('reporte les événements en ratios sur la semaine', () => {
    const [row] = buildTimelineLayout(
      normalize([
        {
          id: 'a',
          title: 'Semaine complète',
          start: '2026-12-14T00:00:00',
          end: '2026-12-20T23:59:00'
        }
      ]),
      wednesday
    )

    expect(row.items[0].startRatio).toBe(0)
    expect(row.items[0].endRatio).toBeCloseTo(1, 3)
  })

  test('positionne un événement de nuit en une seule barre', () => {
    const [row] = buildTimelineLayout(
      normalize([
        {
          id: 'nuit',
          title: 'Astreinte',
          start: '2026-12-15T22:00:00',
          end: '2026-12-16T02:00:00'
        }
      ]),
      wednesday
    )

    expect(row.items).toHaveLength(1)
    expect(row.items[0].startRatio).toBeCloseTo(dayRatio(1, 22), 5)
    expect(row.items[0].endRatio).toBeCloseTo(dayRatio(2, 2), 5)
  })

  test('rogne les événements qui débordent de la semaine', () => {
    const [row] = buildTimelineLayout(
      normalize([
        {
          id: 'debord',
          title: 'Déborde',
          start: '2026-12-13T20:00:00',
          end: '2026-12-14T01:00:00'
        }
      ]),
      wednesday
    )

    expect(row.items[0].startRatio).toBe(0)
    expect(row.items[0].endRatio).toBeCloseTo(dayRatio(0, 1), 5)
  })

  test('une journée entière couvre des jours complets', () => {
    const [row] = buildTimelineLayout(
      normalize([
        { id: 'off', title: 'Férié', start: '2026-12-16', allDay: true }
      ]),
      wednesday
    )

    expect(row.items[0].startRatio).toBeCloseTo(dayRatio(2), 5)
    expect(row.items[0].endRatio).toBeCloseTo(dayRatio(3), 5)
  })

  test('répartit les recouvrements d’un groupe en couloirs', () => {
    const [row] = buildTimelineLayout(
      normalize([
        {
          id: 'a',
          title: 'A',
          start: '2026-12-15T09:00:00',
          end: '2026-12-15T11:00:00',
          groupLabel: 'Dr Murphy'
        },
        {
          id: 'b',
          title: 'B',
          start: '2026-12-15T10:00:00',
          end: '2026-12-15T12:00:00',
          groupLabel: 'Dr Murphy'
        },
        {
          id: 'c',
          title: 'C',
          start: '2026-12-16T09:00:00',
          end: '2026-12-16T10:00:00',
          groupLabel: 'Dr Murphy'
        }
      ]),
      wednesday
    )

    expect(row.lanes).toBe(2)
    expect(row.items.map(item => [item.event.id, item.lane])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 0]
    ])
  })

  test('groupe par ressource et place les non assignés en dernier', () => {
    const rows = buildTimelineLayout(
      normalize([
        { id: 1, title: 'A', start: '2026-12-15T09:00:00', groupLabel: 'Zoé' },
        { id: 2, title: 'B', start: '2026-12-15T09:00:00', groupLabel: 'Ana' },
        { id: 3, title: 'C', start: '2026-12-15T09:00:00' }
      ]),
      wednesday
    )

    expect(rows.map(row => row.group)).toEqual(['Ana', 'Zoé', ''])
    expect(rows.map(row => row.lanes)).toEqual([1, 1, 1])
  })

  test('ignore les événements hors semaine et renvoie [] sans données', () => {
    expect(buildTimelineLayout([], wednesday)).toEqual([])
    expect(
      buildTimelineLayout(
        normalize([
          {
            id: 'loin',
            title: 'Loin',
            start: '2027-03-01T09:00:00',
            end: '2027-03-01T10:00:00'
          }
        ]),
        wednesday
      )
    ).toEqual([])
  })
})

describe('getTimelineDays', () => {
  test('sept jours à partir de lundi', () => {
    expect(getTimelineDays(wednesday).map(({ key }) => key)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20'
    ])
    expect(getTimelineDays(monday)[0].day.getDay()).toBe(1)
  })
})
