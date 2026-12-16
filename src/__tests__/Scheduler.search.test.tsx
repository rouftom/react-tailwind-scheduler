import { afterEach, describe, expect, test } from 'bun:test'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

import { Scheduler } from '../components/Scheduler'
import { SchedulerToolbar } from '../components/Toolbar'
import type { EventInput } from '../types'

afterEach(cleanup)

const december = new Date(2026, 11, 15)

// `waitFor` de testing-library n'avance pas sous happy-dom/bun : on laisse
// tourner le timer de debounce dans `act`, ce qui applique le filtre.
const settle = () => act(() => Bun.sleep(40))

const events: EventInput[] = [
  {
    id: 'a',
    title: 'Consultation',
    start: '2026-12-15T09:00:00',
    end: '2026-12-15T10:00:00'
  },
  {
    id: 'b',
    title: 'Dîner',
    start: '2026-12-15T19:00:00',
    end: '2026-12-15T20:00:00'
  }
]

describe('Scheduler - recherche', () => {
  test('sans `searchable`, aucun champ de recherche', () => {
    render(<Scheduler defaultDate={december} events={events} />)

    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  test('filtre les vues après le délai de frappe', async () => {
    render(
      <Scheduler
        defaultDate={december}
        events={events}
        searchable
        searchDebounceMs={10}
      />
    )

    expect(screen.getByTitle('Consultation')).toBeTruthy()
    expect(screen.getByTitle('Dîner')).toBeTruthy()

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'consult' }
    })
    await settle()

    expect(screen.queryByTitle('Dîner')).toBeNull()
    expect(screen.getByTitle('Consultation')).toBeTruthy()
  })

  test('la recherche ignore accents et casse, puis se réinitialise', async () => {
    render(
      <Scheduler
        defaultDate={december}
        events={events}
        searchable
        searchDebounceMs={10}
      />
    )

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'DINER' }
    })
    await settle()

    expect(screen.queryByTitle('Consultation')).toBeNull()
    expect(screen.getByTitle('Dîner')).toBeTruthy()

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    await settle()

    expect(screen.getByTitle('Consultation')).toBeTruthy()
    expect(screen.getByTitle('Dîner')).toBeTruthy()
  })

  test('la barre de recherche est étiquetée dans la langue courante', () => {
    render(
      <Scheduler
        defaultDate={december}
        events={events}
        locale="fr-FR"
        searchable
      />
    )

    expect(
      screen.getByRole('searchbox', { name: 'Chercher…' })
    ).toBeTruthy()
  })
})

describe('SchedulerToolbar - recherche', () => {
  test('le champ n’apparaît qu’avec onSearchChange', () => {
    const { rerender } = render(<SchedulerToolbar date={december} view="month" />)

    expect(screen.queryByRole('searchbox')).toBeNull()

    rerender(
      <SchedulerToolbar
        date={december}
        view="month"
        searchValue="abc"
        onSearchChange={() => {}}
      />
    )

    const field = screen.getByRole('searchbox') as HTMLInputElement

    expect(field.value).toBe('abc')
  })
})
