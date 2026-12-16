import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import {
  EventEditorDialog,
  parseDateTimeInput,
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

describe('parseDateTimeInput', () => {
  test('combine date et heure locales', () => {
    const parsed = parseDateTimeInput('2026-12-16', '09:05')

    expect(parsed?.getFullYear()).toBe(2026)
    expect(parsed?.getHours()).toBe(9)
    expect(parsed?.getMinutes()).toBe(5)
  })

  test('refuse un débordement de calendrier', () => {
    expect(parseDateTimeInput('2026-02-31', '09:00')).toBeNull()
    expect(parseDateTimeInput('2026-12-16', '25:00')).toBeNull()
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

    const dates = screen.getAllByLabelText('Date') as HTMLInputElement[]
    const times = screen.getAllByLabelText('Time') as HTMLInputElement[]

    expect(dates[0].value).toBe('2026-12-16')
    expect(times[0].value).toBe('09:00')
    expect(dates[1].value).toBe('2026-12-16')
    expect(times[1].value).toBe('10:30')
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
    fireEvent.change(screen.getAllByLabelText('Time')[1], {
      target: { value: '11:15' }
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
    fireEvent.change(screen.getAllByLabelText('Time')[1], {
      target: { value: '08:00' }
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

  test('les slots remplacent les champs sans perdre la validation', () => {
    const drafts: EventDraft[] = []

    render(
      <EventEditorDialog
        open
        defaultRange={{ start, end }}
        onSubmit={draft => drafts.push(draft)}
        onCancel={noop}
        slots={{
          header: () => <h2>Mon en-tête</h2>,
          fields: ({ fields, setField, t }) => (
            <>
              <h2>{t('eventTitle')}</h2>
              <input
                aria-label="Libellé maison"
                value={fields.title}
                onChange={event => setField('title', event.target.value)}
              />
              <p>{fields.startDate}</p>
            </>
          )
        }}
      />
    )

    expect(screen.getByText('Mon en-tête')).toBeTruthy()
    expect(screen.queryByLabelText('Date')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(drafts).toEqual([])
    expect(screen.getByRole('alert').textContent).toBe('A title is required.')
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
