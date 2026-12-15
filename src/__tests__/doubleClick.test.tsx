import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { MonthView } from '../components/MonthView'
import { TimelineView } from '../components/TimelineView'
import { WeekView } from '../components/WeekView'
import { normalizeEvents } from '../normalize'
import type { EventInput } from '../types'

afterEach(cleanup)

const wednesday = new Date(2026, 11, 16)

const events = normalizeEvents([
  {
    id: 'a',
    title: 'Consultation',
    start: '2026-12-16T09:00:00',
    end: '2026-12-16T10:00:00',
    groupLabel: 'Dr Murphy'
  },
  { id: 'off', title: 'Férié', start: '2026-12-16', allDay: true }
] satisfies EventInput[]).events

describe('double-clic sur un événement', () => {
  test('vue mois', () => {
    const doubles: string[] = []

    render(
      <MonthView
        date={wednesday}
        events={events}
        onEventDoubleClick={event => doubles.push(String(event.id))}
      />
    )

    fireEvent.doubleClick(screen.getByTitle('Consultation'))

    expect(doubles).toEqual(['a'])
  })

  test('vue semaine, événements horaires et journée entière', () => {
    const doubles: string[] = []

    render(
      <WeekView
        date={wednesday}
        events={events}
        onEventDoubleClick={event => doubles.push(String(event.id))}
      />
    )

    fireEvent.doubleClick(screen.getByTitle('Consultation'))
    fireEvent.doubleClick(screen.getByTitle('Férié'))

    expect(doubles).toEqual(['a', 'off'])
  })

  test('vue timeline', () => {
    const doubles: string[] = []

    render(
      <TimelineView
        date={wednesday}
        events={events}
        onEventDoubleClick={event => doubles.push(String(event.id))}
      />
    )

    fireEvent.doubleClick(screen.getByText('Consultation'))

    expect(doubles).toEqual(['a'])
  })
})
