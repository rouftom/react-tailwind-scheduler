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
    const { container } = render(
      <WeekView
        date={wednesday}
        events={events([])}
        startHour={8}
        endHour={11}
        locale="fr"
      />
    )

    const headers = [
      ...container.querySelectorAll<HTMLButtonElement>('[data-day-header]')
    ]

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
    const { container } = render(
      <WeekView date={wednesday} events={events([])} days={1} locale="fr" />
    )

    const headers = [
      ...container.querySelectorAll<HTMLButtonElement>('[data-day-header]')
    ]

    expect(headers).toHaveLength(1)
    expect(headers[0].textContent).toContain('mercredi')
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
      screen.getByRole('button', { name: /^Wednesday, December 16, 2026$/ })
    )

    expect(clicked).toEqual(['a'])
    expect(days).toEqual([wednesday.toDateString()])
  })
})

describe('WeekView — créneaux', () => {
  test('un clic sur un créneau remonte l’heure de début et de fin', () => {
    const picked: string[] = []
    const { container } = render(
      <WeekView
        date={wednesday}
        events={events([])}
        startHour={8}
        endHour={12}
        onSlotClick={(start, end) =>
          picked.push(
            `${start.getDate()} ${start.getHours()}h→${end.getHours()}h`
          )
        }
      />
    )

    fireEvent.click(container.querySelector('[data-slot="2026-12-16-10"]')!)

    expect(picked).toEqual(['16 10h→11h'])
  })

  test('une seule case est tabulable et les flèches parcourent la grille', () => {
    const picked: string[] = []
    const { container } = render(
      <WeekView
        date={wednesday}
        events={events([])}
        startHour={8}
        endHour={12}
        onSlotClick={(start, end) =>
          picked.push(
            `${start.getDate()} ${start.getHours()}h→${end.getHours()}h`
          )
        }
      />
    )

    expect(container.querySelectorAll('[data-slot][tabindex="0"]')).toHaveLength(1)

    const slot = (key: string) =>
      container.querySelector<HTMLButtonElement>(`[data-slot="${key}"]`)!

    slot('2026-12-16-9').focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })

    expect(document.activeElement).toBe(slot('2026-12-16-10'))
    expect(slot('2026-12-16-10').getAttribute('tabindex')).toBe('0')

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(slot('2026-12-17-10'))

    // Bornes de la journée visible.
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement).toBe(slot('2026-12-17-8'))

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(slot('2026-12-17-8'))

    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement).toBe(slot('2026-12-17-11'))

    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })

    expect(picked).toEqual(['17 11h→12h'])
  })

  test('les créneaux sont étiquetés avec le jour et l’heure', () => {
    const { container } = render(
      <WeekView date={wednesday} events={events([])} startHour={8} endHour={12} />
    )

    expect(
      container
        .querySelector('[data-slot="2026-12-16-9"]')
        ?.getAttribute('aria-label')
    ).toBe('Wednesday, December 16, 2026, 9:00 AM')
  })
})
