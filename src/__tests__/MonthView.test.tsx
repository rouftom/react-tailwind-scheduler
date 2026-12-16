import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { MonthView } from '../components/MonthView'
import { normalizeEvents } from '../normalize'
import type { EventInput } from '../types'

afterEach(cleanup)

const december = new Date(2026, 11, 15)

const events = (inputs: EventInput[]) => normalizeEvents(inputs).events

describe('MonthView', () => {
  test('rend 42 cases et 7 en-têtes, lundi en premier', () => {
    const { container } = render(<MonthView date={december} events={events([])} />)

    expect(screen.getAllByRole('columnheader')).toHaveLength(7)
    expect(screen.getAllByRole('gridcell')).toHaveLength(42)
    expect(container.textContent?.startsWith('Mon')).toBe(true)
  })

  test('respecte weekStartsOn et la locale', () => {
    const { container } = render(
      <MonthView date={december} events={events([])} locale="fr" weekStartsOn={0} />
    )

    expect(container.textContent?.startsWith('dim.')).toBe(true)
    expect(screen.getByRole('grid').getAttribute('aria-label')).toBe(
      'décembre 2026'
    )
  })

  test('affiche les événements du jour, heure comprise', () => {
    render(
      <MonthView
        date={december}
        events={events([
          {
            id: 'a',
            title: 'Consultation',
            start: '2026-12-15T09:00:00',
            end: '2026-12-15T10:30:00'
          },
          { id: 'b', title: 'Férié', start: '2026-12-16', allDay: true }
        ])}
      />
    )

    const consultation = screen.getByTitle('Consultation')

    expect(consultation.textContent).toContain('Consultation')
    expect(consultation.textContent).toMatch(/\d/)
    // Journée entière : pas d'heure affichée.
    expect(screen.getByTitle('Férié').textContent).toBe('Férié')
  })

  test('un événement de nuit apparaît sur les deux jours', () => {
    render(
      <MonthView
        date={december}
        events={events([
          {
            id: 'nuit',
            title: 'Astreinte',
            start: '2026-12-15T22:00:00',
            end: '2026-12-16T02:00:00'
          }
        ])}
      />
    )

    expect(screen.getAllByTitle('Astreinte')).toHaveLength(2)
  })

  test('tronque à maxEventsPerDay et propose « +n »', () => {
    const shown: string[] = []
    render(
      <MonthView
        date={december}
        maxEventsPerDay={2}
        events={events([
          { id: 1, title: 'Un', start: '2026-12-15T08:00:00' },
          { id: 2, title: 'Deux', start: '2026-12-15T09:00:00' },
          { id: 3, title: 'Trois', start: '2026-12-15T10:00:00' }
        ])}
        onShowMore={(_day, dayEvents) =>
          shown.push(...dayEvents.map(event => event.title))
        }
      />
    )

    expect(screen.queryByTitle('Trois')).toBeNull()
    fireEvent.click(screen.getByText('+1 More'))

    expect(shown).toEqual(['Un', 'Deux', 'Trois'])
  })

  test('chaque carte porte l’identifiant de l’événement (`data-event`)', () => {
    render(
      <MonthView
        date={december}
        events={events([
          { id: 'reunion', title: 'Réunion', start: '2026-12-15T09:00:00' }
        ])}
      />
    )

    expect(document.querySelector('[data-event="reunion"]')).toBeTruthy()
  })

  test('les clics remontent l’événement et le jour', () => {
    const clicked: string[] = []
    const days: string[] = []
    render(
      <MonthView
        date={december}
        locale="fr"
        events={events([
          { id: 'a', title: 'Réunion', start: '2026-12-15T09:00:00' }
        ])}
        onEventClick={event => clicked.push(String(event.id))}
        onDayClick={day => days.push(day.toDateString())}
      />
    )

    fireEvent.click(screen.getByTitle('Réunion'))
    fireEvent.click(
      screen.getByRole('button', { name: /mardi 15 décembre 2026/i })
    )

    expect(clicked).toEqual(['a'])
    expect(days).toEqual([december.toDateString()])
  })
})
