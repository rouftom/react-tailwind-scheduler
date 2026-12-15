import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { WeekView } from '../components/WeekView'
import { normalizeEvents } from '../normalize'
import type { EventInput } from '../types'

afterEach(cleanup)

const wednesday = new Date(2026, 11, 16)

const events = (inputs: EventInput[]) => normalizeEvents(inputs).events

describe('WeekView', () => {
  test('affiche 7 colonnes et les heures', () => {
    render(
      <WeekView
        date={wednesday}
        events={events([])}
        startHour={8}
        endHour={11}
        locale="fr"
      />
    )

    const headers = screen.getAllByRole('button', { name: /2026/i })

    expect(headers).toHaveLength(7)
    expect(headers[0].getAttribute('aria-label')).toMatch(/14 décembre 2026/i)
    expect(screen.getByText(/08:00/)).toBeTruthy()
    expect(screen.getByText(/10:00/)).toBeTruthy()
    // La borne de fin n'est pas étiquetée.
    expect(screen.queryByText(/11:00/)).toBeNull()
  })

  test('positionne un événement à sa minute de début', () => {
    render(
      <WeekView
        date={wednesday}
        events={events([
          {
            id: 'a',
            title: 'Consultation',
            start: '2026-12-16T09:00:00',
            end: '2026-12-16T10:30:00'
          }
        ])}
        hourHeight={40}
      />
    )

    const button = screen.getByTitle('Consultation')

    // 9 h depuis le haut de la grille (0 h) × 40 px, 90 min = 60 px.
    expect(button.style.top).toBe('360px')
    expect(button.style.height).toBe('60px')
  })

  test('donne une hauteur lisible aux événements très courts', () => {
    render(
      <WeekView
        date={wednesday}
        events={events([
          {
            id: 'court',
            title: 'Point rapide',
            start: '2026-12-16T09:00:00',
            end: '2026-12-16T09:05:00'
          }
        ])}
        hourHeight={44}
      />
    )

    expect(screen.getByTitle('Point rapide').style.height).toBe('18px')
  })

  test('affiche la ligne « journée entière » quand elle sert', () => {
    const { rerender } = render(
      <WeekView date={wednesday} events={events([])} />
    )

    expect(screen.queryByText('All day')).toBeNull()

    rerender(
      <WeekView
        date={wednesday}
        events={events([
          { id: 'off', title: 'Férié', start: '2026-12-16', allDay: true }
        ])}
      />
    )

    expect(screen.getByText('All day')).toBeTruthy()
    expect(screen.getByTitle('Férié')).toBeTruthy()
  })

  test('en vue jour, une seule colonne et le jour en entier', () => {
    render(<WeekView date={wednesday} events={events([])} days={1} locale="fr" />)

    const [header] = screen.getAllByRole('button', { name: /2026/i })

    expect(screen.getAllByRole('button', { name: /2026/i })).toHaveLength(1)
    expect(header.textContent).toContain('mercredi')
  })

  test('remonte les clics sur l’événement et le jour', () => {
    const clicked: string[] = []
    const days: string[] = []

    render(
      <WeekView
        date={wednesday}
        events={events([
          { id: 'a', title: 'Réunion', start: '2026-12-16T09:00:00' }
        ])}
        onEventClick={event => clicked.push(String(event.id))}
        onDayClick={day => days.push(day.toDateString())}
      />
    )

    fireEvent.click(screen.getByTitle('Réunion'))
    fireEvent.click(
      screen.getAllByRole('button', { name: /December 16, 2026/i })[0]
    )

    expect(clicked).toEqual(['a'])
    expect(days).toEqual([wednesday.toDateString()])
  })
})
