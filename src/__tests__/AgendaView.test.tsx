import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { AgendaView } from '../components/AgendaView'
import { normalizeEvents } from '../normalize'
import type { EventInput } from '../types'

afterEach(cleanup)

const monday = new Date(2026, 11, 14)

const dayItems = (node: ParentNode = document) => [
  ...node.querySelectorAll<HTMLElement>('[data-agenda-day]')
]

const events = normalizeEvents([
  {
    id: 'early',
    title: 'Petit-déjeuner',
    start: '2026-12-14T08:30:00',
    end: '2026-12-14T09:00:00',
    groupLabel: 'Dr Murphy'
  },
  { id: 'off', title: 'Férié', start: '2026-12-14', allDay: true },
  {
    id: 'next',
    title: 'Consultation',
    start: '2026-12-15T09:00:00',
    end: '2026-12-15T10:00:00'
  }
] satisfies EventInput[]).events

describe('AgendaView', () => {
  test('liste les jours avec des événements et leur titre', () => {
    render(<AgendaView date={monday} events={events} locale="fr-FR" />)

    const items = dayItems()

    expect(items).toHaveLength(2)
    expect(items[0].textContent).toContain('14 déc.')
    expect(items[0].textContent).toContain('lundi')
    expect(
      screen.getByRole('list', { name: '14 décembre 2026' })
    ).toBeTruthy()
  })

  test('la journée entière passe avant les événements horaires', () => {
    render(<AgendaView date={monday} events={events} locale="fr-FR" />)

    const [mondayItem] = dayItems()
    const titles = [...mondayItem.querySelectorAll('button[title]')].map(
      button => button.getAttribute('title')
    )

    expect(titles).toEqual(['Férié', 'Petit-déjeuner'])
    expect(mondayItem.textContent).toContain('Journée entière')
    expect(mondayItem.textContent).toContain('08:30')
    expect(mondayItem.textContent).toContain('Dr Murphy')
  })

  test('un clic sur un événement remonte l’événement', () => {
    const clicked: string[] = []

    render(
      <AgendaView
        date={monday}
        events={events}
        onEventClick={event => clicked.push(String(event.id))}
      />
    )

    fireEvent.click(screen.getByTitle('Consultation'))

    expect(clicked).toEqual(['next'])
  })

  test('un clic sur l’en-tête remonte le jour', () => {
    const days: string[] = []

    render(
      <AgendaView
        date={monday}
        events={events}
        locale="fr-FR"
        onDayClick={date => days.push(date.toLocaleDateString('fr-FR'))}
      />
    )

    fireEvent.click(
      screen.getByRole('button', { name: 'lundi 14 décembre 2026' })
    )

    expect(days).toEqual(['14/12/2026'])
  })

  test('les jours vides ne s’affichent que sur demande', () => {
    render(
      <AgendaView
        date={monday}
        events={[events[0]]}
        days={3}
        includeEmptyDays
        locale="fr-FR"
      />
    )

    expect(dayItems()).toHaveLength(3)
  })

  test('état vide traduit', () => {
    render(<AgendaView date={monday} events={[]} />)

    expect(screen.getByText('No events')).toBeTruthy()
    expect(dayItems()).toHaveLength(0)
  })
})
