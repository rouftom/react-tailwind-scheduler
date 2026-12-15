import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { Scheduler, shiftDate } from '../components/Scheduler'
import { SchedulerToolbar } from '../components/Toolbar'

afterEach(cleanup)

const december = '2026-12-15'

describe('Scheduler', () => {
  test('affiche le mois de defaultDate et les événements', () => {
    render(
      <Scheduler
        defaultDate={december}
        events={[
          {
            id: 'a',
            title: 'Consultation',
            start: '2026-12-15T09:00:00',
            end: '2026-12-15T10:30:00'
          }
        ]}
      />
    )

    expect(screen.getByRole('heading').textContent).toBe('December 2026')
    expect(screen.getByTitle('Consultation')).toBeTruthy()
    expect(screen.getAllByRole('gridcell')).toHaveLength(42)
  })

  test('le sélecteur propose les cinq vues par défaut', () => {
    render(<Scheduler defaultDate={december} events={[]} />)

    for (const name of ['Month', 'Week', 'Day', 'Timeline', 'Agenda']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
  })

  test('respecte la liste de vues fournie', () => {
    render(
      <Scheduler defaultDate={december} events={[]} views={['month', 'day']} />
    )

    expect(screen.getByRole('button', { name: 'Month' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Day' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Week' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Timeline' })).toBeNull()
  })

  test('remonte les créneaux cliqués en vue semaine', () => {
    const picked: string[] = []

    render(
      <Scheduler
        defaultDate={december}
        defaultView="week"
        events={[]}
        startHour={8}
        endHour={12}
        onSlotClick={(start, end) =>
          picked.push(`${start.getDate()} ${start.getHours()}→${end.getHours()}`)
        }
      />
    )

    fireEvent.click(
      document.querySelector('[data-slot="2026-12-15-9"]') as HTMLElement
    )

    expect(picked).toEqual(['15 9→10'])
  })

  test('bascule en timeline, groupée par ressource', () => {
    render(
      <Scheduler
        defaultDate={december}
        locale="fr"
        events={[
          {
            id: 'a',
            title: 'Consultation',
            start: '2026-12-15T09:00:00',
            end: '2026-12-15T10:00:00',
            groupLabel: 'Dr Murphy'
          }
        ]}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Chronologie' }))

    expect(screen.getByText('Dr Murphy')).toBeTruthy()
    expect(screen.getByTitle(/Consultation/)).toBeTruthy()
    expect(screen.getByRole('heading').textContent).toContain('–')
  })

  test('remonte les déplacements et redimensionnements de la semaine', () => {
    const moves: string[] = []
    const resizes: string[] = []

    render(
      <Scheduler
        defaultDate={december}
        defaultView="week"
        events={[
          {
            id: 'a',
            title: 'Consultation',
            start: '2026-12-15T09:00:00',
            end: '2026-12-15T10:00:00'
          }
        ]}
        startHour={8}
        endHour={18}
        onEventMove={(_event, range) =>
          moves.push(`${range.start.getHours()}→${range.end.getHours()}`)
        }
        onEventResize={(_event, range) =>
          resizes.push(`${range.start.getHours()}→${range.end.getHours()}`)
        }
      />
    )

    const event = document.querySelector('[data-event="a"]') as HTMLElement

    fireEvent.pointerDown(event, { clientX: 0, clientY: 0 })
    fireEvent.pointerEnter(document.querySelector('[data-slot="2026-12-16-14"]')!)
    fireEvent.pointerUp(window)

    const handle = document.querySelector('[data-resize="a"]') as HTMLElement

    fireEvent.pointerDown(handle, { clientX: 0, clientY: 0 })
    fireEvent.pointerEnter(document.querySelector('[data-slot="2026-12-15-12"]')!)
    fireEvent.pointerUp(window)

    expect(moves).toEqual(['14→15'])
    expect(resizes).toEqual(['9→13'])
  })

  test('bascule en agenda et liste la période', () => {
    render(
      <Scheduler
        defaultDate={december}
        locale="fr-FR"
        events={[
          {
            id: 'a',
            title: 'Consultation',
            start: '2026-12-15T09:00:00',
            end: '2026-12-15T10:00:00'
          }
        ]}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Agenda' }))

    expect(screen.getByRole('heading').textContent).toContain('15 déc.')
    expect(screen.getByRole('heading').textContent).toContain('21 déc. 2026')
    expect(screen.getByTitle('Consultation')).toBeTruthy()
    expect(document.querySelectorAll('[data-agenda-day]')).toHaveLength(1)
  })

  test('agendaDays pilote le titre et le nombre de jours', () => {
    render(
      <Scheduler
        defaultDate={december}
        defaultView="agenda"
        agendaDays={1}
        locale="fr-FR"
        events={[]}
      />
    )

    expect(screen.getByRole('heading').textContent).toBe('mardi 15 décembre 2026')
    expect(screen.getByText('Aucun événement')).toBeTruthy()
  })

  test('bascule en vue semaine puis en vue jour', () => {
    render(
      <Scheduler
        defaultDate={december}
        events={[
          {
            id: 'a',
            title: 'Consultation',
            start: '2026-12-15T09:00:00',
            end: '2026-12-15T10:00:00'
          }
        ]}
        locale="fr"
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Semaine' }))

    expect(screen.getByRole('heading').textContent).toContain('–')
    expect(screen.getByTitle('Consultation')).toBeTruthy()
    expect(screen.queryAllByRole('gridcell')).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'Jour' }))

    expect(screen.getByRole('heading').textContent).toBe('mardi 15 décembre 2026')
    expect(screen.getAllByTitle('Consultation')).toHaveLength(1)
  })

  test('navigue mois précédent / suivant / aujourd’hui (non contrôlé)', () => {
    render(<Scheduler defaultDate={december} events={[]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('heading').textContent).toBe('January 2027')

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(screen.getByRole('heading').textContent).toBe('December 2026')

    fireEvent.click(screen.getByRole('button', { name: 'Today' }))
    expect(screen.getByRole('heading').textContent).toMatch(
      new RegExp(String(new Date().getFullYear()))
    )
  })

  test('en contrôlé, la date vient de la prop et les changements remontent', () => {
    const changes: string[] = []
    render(
      <Scheduler
        date={december}
        events={[]}
        onDateChange={date => changes.push(date.toISOString().slice(0, 10))}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    expect(changes).toEqual(['2027-01-15'])
    expect(screen.getByRole('heading').textContent).toBe('December 2026')
  })

  test('traduit le titre et les commandes, et pose dir="rtl"', () => {
    const { container } = render(
      <Scheduler defaultDate={december} events={[]} locale="fr" />
    )

    expect(screen.getByRole('heading').textContent).toBe('décembre 2026')
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeTruthy()
    expect(container.querySelector('section')?.getAttribute('dir')).toBeNull()

    cleanup()

    const { container: rtl } = render(
      <Scheduler defaultDate={december} events={[]} locale="ar" />
    )

    expect(rtl.querySelector('section')?.getAttribute('dir')).toBe('rtl')
  })

  test('accepte des libellés personnalisés', () => {
    render(
      <Scheduler
        defaultDate={december}
        events={[]}
        locale="fr"
        messages={{ today: 'Maintenant', month: 'Période' }}
      />
    )

    expect(screen.getByRole('button', { name: 'Maintenant' })).toBeTruthy()
  })

  test('écarte les événements invalides au lieu de casser le rendu', () => {
    render(
      <Scheduler
        defaultDate={december}
        events={[
          { id: 'a', title: 'Valide', start: '2026-12-15T09:00:00' },
          { id: 'a', title: 'Doublon', start: '2026-12-15T11:00:00' },
          { id: 'b', title: 'Cassé', start: 'nope' }
        ]}
      />
    )

    expect(screen.getAllByTitle('Valide')).toHaveLength(1)
    expect(screen.queryByTitle('Doublon')).toBeNull()
    expect(screen.queryByTitle('Cassé')).toBeNull()
  })
})

describe('SchedulerToolbar', () => {
  test('change de vue et de période', () => {
    const views: string[] = []
    const directions: number[] = []

    render(
      <SchedulerToolbar
        date={new Date(2026, 11, 15)}
        view="month"
        views={['month', 'day']}
        onViewChange={view => views.push(view)}
        onNavigate={direction => directions.push(direction)}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Day' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    expect(views).toEqual(['day'])
    expect(directions).toEqual([1])
  })

  test('le titre suit la vue', () => {
    const { rerender } = render(
      <SchedulerToolbar date={new Date(2026, 11, 15)} view="day" locale="fr" />
    )

    expect(screen.getByRole('heading').textContent).toBe('mardi 15 décembre 2026')

    rerender(
      <SchedulerToolbar date={new Date(2026, 11, 15)} view="week" locale="fr" />
    )

    expect(screen.getByRole('heading').textContent).toContain('–')
  })
})

describe('shiftDate', () => {
  test('décale selon la vue', () => {
    const date = new Date(2026, 11, 15)

    expect(shiftDate(date, 'month', 1).getMonth()).toBe(0)
    expect(shiftDate(date, 'month', 1).getFullYear()).toBe(2027)
    expect(shiftDate(date, 'week', 1).getDate()).toBe(22)
    expect(shiftDate(date, 'day', -1).getDate()).toBe(14)
    expect(shiftDate(date, 'timeline', -1).getDate()).toBe(8)
    expect(shiftDate(date, 'agenda', 1).getDate()).toBe(22)
    expect(shiftDate(date, 'agenda', -1).getMonth()).toBe(11)
  })
})
