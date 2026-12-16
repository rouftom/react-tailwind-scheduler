import { describe, expect, test } from 'bun:test'

import { normalizeEvents } from '../normalize'
import { eventsToCsv, eventsToPdf, PDF_LINES_PER_PAGE } from '../export'
import type { NormalizedEvent } from '../types'

const events = normalizeEvents([
  {
    id: 'a',
    title: 'Consultation, "suivi"',
    start: '2026-12-15T09:00:00',
    end: '2026-12-15T10:30:00',
    groupLabel: 'Dr Murphy',
    user: 'Dr Murphy',
    attendees: [{ name: 'Shaun' }, { name: 'Aïssa' }]
  },
  {
    id: 2,
    title: 'Congé',
    start: '2026-12-16',
    allDay: true,
    meta: { description: 'Férié' }
  }
]).events

describe('export CSV', () => {
  test('écrit l en-tête et une ligne par événement, avec guillemets échappés', () => {
    const csv = eventsToCsv(events)
    const lines = csv.split('\r\n')

    expect(lines[0]).toBe(
      'id,title,start,end,allDay,groupLabel,user,color,attendees'
    )
    expect(lines[1]).toContain('a,"Consultation, ""suivi""",')
    expect(lines[1]).toContain(',Dr Murphy,Dr Murphy,,Shaun; Aïssa')
    expect(lines[2]).toContain('2,Congé,')
    expect(lines[2]).toContain(',true,,,')
    expect(csv.endsWith('\r\n')).toBe(true)
  })
})

describe('export PDF', () => {
  test('produit un PDF valide avec le titre et les événements', () => {
    const bytes = eventsToPdf(events, { title: 'Agenda' })
    const text = new TextDecoder('latin1').decode(bytes)

    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/Type /Catalog')
    expect(text).toContain('(Agenda) Tj')
    expect(text).toContain('2026-12-15 09:00 - 10:30')
    expect(text).toContain('Consultation, "suivi"')
    expect(text).toContain('Aïssa')
    expect(text).toContain('\\(all day\\)')
    expect(text).toContain('Férié')
    expect(text).toContain('%%EOF')
    expect(text).toContain('startxref')
  })

  test('pagine les longues listes', () => {
    const many: NormalizedEvent[] = Array.from(
      { length: PDF_LINES_PER_PAGE + 10 },
      (_, index) => ({
        ...events[0],
        id: `event-${index}`,
        title: `Événement ${index}`,
        meta: {}
      })
    )
    const text = new TextDecoder('latin1').decode(eventsToPdf(many))

    expect(text).toMatch(/\/Count [2-9]/)
    expect(text).toContain('Événement 0')
    expect(text).toContain(`Événement ${many.length - 1}`)
  })

  test('gère une liste vide', () => {
    const text = new TextDecoder('latin1').decode(eventsToPdf([]))

    expect(text).toContain('(No events) Tj')
  })
})
