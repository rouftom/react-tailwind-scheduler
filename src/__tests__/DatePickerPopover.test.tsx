import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { DatePickerPopover } from '../components/DatePickerPopover'
import { Scheduler } from '../components/Scheduler'
import { SchedulerToolbar } from '../components/Toolbar'

afterEach(cleanup)

const december = new Date(2026, 11, 15)

const dayButton = (key: string) =>
  document.querySelector<HTMLButtonElement>(`[data-day="${key}"]`)

const open = () => fireEvent.click(screen.getByRole('button', { name: 'Choose a date' }))

describe('DatePickerPopover', () => {
  test('ouvre le mois de la date sélectionnée et place le focus dessus', () => {
    render(<DatePickerPopover date={december} onSelect={() => {}} />)

    const trigger = screen.getByRole('button', { name: 'Choose a date' })

    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(trigger)

    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('December 2026')).toBeTruthy()
    expect(document.activeElement).toBe(dayButton('2026-12-15'))
    expect(dayButton('2026-12-15')!.getAttribute('tabindex')).toBe('0')
  })

  test('les flèches déplacent le curseur d’un jour ou d’une semaine', () => {
    render(<DatePickerPopover date={december} onSelect={() => {}} />)
    open()

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(dayButton('2026-12-16'))

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(dayButton('2026-12-23'))

    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement).toBe(dayButton('2026-12-21'))

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(dayButton('2026-12-20'))
  })

  test('en RTL, la flèche droite recule d’un jour', () => {
    render(
      <DatePickerPopover date={december} locale="ar" onSelect={() => {}} />
    )
    fireEvent.click(screen.getByRole('button'))

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })

    expect(document.activeElement).toBe(dayButton('2026-12-14'))
  })

  test('les flèches qui changent de mois font suivre le panneau', () => {
    render(<DatePickerPopover date={december} onSelect={() => {}} />)
    open()

    expect(screen.getByText('December 2026')).toBeTruthy()

    fireEvent.keyDown(document.activeElement!, { key: 'PageDown' })

    expect(screen.getByText('January 2027')).toBeTruthy()
    expect(document.activeElement).toBe(dayButton('2027-01-15'))
  })

  test('sélectionner un jour remonte la date, ferme et rend le focus', () => {
    const picked: string[] = []

    render(
      <DatePickerPopover
        date={december}
        onSelect={date => picked.push(date.toDateString())}
      />
    )
    open()

    fireEvent.click(dayButton('2026-12-24')!)

    expect(picked).toEqual([new Date(2026, 11, 24).toDateString()])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Choose a date' })
    )
  })

  test('Échap ferme sans sélectionner et rend le focus', () => {
    const picked: string[] = []

    render(
      <DatePickerPopover
        date={december}
        onSelect={date => picked.push(date.toDateString())}
      />
    )
    open()

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(picked).toEqual([])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Choose a date' })
    )
  })

  test('un clic extérieur ferme le panneau', () => {
    render(<DatePickerPopover date={december} onSelect={() => {}} />)
    open()

    fireEvent.pointerDown(document.body)

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('les boutons du mois changent la vue sans changer la sélection', () => {
    const picked: string[] = []

    render(
      <DatePickerPopover
        date={december}
        onSelect={date => picked.push(date.toDateString())}
      />
    )
    open()

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('January 2027')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(screen.getByText('December 2026')).toBeTruthy()
    expect(picked).toEqual([])
  })

  test('relocalise les libellés via la prop locale', () => {
    render(
      <DatePickerPopover date={december} locale="fr-FR" onSelect={() => {}} />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Choisir une date' }))

    expect(screen.getByText('décembre 2026')).toBeTruthy()
    expect(
      screen.getByRole('button', {
        name: /mardi 15 décembre 2026/i
      })
    ).toBeTruthy()
  })
})

describe('Scheduler - sélecteur de date', () => {
  test('la date choisie se propage à la vue courante', () => {
    render(
      <Scheduler defaultDate="2026-12-15" defaultView="day" events={[]} />
    )

    open()
    fireEvent.click(dayButton('2026-12-24')!)

    expect(screen.getByRole('heading').textContent).toMatch(/December 24, 2026/)
    expect(screen.getByRole('heading').textContent).not.toMatch(/15/)
  })

  test('la toolbar seule masque le sélecteur sans onDateChange', () => {
    render(<SchedulerToolbar date={december} view="month" />)

    expect(screen.queryByRole('button', { name: 'Choose a date' })).toBeNull()
  })
})
