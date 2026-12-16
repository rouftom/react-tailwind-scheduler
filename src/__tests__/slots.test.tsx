import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { AgendaView } from '../components/AgendaView'
import { MonthView } from '../components/MonthView'
import { Scheduler } from '../components/Scheduler'
import { chooseView } from './viewSwitcher'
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

const deleteKey = (element: HTMLElement, key = 'Delete', extra = {}) => {
  element.focus()
  fireEvent.keyDown(element, { key, ...extra })
}

describe('suppression au clavier', () => {
  test('vue mois : Suppr et Retour arrière remontent l’événement', () => {
    const deleted: string[] = []

    render(
      <MonthView
        date={wednesday}
        events={events}
        onEventDelete={event => deleted.push(String(event.id))}
      />
    )

    deleteKey(screen.getByTitle('Consultation'))
    deleteKey(screen.getByTitle('Férié'), 'Backspace')

    expect(deleted).toEqual(['a', 'off'])
  })

  test('un modificateur laisse passer le raccourci', () => {
    const deleted: string[] = []

    render(
      <MonthView
        date={wednesday}
        events={events}
        onEventDelete={event => deleted.push(String(event.id))}
      />
    )

    deleteKey(screen.getByTitle('Consultation'), 'Backspace', { metaKey: true })
    deleteKey(screen.getByTitle('Consultation'), 'Delete', { ctrlKey: true })

    expect(deleted).toEqual([])
  })

  test('vues semaine, timeline et agenda', () => {
    const deleted: string[] = []
    const collect = (event: { id: string | number }) => deleted.push(String(event.id))

    render(
      <WeekView date={wednesday} events={events} onEventDelete={collect} />
    )
    deleteKey(screen.getByTitle('Consultation'))

    cleanup()
    render(
      <TimelineView date={wednesday} events={events} onEventDelete={collect} />
    )
    deleteKey(screen.getByText('Consultation').closest('button')!)

    cleanup()
    render(
      <AgendaView date={wednesday} events={events} onEventDelete={collect} />
    )
    deleteKey(screen.getByTitle('Consultation'))

    expect(deleted).toEqual(['a', 'a', 'a'])
  })

  test('Scheduler transmet onEventDelete', () => {
    const deleted: string[] = []

    render(
      <Scheduler
        defaultDate="2026-12-16"
        events={events}
        onEventDelete={event => deleted.push(String(event.id))}
      />
    )

    deleteKey(screen.getByTitle('Consultation'))

    expect(deleted).toEqual(['a'])
  })
})

describe('renderEvent', () => {
  test('remplace le contenu par défaut dans les quatre vues', () => {
    const rendered: string[] = []
    const renderEvent = (event: { title: string }, view: string) => {
      rendered.push(`${view}:${event.title}`)

      return <span data-custom>{`#${event.title}`}</span>
    }

    render(
      <MonthView date={wednesday} events={events} renderEvent={renderEvent} />
    )
    expect(screen.getAllByText('#Consultation')).toHaveLength(1)

    cleanup()
    render(
      <WeekView date={wednesday} events={events} renderEvent={renderEvent} />
    )
    expect(screen.getAllByText('#Consultation')).toHaveLength(1)

    cleanup()
    render(
      <TimelineView date={wednesday} events={events} renderEvent={renderEvent} />
    )
    expect(screen.getByText('#Consultation')).toBeTruthy()

    cleanup()
    render(
      <AgendaView date={wednesday} events={events} renderEvent={renderEvent} />
    )
    expect(screen.getByText('#Consultation')).toBeTruthy()

    expect(rendered).toContain('month:Consultation')
    expect(rendered).toContain('week:Consultation')
    expect(rendered).toContain('timeline:Consultation')
    expect(rendered).toContain('agenda:Consultation')
  })

  test('le bouton garde son titre, son clic et son double-clic', () => {
    const clicks: string[] = []

    render(
      <MonthView
        date={wednesday}
        events={events}
        renderEvent={event => <span>{`#${event.title}`}</span>}
        onEventClick={event => clicks.push(String(event.id))}
      />
    )

    const button = screen.getByTitle('Consultation')

    expect(button.textContent).toBe('#Consultation')

    fireEvent.click(button)
    expect(clicks).toEqual(['a'])
  })

  test('Scheduler applique le rendu à toutes les vues', () => {
    render(
      <Scheduler
        defaultDate="2026-12-16"
        events={events}
        renderEvent={(event, view) => <span>{`${view}-${event.title}`}</span>}
      />
    )

    expect(screen.getByText('month-Consultation')).toBeTruthy()

    chooseView('Agenda')

    expect(screen.getByText('agenda-Consultation')).toBeTruthy()
  })
})

describe('toolbarExtra', () => {
  test('le contenu est ajouté à la fin de la toolbar', () => {
    render(
      <Scheduler
        defaultDate="2026-12-16"
        events={[]}
        toolbarExtra={<button type="button">Imprimer</button>}
      />
    )

    expect(screen.getByRole('button', { name: 'Imprimer' })).toBeTruthy()
  })
})
