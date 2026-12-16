import { describe, expect, test } from 'bun:test'

import { normalizeEvents, parseDateInput } from '../normalize'

describe('parseDateInput', () => {
  test('copie une Date sans la muter', () => {
    const input = new Date(2026, 11, 15, 10, 0)
    const parsed = parseDateInput(input)

    expect(parsed).not.toBe(input)
    expect(parsed?.getTime()).toBe(input.getTime())
  })

  test('yyyy-MM-dd donne minuit local, pas UTC', () => {
    const parsed = parseDateInput('2026-12-15')

    expect(parsed?.getFullYear()).toBe(2026)
    expect(parsed?.getMonth()).toBe(11)
    expect(parsed?.getDate()).toBe(15)
    expect(parsed?.getHours()).toBe(0)
  })

  test('accepte l’ISO et rejette une heure seule ou du bruit', () => {
    expect(parseDateInput('2026-12-15T08:30:00')?.getHours()).toBe(8)
    expect(parseDateInput('08:15')).toBeNull()
    expect(parseDateInput('pas une date')).toBeNull()
    expect(parseDateInput(new Date('nope'))).toBeNull()
  })
})

describe('normalizeEvents', () => {
  const day = '2026-12-15'

  test('conserve les participants valides et ignore ceux sans nom', () => {
    const { events } = normalizeEvents([
      {
        id: 1,
        title: 'A',
        start: `${day}T09:00:00`,
        attendees: [{ name: 'Shaun Murphy' }, { name: '  ' }, {} as never]
      }
    ])

    expect(events[0].attendees).toEqual([{ name: 'Shaun Murphy' }])
  })

  test('sans participants, le tableau est vide plutôt qu’indéfini', () => {
    const { events } = normalizeEvents([
      { id: 1, title: 'A', start: `${day}T09:00:00` }
    ])

    expect(events[0].attendees).toEqual([])
  })

  test('complète la fin absente avec la durée par défaut', () => {
    const { events, issues } = normalizeEvents(
      [{ id: 1, title: 'A', start: `${day}T09:00:00` }],
      { defaultDurationMinutes: 90 }
    )

    expect(issues).toEqual([])
    expect(events[0].end.getTime() - events[0].start.getTime()).toBe(
      90 * 60 * 1000
    )
  })

  test('signale une fin illisible et retombe sur la durée par défaut', () => {
    const { events, issues } = normalizeEvents([
      { id: 1, title: 'A', start: day, end: 'pas une date' }
    ])

    expect(issues).toEqual([{ index: 0, id: 1, reason: 'invalid-end' }])
    expect(events[0].end.getTime() - events[0].start.getTime()).toBe(
      60 * 60 * 1000
    )
  })

  test('répare une fin antérieure au début', () => {
    const { events, issues } = normalizeEvents([
      { id: 1, title: 'A', start: `${day}T10:00:00`, end: `${day}T09:00:00` }
    ])

    expect(issues).toEqual([{ index: 0, id: 1, reason: 'end-before-start' }])
    expect(events[0].end.getHours()).toBe(11)
  })

  test('écarte les entrées sans id, en double ou sans début exploitable', () => {
    const { events, issues } = normalizeEvents([
      { id: 'a', title: 'ok', start: day },
      { title: 'sans id', start: day } as never,
      { id: 'a', title: 'doublon', start: day },
      { id: 'b', title: 'date nulle', start: 'nope' }
    ])

    expect(events.map(event => event.id)).toEqual(['a'])
    expect(issues).toEqual([
      { index: 1, reason: 'missing-id' },
      { index: 2, id: 'a', reason: 'duplicate-id' },
      { index: 3, id: 'b', reason: 'invalid-start' }
    ])
  })

  test('journée entière : minuit → 23:59:59.999, ignoré l’heure', () => {
    const { events } = normalizeEvents([
      { id: 1, title: 'Off', start: `${day}T15:00:00`, allDay: true }
    ])

    expect(events[0].start.getHours()).toBe(0)
    expect(events[0].end.getHours()).toBe(23)
    expect(events[0].end.getMinutes()).toBe(59)
    expect(events[0].end.getSeconds()).toBe(59)
  })

  test('trie par début puis par identifiant', () => {
    const { events } = normalizeEvents([
      { id: 'b', title: 'B', start: `${day}T11:00:00` },
      { id: 'a', title: 'A', start: `${day}T09:00:00` },
      { id: 'c', title: 'C', start: `${day}T09:00:00` }
    ])

    expect(events.map(event => event.id)).toEqual(['a', 'c', 'b'])
  })
})
