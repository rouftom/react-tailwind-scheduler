import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import {
  EventEditorDialog,
  toDateTimeInputValue
} from '../components/EventEditorDialog'
import { normalizeEvents } from '../normalize'
import type { EventDraft } from '../components/EventEditorDialog'

afterEach(cleanup)

const start = new Date(2026, 11, 16, 9, 0)
const end = new Date(2026, 11, 16, 10, 30)

const noop = () => {}

const dialog = () => document.querySelector('dialog') as HTMLDialogElement

describe('toDateTimeInputValue', () => {
  test('formate en heure locale, sans secondes', () => {
    expect(toDateTimeInputValue(new Date(2026, 0, 5, 7, 4))).toBe('2026-01-05T07:04')
  })
})

describe('EventEditorDialog', () => {
  test('crée : plage préremplie et dialogue ouvert', () => {
    render(
      <EventEditorDialog
        open
        defaultRange={{ start, end }}
        onSubmit={noop}
        onCancel={noop}
      />
    )

    expect(dialog().open).toBe(true)
    expect(dialog().hasAttribute('open')).toBe(true)
    expect(screen.getByRole('heading').textContent).toBe('New event')
    expect((screen.getByLabelText('Start') as HTMLInputElement).value).toBe(
      '2026-12-16T09:00'
    )
    expect((screen.getByLabelText('End') as HTMLInputElement).value).toBe(
      '2026-12-16T10:30'
    )
  })

  test('remonte un brouillon validé', () => {
    const drafts: EventDraft[] = []

    render(
      <EventEditorDialog
        open
        defaultRange={{ start, end }}
        onSubmit={draft => drafts.push(draft)}
        onCancel={noop}
      />
    )

    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: '  Consultation  ' }
    })
    fireEvent.change(screen.getByLabelText('End'), {
      target: { value: '2026-12-16T11:15' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(drafts).toHaveLength(1)
    expect(drafts[0].title).toBe('Consultation')
    expect(drafts[0].allDay).toBe(false)
    expect(toDateTimeInputValue(drafts[0].start)).toBe('2026-12-16T09:00')
    expect(toDateTimeInputValue(drafts[0].end)).toBe('2026-12-16T11:15')
  })

  test('refuse un titre vide', () => {
    const drafts: EventDraft[] = []

    render(
      <EventEditorDialog
        open
        defaultRange={{ start, end }}
        onSubmit={draft => drafts.push(draft)}
        onCancel={noop}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(drafts).toEqual([])
    expect(screen.getByRole('alert').textContent).toBe('A title is required.')
    expect(
      (screen.getByLabelText('Title') as HTMLInputElement).getAttribute(
        'aria-invalid'
      )
    ).toBe('true')
  })

  test('refuse une fin antérieure au début', () => {
    const drafts: EventDraft[] = []

    render(
      <EventEditorDialog
        open
        defaultRange={{ start, end }}
        onSubmit={draft => drafts.push(draft)}
        onCancel={noop}
      />
    )

    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Inversé' }
    })
    fireEvent.change(screen.getByLabelText('End'), {
      target: { value: '2026-12-16T08:00' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(drafts).toEqual([])
    expect(screen.getByRole('alert').textContent).toBe(
      'The end must be after the start.'
    )
  })

  test('la case journée entière passe dans le brouillon', () => {
    const drafts: EventDraft[] = []

    render(
      <EventEditorDialog
        open
        defaultRange={{ start, end }}
        onSubmit={draft => drafts.push(draft)}
        onCancel={noop}
      />
    )

    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Férié' }
    })
    fireEvent.click(screen.getByLabelText('All day'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(drafts[0].allDay).toBe(true)
  })

  test('édition : valeurs et titre de l’événement existant', () => {
    const [event] = normalizeEvents([
      {
        id: 'a',
        title: 'Consultation',
        start: '2026-12-16T09:00:00',
        end: '2026-12-16T10:00:00'
      }
    ]).events

    render(
      <EventEditorDialog open event={event} onSubmit={noop} onCancel={noop} />
    )

    expect(screen.getByRole('heading').textContent).toBe('Edit event')
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(
      'Consultation'
    )
  })

  test('Annuler et Échap remontent onCancel', () => {
    let cancelled = 0

    render(
      <EventEditorDialog
        open
        defaultRange={{ start, end }}
        onSubmit={noop}
        onCancel={() => {
          cancelled += 1
        }}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent(dialog(), new Event('close'))

    expect(cancelled).toBe(2)
  })

  test('se referme quand open passe à false', () => {
    const { rerender } = render(
      <EventEditorDialog
        open
        defaultRange={{ start, end }}
        onSubmit={noop}
        onCancel={noop}
      />
    )

    expect(dialog().open).toBe(true)

    rerender(
      <EventEditorDialog
        open={false}
        defaultRange={{ start, end }}
        onSubmit={noop}
        onCancel={noop}
      />
    )

    expect(dialog().open).toBe(false)
  })

  test('libellés traduits', () => {
    render(
      <EventEditorDialog
        open
        locale="fr-FR"
        defaultRange={{ start, end }}
        onSubmit={noop}
        onCancel={noop}
      />
    )

    expect(screen.getByRole('heading').textContent).toBe('Nouvel événement')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(screen.getByRole('alert').textContent).toBe('Un titre est requis.')
  })
})
