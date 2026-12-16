import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

import { cn } from '@rouftomb/core'
import type { Translator } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'
import type { NormalizedEvent } from '../types'

/** Valeurs remontées par `EventEditorDialog`. */
export interface EventDraft {
  title: string
  start: Date
  end: Date
  allDay: boolean
}

/** Champs bruts du formulaire, exposés aux slots de personnalisation. */
export interface EventEditorFields {
  title: string
  /** `yyyy-MM-dd`. */
  startDate: string
  /** `HH:mm`. */
  startTime: string
  /** `yyyy-MM-dd`. */
  endDate: string
  /** `HH:mm`. */
  endTime: string
  allDay: boolean
}

export type EventEditorError =
  'titleRequired' | 'invalidDate' | 'endBeforeStart'

export interface EventEditorErrors {
  title?: EventEditorError
  start?: EventEditorError
  end?: EventEditorError
}

/** Contexte remis aux slots : tout ce qu'il faut pour reconstruire un champ. */
export interface EventEditorRenderContext {
  fields: EventEditorFields
  errors: EventEditorErrors
  setField: <K extends keyof EventEditorFields>(
    field: K,
    value: EventEditorFields[K]
  ) => void
  submit: () => void
  cancel: () => void
  t: Translator
  event: NormalizedEvent | null
}

/**
 * Remplacement partiel du formulaire. Chaque slot reçoit le contexte complet ;
 * un slot absent garde le rendu par défaut.
 */
export interface EventEditorSlots {
  header?: (context: EventEditorRenderContext) => ReactNode
  /** Remplace tous les champs (`title`, dates, heures, journée entière). */
  fields?: (context: EventEditorRenderContext) => ReactNode
  footer?: (context: EventEditorRenderContext) => ReactNode
}

export interface EventEditorDialogProps {
  open: boolean
  /** Événement à modifier ; absent = création. */
  event?: NormalizedEvent | null
  /** Plage proposée à la création (par exemple issue de `onRangeSelect`). */
  defaultRange?: { start: Date; end: Date } | null
  locale?: string
  /** `onSubmit` ne ferme pas le dialogue : l'appelant décide (succès, erreur…). */
  onSubmit: (draft: EventDraft) => void
  onCancel: () => void
  /** Titre du dialogue ; sinon « Nouvel événement » / « Modifier l'événement ». */
  heading?: string
  /** Libellés des actions, pour une app qui préfère « Créer » / « Abandonner ». */
  submitLabel?: string
  cancelLabel?: string
  slots?: EventEditorSlots
  className?: string
}

const pad = (value: number) => String(value).padStart(2, '0')

/** `yyyy-MM-dd` en heure locale. */
export function toDateInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** `HH:mm` en heure locale. */
export function toTimeInputValue(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** `yyyy-MM-ddTHH:mm` en heure locale, format attendu par `datetime-local`. */
export function toDateTimeInputValue(date: Date): string {
  return `${toDateInputValue(date)}T${toTimeInputValue(date)}`
}

/**
 * Combine une date et une heure locales, sans passer par `Date.parse`.
 *
 * `Date.parse('2026-02-31T09:00')` déborde silencieusement sur mars ; ici la
 * date est reconstruite champ par champ puis relue pour vérifier qu'aucun
 * débordement n'a eu lieu. Renvoie `null` sur une saisie illisible.
 */
export function parseDateTimeInput(
  dateValue: string,
  timeValue: string
): Date | null {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue)
  const time = /^(\d{2}):(\d{2})$/.exec(timeValue || '00:00')

  if (!date || !time) return null

  const year = Number(date[1])
  const month = Number(date[2])
  const day = Number(date[3])
  const hours = Number(time[1])
  const minutes = Number(time[2])
  const parsed = new Date(year, month - 1, day, hours, minutes)

  const overflow =
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day ||
    parsed.getHours() !== hours ||
    parsed.getMinutes() !== minutes

  return overflow ? null : parsed
}

function fieldsFromRange(
  start: Date,
  end: Date,
  title = '',
  allDay = false
): EventEditorFields {
  return {
    title,
    startDate: toDateInputValue(start),
    startTime: toTimeInputValue(start),
    endDate: toDateInputValue(end),
    endTime: toTimeInputValue(end),
    allDay
  }
}

/**
 * Dialogue de création/édition d'un événement.
 *
 * `<dialog>` **natif** + `showModal()` : le piège de focus, le fond inerte et
 * `Échap` viennent du navigateur, sans dépendance Radix ni CSS externe. Le
 * parent garde le contrôle : `onSubmit` reçoit un brouillon validé et c'est lui
 * qui referme (ou affiche une erreur métier).
 *
 * Le formulaire sépare **date** et **heure** de chaque borne : deux
 * `datetime-local` côte à côte débordaient horizontalement sur les petits
 * écrans, et leurs valeurs restent faciles à parser (`parseDateTimeInput`).
 *
 * Validation : titre non vide, dates lisibles, fin strictement postérieure au
 * début. `slots` permet de remplacer l'en-tête, les champs ou le pied sans
 * réimplémenter la logique de validation.
 */
export function EventEditorDialog({
  open,
  event = null,
  defaultRange = null,
  locale,
  onSubmit,
  onCancel,
  heading,
  submitLabel,
  cancelLabel,
  slots,
  className
}: EventEditorDialogProps) {
  const t = useViewTranslator(locale)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closingByEffect = useRef(false)
  const titleId = useId()

  const [fields, setFields] = useState<EventEditorFields>(() =>
    fieldsFromRange(new Date(), new Date(Date.now() + 60 * 60 * 1000))
  )
  const [errors, setErrors] = useState<EventEditorErrors>({})

  const rangeStart = defaultRange?.start.getTime() ?? null
  const rangeEnd = defaultRange?.end.getTime() ?? null

  // Ouvre/ferme le dialogue natif selon la prop. `showModal` absent (SSR, vieux
  // navigateur, happy-dom) : repli sur l'attribut `open`.
  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) return

    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    } else if (!open && dialog.open) {
      closingByEffect.current = true

      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  // À chaque ouverture, repartir des valeurs courantes.
  useEffect(() => {
    if (!open) return

    const start =
      event?.start ?? (rangeStart ? new Date(rangeStart) : new Date())
    const end =
      event?.end ??
      (rangeEnd
        ? new Date(rangeEnd)
        : new Date(start.getTime() + 60 * 60 * 1000))

    setFields(fieldsFromRange(start, end, event?.title ?? '', event?.allDay))
    setErrors({})
    // Les dates sont capturées par `getTime()` : pas de boucle sur l'identité
    // des objets `Date` fournis par l'appelant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event, rangeStart, rangeEnd])

  const setField = <K extends keyof EventEditorFields>(
    field: K,
    value: EventEditorFields[K]
  ) => {
    setFields(current => ({ ...current, [field]: value }))
    setErrors({})
  }

  const normalizeDraft = () => {
    const next: EventEditorErrors = {}
    const start = fields.allDay
      ? parseDateTimeInput(fields.startDate, '00:00')
      : parseDateTimeInput(fields.startDate, fields.startTime)
    const end = fields.allDay
      ? parseDateTimeInput(fields.endDate, '23:59')
      : parseDateTimeInput(fields.endDate, fields.endTime)

    if (fields.title.trim() === '') next.title = 'titleRequired'
    if (!start) next.start = 'invalidDate'
    if (!end) next.end = 'invalidDate'

    if (!next.start && !next.end && start && end) {
      if (fields.allDay) {
        start.setHours(0, 0, 0, 0)
        end.setHours(23, 59, 59, 999)
      }

      if (end.getTime() <= start.getTime()) next.end = 'endBeforeStart'
    }

    return { next, start, end }
  }

  const submit = () => {
    const { next, start, end } = normalizeDraft()

    setErrors(next)

    if (next.title || next.start || next.end || !start || !end) return

    onSubmit({ title: fields.title.trim(), start, end, allDay: fields.allDay })
  }

  const cancel = () => {
    setErrors({})
    onCancel()
  }

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault()
    submit()
  }

  const context: EventEditorRenderContext = {
    fields,
    errors,
    setField,
    submit,
    cancel,
    t,
    event
  }

  const inputClass =
    'w-full min-w-0 rounded-[var(--rt-radius-sm,0.25rem)] border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)] px-2 py-1.5 text-sm font-normal text-[var(--rt-color-foreground,#0f172a)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rt-color-focus,#93c5fd)] disabled:cursor-not-allowed disabled:opacity-60'

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (closingByEffect.current) {
          closingByEffect.current = false
          return
        }

        onCancel()
      }}
      className={cn(
        'm-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-[var(--rt-radius-lg,0.75rem)] border border-[var(--rt-color-border,#e2e8f0)]',
        'bg-[var(--rt-color-surface,#ffffff)] p-0 text-[var(--rt-color-foreground,#0f172a)] backdrop:bg-black/30',
        className
      )}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-4 p-4 sm:p-5"
      >
        {slots?.header ? (
          slots.header(context)
        ) : (
          <h2 id={titleId} className="text-base font-semibold">
            {heading ?? (event ? t('editEvent') : t('createEvent'))}
          </h2>
        )}

        {slots?.fields ? (
          <>
            {slots.fields(context)}
            {errors.title || errors.start || errors.end ? (
              <p
                role="alert"
                className="text-xs text-[var(--rt-color-danger,#dc2626)]"
              >
                {t((errors.title ?? errors.start ?? errors.end) as string)}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <label
                htmlFor={`${titleId}-title`}
                className="text-xs font-medium text-[var(--rt-color-foreground-muted,#64748b)]"
              >
                {t('eventTitle')}
              </label>
              <input
                id={`${titleId}-title`}
                autoFocus
                value={fields.title}
                onChange={changeEvent =>
                  setField('title', changeEvent.target.value)
                }
                aria-required="true"
                aria-invalid={errors.title ? true : undefined}
                aria-describedby={
                  errors.title ? `${titleId}-title-error` : undefined
                }
                className={inputClass}
              />
              {errors.title ? (
                <p
                  id={`${titleId}-title-error`}
                  role="alert"
                  className="text-xs text-[var(--rt-color-danger,#dc2626)]"
                >
                  {t(errors.title)}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <fieldset className="flex min-w-0 flex-col gap-2 rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] p-3">
                <legend className="px-1 text-xs font-medium text-[var(--rt-color-foreground-muted,#64748b)]">
                  {t('start')}
                </legend>
                <label className="flex min-w-0 flex-col gap-1 text-xs text-[var(--rt-color-foreground-muted,#64748b)]">
                  {t('date')}
                  <input
                    type="date"
                    value={fields.startDate}
                    onChange={changeEvent =>
                      setField('startDate', changeEvent.target.value)
                    }
                    aria-invalid={errors.start ? true : undefined}
                    className={inputClass}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs text-[var(--rt-color-foreground-muted,#64748b)]">
                  {t('time')}
                  <input
                    type="time"
                    value={fields.startTime}
                    disabled={fields.allDay}
                    onChange={changeEvent =>
                      setField('startTime', changeEvent.target.value)
                    }
                    className={inputClass}
                  />
                </label>
                {errors.start ? (
                  <p
                    role="alert"
                    className="text-xs text-[var(--rt-color-danger,#dc2626)]"
                  >
                    {t(errors.start)}
                  </p>
                ) : null}
              </fieldset>

              <fieldset className="flex min-w-0 flex-col gap-2 rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] p-3">
                <legend className="px-1 text-xs font-medium text-[var(--rt-color-foreground-muted,#64748b)]">
                  {t('end')}
                </legend>
                <label className="flex min-w-0 flex-col gap-1 text-xs text-[var(--rt-color-foreground-muted,#64748b)]">
                  {t('date')}
                  <input
                    type="date"
                    value={fields.endDate}
                    onChange={changeEvent =>
                      setField('endDate', changeEvent.target.value)
                    }
                    aria-invalid={errors.end ? true : undefined}
                    className={inputClass}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs text-[var(--rt-color-foreground-muted,#64748b)]">
                  {t('time')}
                  <input
                    type="time"
                    value={fields.endTime}
                    disabled={fields.allDay}
                    onChange={changeEvent =>
                      setField('endTime', changeEvent.target.value)
                    }
                    className={inputClass}
                  />
                </label>
                {errors.end ? (
                  <p
                    role="alert"
                    className="text-xs text-[var(--rt-color-danger,#dc2626)]"
                  >
                    {t(errors.end)}
                  </p>
                ) : null}
              </fieldset>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={fields.allDay}
                onChange={changeEvent =>
                  setField('allDay', changeEvent.target.checked)
                }
              />
              {t('allDay')}
            </label>
          </>
        )}

        {slots?.footer ? (
          slots.footer(context)
        ) : (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={cancel}
              className="rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] px-3 py-1.5 text-sm hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
            >
              {cancelLabel ?? t('cancel')}
            </button>
            <button
              type="submit"
              className="rounded-[var(--rt-radius-md,0.5rem)] bg-[var(--rt-color-primary,#2563eb)] px-3 py-1.5 text-sm font-medium text-[var(--rt-color-primary-foreground,#ffffff)]"
            >
              {submitLabel ?? t('save')}
            </button>
          </div>
        )}
      </form>
    </dialog>
  )
}
