import { describe, expect, test } from 'bun:test'

import { normalizeEvents } from '../normalize'
import {
  eventMatchesQuery,
  filterEvents,
  foldForSearch,
  getEventSearchText
} from '../search'

const events = normalizeEvents([
  {
    id: 1,
    title: 'Médecin de famille',
    start: '2026-12-15T09:00:00',
    groupLabel: 'Dr Murphy'
  },
  {
    id: 2,
    title: 'Dîner',
    start: '2026-12-15T19:00:00',
    user: 'Zoé Lefèvre'
  },
  { id: 3, title: 'Réunion', start: '2026-12-16T10:00:00' }
]).events

describe('foldForSearch', () => {
  test('supprime accents et casse', () => {
    expect(foldForSearch('Élève ÉCOLE')).toBe('eleve ecole')
    expect(foldForSearch('ß')).toBe('ß')
  })
})

describe('getEventSearchText', () => {
  test('indexe titre, regroupement et personne', () => {
    expect(getEventSearchText(events[0])).toBe('Médecin de famille Dr Murphy')
    expect(getEventSearchText(events[2])).toBe('Réunion')
  })
})

describe('eventMatchesQuery', () => {
  test('ignore les accents et la casse', () => {
    expect(eventMatchesQuery(events[0], 'medecin')).toBe(true)
    expect(eventMatchesQuery(events[0], 'MÉDECIN')).toBe(true)
    expect(eventMatchesQuery(events[1], 'lefevre')).toBe(true)
  })

  test('cherche aussi dans le regroupement et la personne', () => {
    expect(eventMatchesQuery(events[0], 'murphy')).toBe(true)
    expect(eventMatchesQuery(events[1], 'zoe')).toBe(true)
  })

  test('une requête vide correspond à tout', () => {
    expect(eventMatchesQuery(events[2], '')).toBe(true)
    expect(eventMatchesQuery(events[2], '   ')).toBe(true)
  })

  test('ne correspond pas au-delà des champs indexés', () => {
    expect(eventMatchesQuery(events[2], '2026')).toBe(false)
    expect(eventMatchesQuery(events[2], 'diner')).toBe(false)
  })
})

describe('filterEvents', () => {
  test('filtre sur la requête', () => {
    expect(filterEvents(events, 'diner').map(event => event.id)).toEqual([2])
    expect(filterEvents(events, 'dr').map(event => event.id)).toEqual([1])
    expect(filterEvents(events, 'zzz')).toEqual([])
  })

  test('renvoie le même tableau quand la requête est vide', () => {
    expect(filterEvents(events, '')).toBe(events)
    expect(filterEvents(events, '  ')).toBe(events)
  })
})
