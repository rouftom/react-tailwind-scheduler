import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { TimelineView } from '../components/TimelineView'
import { normalizeEvents } from '../normalize'
import type { EventInput } from '../types'

afterEach(cleanup)

const wednesday = new Date(2026, 11, 16)

const events = (inputs: EventInput[]) => normalizeEvents(inputs).events

describe('TimelineView', () => {
  test('affiche les jours de la semaine et une ligne par groupe', () => {
    render(
      <TimelineView
        date={wednesday}
        events={events([
          {
            id: 1,
            title: 'Consultation',
            start: '2026-12-15T09:00:00',
            groupLabel: 'Dr Murphy'
          },
          {
            id: 2,
            title: 'Visite',
            start: '2026-12-15T10:00:00',
            groupLabel: 'Dr Diallo'
          },
          { id: 3, title: 'Sans groupe', start: '2026-12-15T11:00:00' }
        ])}
      />
    )

    expect(screen.getAllByRole('button', { name: /2026/i })).toHaveLength(7)
    expect(screen.getByText('Dr Murphy')).toBeTruthy()
    expect(screen.getByText('Dr Diallo')).toBeTruthy()
    expect(screen.getByText('Unassigned')).toBeTruthy()
    expect(screen.getByText('Consultation')).toBeTruthy()
  })

  test('positionne les barres en pourcentage de la période', () => {
    render(
      <TimelineView
        date={wednesday}
        events={events([
          {
            id: 'a',
            title: 'Semaine',
            start: '2026-12-14T00:00:00',
            end: '2026-12-20T23:59:00',
            groupLabel: 'Équipe'
          }
        ])}
      />
    )

    const bar = screen.getByText('Semaine').closest('button')

    expect(bar?.style.left).toBe('0%')
    expect(Number.parseFloat(bar?.style.width ?? '0')).toBeGreaterThan(99)
  })

  test('empile les chevauchements du même groupe', () => {
    render(
      <TimelineView
        date={wednesday}
        laneHeight={30}
        events={events([
          {
            id: 'a',
            title: 'A',
            start: '2026-12-15T09:00:00',
            end: '2026-12-15T11:00:00',
            groupLabel: 'Équipe'
          },
          {
            id: 'b',
            title: 'B',
            start: '2026-12-15T10:00:00',
            end: '2026-12-15T12:00:00',
            groupLabel: 'Équipe'
          }
        ])}
      />
    )

    expect(screen.getByText('A').closest('button')?.style.top).toBe('0px')
    expect(screen.getByText('B').closest('button')?.style.top).toBe('30px')
  })

  test('affiche un état vide et traduit « non assigné »', () => {
    const { rerender } = render(<TimelineView date={wednesday} events={events([])} />)

    expect(screen.getByText('No events')).toBeTruthy()

    rerender(
      <TimelineView
        date={wednesday}
        locale="fr"
        events={events([{ id: 1, title: 'Seul', start: '2026-12-15T09:00:00' }])}
      />
    )

    expect(screen.getByText('Non assigné')).toBeTruthy()
  })

  test('remonte le clic sur une barre et sur un jour', () => {
    const clicked: string[] = []
    const days: string[] = []

    render(
      <TimelineView
        date={wednesday}
        events={events([
          { id: 'a', title: 'Consultation', start: '2026-12-15T09:00:00' }
        ])}
        onEventClick={event => clicked.push(String(event.id))}
        onDayClick={day => days.push(day.toDateString())}
      />
    )

    fireEvent.click(screen.getByText('Consultation'))
    fireEvent.click(
      screen.getAllByRole('button', { name: /December 15, 2026/i })[0]
    )

    expect(clicked).toEqual(['a'])
    expect(days).toEqual([new Date(2026, 11, 15).toDateString()])
  })
})
