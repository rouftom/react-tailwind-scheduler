import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'

import { AgendaView } from '../components/AgendaView'
import { EventEditorDialog } from '../components/EventEditorDialog'
import { MonthView } from '../components/MonthView'
import { Scheduler } from '../components/Scheduler'
import { TimelineView } from '../components/TimelineView'
import { WeekView } from '../components/WeekView'
import { normalizeEvents } from '../normalize'

afterEach(cleanup)

const date = new Date(2026, 11, 16)

const events = normalizeEvents([
  {
    id: 'a',
    title: 'Consultation',
    start: '2026-12-16T09:00:00',
    end: '2026-12-16T09:30:00',
    groupLabel: 'Dr Murphy'
  },
  {
    id: 'b',
    title: 'Chevauchement',
    start: '2026-12-16T09:00:00',
    end: '2026-12-16T10:00:00'
  },
  { id: 'off', title: 'Férié', start: '2026-12-16', allDay: true }
]).events

/**
 * `color-contrast` est désactivé : happy-dom ne fait aucune mise en page ni
 * peinture, axe ne peut donc pas calculer de ratio. Les contrastes sont tenus
 * par les tokens `--rt-*`, testés séparément dans `@rouftomb/core`.
 */
const audit = async (node: HTMLElement) => {
  const results = await axe.run(node, {
    rules: { 'color-contrast': { enabled: false } }
  })

  return results.violations.map(violation => ({
    id: violation.id,
    nodes: violation.nodes.map(node => node.target.join(' '))
  }))
}

describe('audit axe', () => {
  test('vue mois', async () => {
    const { container } = render(<MonthView date={date} events={events} />)

    expect(await audit(container)).toEqual([])
  })

  test('vue semaine', async () => {
    const { container } = render(<WeekView date={date} events={events} />)

    expect(await audit(container)).toEqual([])
  })

  test('vue jour, en arabe (RTL)', async () => {
    const { container } = render(
      <Scheduler
        date="2026-12-16"
        view="day"
        locale="ar"
        events={events}
        searchable
      />
    )

    expect(await audit(container)).toEqual([])
  })

  test('vue agenda', async () => {
    const { container } = render(
      <AgendaView date={date} events={events} days={3} includeEmptyDays />
    )

    expect(await audit(container)).toEqual([])
  })

  test('vue timeline', async () => {
    const { container } = render(
      <TimelineView date={date} events={events} locale="fr-FR" />
    )

    expect(await audit(container)).toEqual([])
  })

  test('scheduler complet avec sélecteur de date ouvert', async () => {
    const { container } = render(
      <Scheduler date="2026-12-16" events={events} searchable />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Choose a date' }))

    expect(await audit(container)).toEqual([])
  })

  test('dialogue de création ouvert', async () => {
    const { container } = render(
      <EventEditorDialog
        open
        defaultRange={{
          start: new Date(2026, 11, 16, 9, 0),
          end: new Date(2026, 11, 16, 10, 0)
        }}
        onSubmit={() => {}}
        onCancel={() => {}}
      />
    )

    expect(await audit(container)).toEqual([])
  })

  test('état vide et « +n »', async () => {
    const { container } = render(
      <MonthView date={date} events={[]} maxEventsPerDay={1} />
    )

    expect(await audit(container)).toEqual([])

    cleanup()

    const busy = render(
      <MonthView date={date} events={events} maxEventsPerDay={1} />
    )

    expect(await audit(busy.container)).toEqual([])
  })
})
