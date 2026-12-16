import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { WeekView } from '../components/WeekView'
import type { EventRange } from '../drag'
import { normalizeEvents } from '../normalize'
import type { EventInput } from '../types'

afterEach(cleanup)

const wednesday = new Date(2026, 11, 16)

const events = normalizeEvents([
  {
    id: 'a',
    title: 'Consultation',
    start: '2026-12-16T09:30:00',
    end: '2026-12-16T11:00:00'
  },
  {
    id: 'night',
    title: 'Astreinte',
    start: '2026-12-15T23:00:00',
    end: '2026-12-16T00:30:00'
  }
] satisfies EventInput[]).events

const slot = (key: string) =>
  document.querySelector<HTMLButtonElement>(`[data-slot="${key}"]`)!

const eventButton = (id: string) =>
  document.querySelector<HTMLButtonElement>(`[data-event="${id}"]`)!

const handle = (id: string) =>
  document.querySelector<HTMLElement>(`[data-resize="${id}"]`)!

const setup = (
  options: {
    onEventMove?: (event: { id: string | number }, range: EventRange) => void
    onEventResize?: (event: { id: string | number }, range: EventRange) => void
    onEventClick?: () => void
    onRangeSelect?: (start: Date, end: Date) => void
  } = {}
) =>
  render(
    <WeekView
      date={wednesday}
      events={events}
      startHour={8}
      endHour={18}
      hourHeight={44}
      onEventMove={options.onEventMove}
      onEventResize={options.onEventResize}
      onEventClick={options.onEventClick}
      onRangeSelect={options.onRangeSelect}
    />
  )

const startDrag = (element: HTMLElement) => {
  fireEvent.pointerDown(element, { clientX: 0, clientY: 0 })
}

const stopDrag = () => fireEvent.pointerUp(window)

const describeRange = (range: EventRange) =>
  `${range.start.getDate()} ${range.start.getHours()}:${String(range.start.getMinutes()).padStart(2, '0')}→${range.end.getDate()} ${range.end.getHours()}:${String(range.end.getMinutes()).padStart(2, '0')}`

describe('WeekView — déplacement', () => {
  test('glisser le corps déplace jour et heure en gardant la durée', () => {
    const moves: string[] = []
    setup({ onEventMove: (_event, range) => moves.push(describeRange(range)) })

    startDrag(eventButton('a'))
    fireEvent.pointerEnter(slot('2026-12-17-14'))
    stopDrag()

    expect(moves).toEqual(['17 14:30→17 16:00'])
  })

  test('un déplacement dans la même journée ne change pas la date', () => {
    const moves: string[] = []
    setup({ onEventMove: (_event, range) => moves.push(describeRange(range)) })

    startDrag(eventButton('a'))
    fireEvent.pointerEnter(slot('2026-12-16-12'))
    stopDrag()

    expect(moves).toEqual(['16 12:30→16 14:00'])
  })

  test('le clic qui suit un déplacement ne sélectionne pas l’événement', () => {
    const clicks: string[] = []
    setup({
      onEventMove: () => {},
      onEventClick: () => clicks.push('click')
    })

    startDrag(eventButton('a'))
    fireEvent.pointerEnter(slot('2026-12-17-14'))
    stopDrag()
    fireEvent.click(eventButton('a'))

    expect(clicks).toEqual([])

    fireEvent.click(eventButton('a'))
    expect(clicks).toEqual(['click'])
  })

  test('un clic sans déplacement reste un clic', () => {
    const clicks: string[] = []
    const moves: string[] = []
    setup({
      onEventMove: () => {
        moves.push('move')
      },
      onEventClick: () => clicks.push('click')
    })

    startDrag(eventButton('a'))
    stopDrag()
    fireEvent.click(eventButton('a'))

    expect(moves).toEqual([])
    expect(clicks).toEqual(['click'])
  })

  test('un relâchement hors de la grille sans case survolée ne déplace rien', () => {
    const moves: string[] = []
    setup({ onEventMove: (_event, range) => moves.push(describeRange(range)) })

    startDrag(eventButton('a'))
    fireEvent.pointerCancel(window)

    expect(moves).toEqual([])
  })

  test('le glisser d’un événement ne crée pas de sélection de plage', () => {
    const ranges: string[] = []
    setup({
      onEventMove: () => {},
      onRangeSelect: () => ranges.push('range')
    })

    startDrag(eventButton('a'))
    fireEvent.pointerEnter(slot('2026-12-17-14'))
    stopDrag()

    expect(ranges).toEqual([])
  })

  test('un événement à cheval sur minuit n’est pas déplaçable', () => {
    render(
      <WeekView
        date={wednesday}
        events={events}
        startHour={0}
        endHour={18}
        hourHeight={44}
        onEventMove={() => {}}
        onEventResize={() => {}}
      />
    )

    expect(eventButton('night')).toBeTruthy()
    expect(handle('night')).toBeNull()
    expect(eventButton('night').className).not.toContain('cursor-grab')
    expect(handle('a')).toBeTruthy()
  })

  test('après 4 px de mouvement, les événements laissent passer le pointeur', () => {
    setup({ onEventMove: () => {} })

    startDrag(eventButton('a'))
    fireEvent.pointerMove(window, { clientX: 0, clientY: 20 })

    expect(eventButton('a').className).toContain('pointer-events-none')
  })
})

describe('WeekView — redimensionnement', () => {
  test('la poignée basse change l’heure de fin', () => {
    const resizes: string[] = []
    setup({
      onEventResize: (_event, range) => resizes.push(describeRange(range))
    })

    startDrag(handle('a'))
    fireEvent.pointerEnter(slot('2026-12-16-13'))
    stopDrag()

    expect(resizes).toEqual(['16 9:30→16 14:00'])
  })

  test('réduire en dessous du début ne remonte rien', () => {
    const resizes: string[] = []
    setup({
      onEventResize: (_event, range) => resizes.push(describeRange(range))
    })

    startDrag(handle('a'))
    fireEvent.pointerEnter(slot('2026-12-16-8'))
    stopDrag()

    expect(resizes).toEqual([])
  })

  test('la poignée est masquée sans callback', () => {
    setup({ onEventMove: () => {} })

    expect(handle('a')).toBeNull()
  })

  test('un clic sur la poignée ne sélectionne pas l’événement', () => {
    const clicks: string[] = []
    setup({
      onEventResize: () => {},
      onEventClick: () => clicks.push('click')
    })

    startDrag(handle('a'))
    stopDrag()
    fireEvent.click(handle('a'))

    expect(clicks).toEqual([])
  })
})

describe('WeekView — aperçu du glisser', () => {
  test('un aperçu flottant suit le pointeur avec l’horaire d’arrivée', () => {
    setup({ onEventMove: () => {} })

    startDrag(eventButton('a'))
    fireEvent.pointerEnter(slot('2026-12-17-14'))
    fireEvent.pointerMove(window, { clientX: 40, clientY: 30 })
    expect(screen.getByText('2:30 PM – 4:00 PM')).toBeTruthy()
    expect(eventButton('a').className).toContain('opacity-60')
  })

  test('sans déplacement au-delà du seuil, pas d’aperçu', () => {
    setup({ onEventMove: () => {} })

    startDrag(eventButton('a'))
    fireEvent.pointerEnter(slot('2026-12-17-14'))
    fireEvent.pointerMove(window, { clientX: 2, clientY: 2 })

    expect(screen.queryByText('2:30 PM – 4:00 PM')).toBeNull()
  })
})

describe('WeekView — sans callbacks', () => {
  test('aucune poignée et aucun curseur de déplacement', () => {
    setup()

    expect(handle('a')).toBeNull()
    expect(eventButton('a').className).not.toContain('cursor-grab')
    expect(screen.getByTitle('Consultation')).toBeTruthy()
  })
})
