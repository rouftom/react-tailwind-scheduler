import { describe, expect, test } from 'bun:test'

import { buildAgenda } from '../agenda'
import { normalizeEvents } from '../normalize'
import type { EventInput } from '../types'

const monday = new Date(2026, 11, 14)
const tuesday = new Date(2026, 11, 15)

const events = normalizeEvents([
  {
    id: 'late',
    title: 'Fin de journée',
    start: '2026-12-15T17:00:00',
    end: '2026-12-15T18:00:00'
  },
  {
    id: 'early',
    title: 'Petit-déjeuner',
    start: '2026-12-15T08:30:00',
    end: '2026-12-15T09:00:00'
  },
  { id: 'off', title: 'Férié', start: '2026-12-15', allDay: true },
  {
    id: 'night',
    title: 'Astreinte',
    start: '2026-12-13T22:00:00',
    end: '2026-12-14T06:00:00'
  },
  {
    id: 'multi',
    title: 'Séminaire',
    start: '2026-12-16',
    end: '2026-12-18',
    allDay: true
  }
] satisfies EventInput[]).events

const ids = (list: { id: string | number }[]) => list.map(event => String(event.id))

describe('buildAgenda', () => {
  test('groupe par jour et trie la journée entière avant les horaires', () => {
    const agenda = buildAgenda(events, monday, { days: 2, includeEmptyDays: true })

    expect(agenda).toHaveLength(2)
    expect(agenda[0].key).toBe('2026-12-14')
    expect(agenda[1].key).toBe('2026-12-15')
    expect(ids(agenda[1].allDay)).toEqual(['off'])
    expect(ids(agenda[1].timed)).toEqual(['early', 'late'])
  })

  test('un événement commencé la veille apparaît le premier jour affiché', () => {
    const agenda = buildAgenda(events, monday, { days: 2, includeEmptyDays: true })

    expect(ids(agenda[0].timed)).toEqual(['night'])
  })

  test('un événement multi-jours n’apparaît qu’une fois, sur son jour de début', () => {
    const agenda = buildAgenda(events, monday, { days: 7, includeEmptyDays: true })

    const occurrences = agenda.filter(day =>
      day.allDay.some(event => String(event.id) === 'multi')
    )

    expect(occurrences).toHaveLength(1)
    expect(occurrences[0].key).toBe('2026-12-16')
  })

  test('masque les jours vides par défaut', () => {
    const agenda = buildAgenda(events, tuesday, { days: 7 })

    // Le 16 accueille le séminaire, le 17 et le 18 restent vides.
    expect(agenda.map(day => day.key)).toEqual(['2026-12-15', '2026-12-16'])
  })

  test('ne garde que la fenêtre demandée', () => {
    const agenda = buildAgenda(events, tuesday, { days: 2, includeEmptyDays: true })

    expect(agenda.map(day => day.key)).toEqual(['2026-12-15', '2026-12-16'])
  })

  test('la fenêtre démarre à minuit, même depuis une heure tardive', () => {
    const agenda = buildAgenda(events, new Date(2026, 11, 15, 23, 30), {
      days: 1,
      includeEmptyDays: true
    })

    expect(agenda[0].key).toBe('2026-12-15')
    expect(ids(agenda[0].timed)).toEqual(['early', 'late'])
  })

  test('un événement terminé avant la fenêtre est écarté', () => {
    const agenda = buildAgenda(events, tuesday, {
      days: 1,
      includeEmptyDays: true
    })

    expect(ids(agenda[0].timed)).not.toContain('night')
  })

  test('un span absurde reste au moins un jour', () => {
    expect(buildAgenda(events, monday, { days: 0, includeEmptyDays: true })).toHaveLength(1)
  })

  test('aucun événement : liste vide sans jours vides', () => {
    expect(buildAgenda([], monday)).toEqual([])
  })
})
