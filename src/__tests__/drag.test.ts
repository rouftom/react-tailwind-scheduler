import { describe, expect, test } from 'bun:test'

import { moveEventRange, resizeEventRange } from '../drag'

const start = new Date(2026, 11, 16, 9, 30)
const end = new Date(2026, 11, 16, 11, 0)
const thursday = new Date(2026, 11, 17)

describe('moveEventRange', () => {
  test('garde la durée et les minutes, change jour et heure', () => {
    const range = moveEventRange(start, end, thursday, 14)

    expect(range.start.getDate()).toBe(17)
    expect(range.start.getHours()).toBe(14)
    expect(range.start.getMinutes()).toBe(30)
    expect(range.end.getHours()).toBe(16)
    expect(range.end.getMinutes()).toBe(0)
  })

  test('un déplacement dans le même jour ne touche pas la date', () => {
    const range = moveEventRange(start, end, new Date(2026, 11, 16), 7)

    expect(range.start.getDate()).toBe(16)
    expect(range.start.getHours()).toBe(7)
    expect(range.end.getHours()).toBe(9)
    expect(range.end.getMinutes()).toBe(0)
  })

  test('traverse minuit quand la fin dépasse la journée', () => {
    const range = moveEventRange(start, end, thursday, 23)

    expect(range.start.getHours()).toBe(23)
    expect(range.end.getDate()).toBe(18)
    expect(range.end.getHours()).toBe(1)
    expect(range.end.getMinutes()).toBe(0)
  })
})

describe('resizeEventRange', () => {
  test('la fin devient la borne de la case suivante', () => {
    const range = resizeEventRange(start, new Date(2026, 11, 16), 12)

    expect(range?.start).toBe(start)
    expect(range?.end.getHours()).toBe(13)
    expect(range?.end.getMinutes()).toBe(0)
  })

  test('refuse une fin qui ne suit pas le début', () => {
    expect(resizeEventRange(start, new Date(2026, 11, 16), 8)).toBeNull()
  })

  test('la case qui contient le début suffit à allonger', () => {
    const range = resizeEventRange(start, new Date(2026, 11, 16), 9)

    expect(range?.end.getHours()).toBe(10)
    expect(range?.end.getMinutes()).toBe(0)
  })

  test('accepte une fin le lendemain', () => {
    const range = resizeEventRange(start, thursday, 1)

    expect(range?.end.getDate()).toBe(17)
    expect(range?.end.getHours()).toBe(2)
  })
})
