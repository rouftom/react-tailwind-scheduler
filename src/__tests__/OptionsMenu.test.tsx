import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { Scheduler } from '../components/Scheduler'

afterEach(cleanup)

const events = [
  {
    id: 'a',
    title: 'Consultation',
    start: '2026-12-15T09:00:00',
    end: '2026-12-15T10:00:00'
  }
]

describe('OptionsMenu', () => {
  test('ouvre le menu et expose les actions d export', () => {
    render(<Scheduler events={events} defaultDate="2026-12-15" />)

    const trigger = screen.getByRole('button', { name: 'Options' })
    fireEvent.click(trigger)

    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('menu', { name: 'Options' })).toBeDefined()
    expect(screen.getByRole('menuitem', { name: 'Export CSV' })).toBeDefined()
    expect(screen.getByRole('menuitem', { name: 'Export PDF' })).toBeDefined()
    expect(screen.getByRole('menuitem', { name: 'Print' })).toBeDefined()
  })

  test('Échap referme le menu et rend le focus au bouton', () => {
    render(<Scheduler events={events} defaultDate="2026-12-15" />)

    const trigger = screen.getByRole('button', { name: 'Options' })
    fireEvent.click(trigger)
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })

    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  test('peut être masqué et suit la locale', () => {
    const { unmount } = render(
      <Scheduler events={events} defaultDate="2026-12-15" showOptions={false} />
    )
    expect(screen.queryByRole('button', { name: 'Options' })).toBeNull()
    unmount()

    render(<Scheduler events={events} defaultDate="2026-12-15" locale="de" />)
    expect(screen.getByRole('button', { name: 'Optionen' })).toBeDefined()
  })

  test('le menu d options est absent quand la toolbar est seule sans événements', () => {
    render(<Scheduler events={events} defaultDate="2026-12-15" showOptions={false} />)
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
