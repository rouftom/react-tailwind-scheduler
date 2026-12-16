import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { toDateKey } from '@rouftomb/core'

import { MonthView } from '../components/MonthView'
import { Scheduler } from '../components/Scheduler'

afterEach(cleanup)

const december = new Date(2026, 11, 15)

const dayButton = (key: string) =>
  document.querySelector<HTMLButtonElement>(
    `[data-date="${key}"]`
  ) as HTMLButtonElement | null

describe('MonthView - navigation clavier', () => {
  test('une seule case est dans l’ordre de tabulation', () => {
    const { container } = render(<MonthView date={december} events={[]} />)
    const tabbables = container.querySelectorAll<HTMLButtonElement>(
      'button[data-date][tabindex="0"]'
    )

    expect(tabbables).toHaveLength(1)
  })

  test('les flèches déplacent le focus d’un jour puis d’une semaine', () => {
    render(<MonthView date={december} events={[]} />)

    const start = dayButton('2026-12-15')!
    start.focus()
    fireEvent.keyDown(start, { key: 'ArrowRight' })

    expect(document.activeElement).toBe(dayButton('2026-12-16'))
    expect(dayButton('2026-12-16')!.getAttribute('tabindex')).toBe('0')

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })

    expect(document.activeElement).toBe(dayButton('2026-12-23'))
    expect(dayButton('2026-12-15')!.getAttribute('tabindex')).toBe('-1')
  })

  test('une flèche vers la case déjà active y ramène le focus', () => {
    // Régression : la case active initiale est « aujourd'hui ». Si le focus a
    // été posé ailleurs puis qu'une flèche retombe sur cette case, l'état ne
    // change pas ; sans focalisation explicite, le focus restait en arrière.
    // Le test ne dépend pas du jour courant : il prend la case active du mois
    // affiché et sa voisine.
    const today = new Date()
    const { container } = render(<MonthView date={today} events={[]} />)

    const buttons = [
      ...container.querySelectorAll<HTMLButtonElement>('button[data-date]')
    ]
    const activeKey = toDateKey(today)
    const activeIndex = buttons.findIndex(
      button => button.getAttribute('data-date') === activeKey
    )
    const before = buttons[activeIndex - 1]
    const after = buttons[activeIndex + 1]
    const start = before ?? after

    expect(start).toBeDefined()
    start.focus()

    fireEvent.keyDown(start, {
      key: before ? 'ArrowRight' : 'ArrowLeft'
    })

    expect(document.activeElement).toBe(buttons[activeIndex])
  })

  test('Home et End vont aux bords de la semaine', () => {
    render(<MonthView date={december} events={[]} weekStartsOn={1} />)

    dayButton('2026-12-16')!.focus()
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement).toBe(dayButton('2026-12-14'))

    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement).toBe(dayButton('2026-12-20'))
  })

  test('Entrée et Espace activent le jour', () => {
    const days: string[] = []

    render(
      <MonthView
        date={december}
        events={[]}
        onDayClick={date => days.push(date.toDateString())}
      />
    )

    dayButton('2026-12-15')!.focus()
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    fireEvent.keyDown(document.activeElement!, { key: ' ' })

    expect(days).toEqual([december.toDateString(), december.toDateString()])
  })

  test('PageDown sans onMonthChange ne fait rien', () => {
    render(<MonthView date={december} events={[]} />)

    dayButton('2026-12-15')!.focus()
    fireEvent.keyDown(document.activeElement!, { key: 'PageDown' })

    expect(document.activeElement).toBe(dayButton('2026-12-15'))
  })
})

describe('Scheduler - pagination au clavier', () => {
  test('PageDown change de mois et garde le focus sur le jour équivalent', () => {
    render(
      <Scheduler
        defaultDate="2026-12-15"
        events={[{ id: 'a', title: 'A', start: '2027-01-15T09:00:00' }]}
      />
    )

    dayButton('2026-12-15')!.focus()
    fireEvent.keyDown(document.activeElement!, { key: 'PageDown' })

    expect(screen.getByRole('heading').textContent).toBe('January 2027')
    expect(document.activeElement).toBe(dayButton('2027-01-15'))
  })

  test('PageUp revient au mois précédent', () => {
    render(<Scheduler defaultDate="2026-12-15" events={[]} />)

    dayButton('2026-12-15')!.focus()
    fireEvent.keyDown(document.activeElement!, { key: 'PageUp' })

    expect(screen.getByRole('heading').textContent).toBe('November 2026')
    expect(document.activeElement).toBe(dayButton('2026-11-15'))
  })
})
