import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { cn } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'
import type { NormalizedEvent } from '../types'

/** Valeurs remontées par `EventEditorDialog`. */
export interface EventDraft {
  title: string
  start: Date
  end: Date
  allDay: boolean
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
  className?: string
}

/** `yyyy-MM-ddTHH:mm` en heure locale, format attendu par `datetime-local`. */
export function toDateTimeInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toDraftDate(value: string): Date | null {
  const parsed = new Date(value)

  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * Dialogue de création/édition d'un événement.
 *
 * `<dialog>` **natif** + `showModal()` : le piège de focus, le fond inerte et
 * `Échap` viennent du navigateur, sans dépendance Radix ni CSS externe. Le
 * parent garde le contrôle : `onSubmit` reçoit un brouillon validé et c'est lui
 * qui referme (ou affiche une erreur métier).
 *
 * Validation minimale : titre non vide, fin postérieure au début.
 */
export function EventEditorDialog({
  open,
  event = null,
  defaultRange = null,
  locale,
  onSubmit,
  onCancel,
  className
}: EventEditorDialogProps) {
  const t = useViewTranslator(locale)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const errorId = useId()

  const [title, setTitle] = useState('')
  const [startValue, setStartValue] = useState('')
  const [endValue, setEndValue] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [errorKey, setErrorKey] = useState<'titleRequired' | 'endBeforeStart' | null>(
    null
  )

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
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  // À chaque ouverture, repartir des valeurs courantes.
  useEffect(() => {
    if (!open) return

    const start = event?.start ?? (rangeStart ? new Date(rangeStart) : new Date())
    const end =
      event?.end ??
      (rangeEnd ? new Date(rangeEnd) : new Date(start.getTime() + 60 * 60 * 1000))

    setTitle(event?.title ?? '')
    setStartValue(toDateTimeInputValue(start))
    setEndValue(toDateTimeInputValue(end))
    setAllDay(event?.allDay ?? false)
    setErrorKey(null)
    // Les dates sont capturées par `getTime()` : pas de boucle sur l'identité
    // des objets `Date` fournis par l'appelant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event, rangeStart, rangeEnd])

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault()

    if (title.trim() === '') {
      setErrorKey('titleRequired')
      return
    }

    const start = toDraftDate(startValue)
    const end = toDraftDate(endValue)

    if (!start || !end || end.getTime() < start.getTime()) {
      setErrorKey('endBeforeStart')
      return
    }

    setErrorKey(null)
    onSubmit({ title: title.trim(), start, end, allDay })
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onCancel}
      className={cn(
        'm-auto w-full max-w-sm rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)]',
        'bg-[var(--rt-color-surface,#ffffff)] p-0 text-[var(--rt-color-foreground,#0f172a)] backdrop:bg-black/30',
        className
      )}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-4">
        <h2 id={titleId} className="text-base font-semibold">
          {event ? t('editEvent') : t('createEvent')}
        </h2>

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--rt-color-foreground-muted,#64748b)]">
          {t('eventTitle')}
          <input
            value={title}
            onChange={changeEvent => setTitle(changeEvent.target.value)}
            aria-required="true"
            aria-invalid={errorKey === 'titleRequired' || undefined}
            aria-describedby={errorKey ? errorId : undefined}
            className="rounded-[var(--rt-radius-sm,0.25rem)] border border-[var(--rt-color-border,#e2e8f0)] px-2 py-1 text-sm font-normal text-[var(--rt-color-foreground,#0f172a)]"
          />
        </label>

        <div className="flex gap-2">
          <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-[var(--rt-color-foreground-muted,#64748b)]">
            {t('start')}
            <input
              type="datetime-local"
              value={startValue}
              onChange={changeEvent => setStartValue(changeEvent.target.value)}
              className="rounded-[var(--rt-radius-sm,0.25rem)] border border-[var(--rt-color-border,#e2e8f0)] px-2 py-1 text-sm font-normal text-[var(--rt-color-foreground,#0f172a)]"
            />
          </label>
          <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-[var(--rt-color-foreground-muted,#64748b)]">
            {t('end')}
            <input
              type="datetime-local"
              value={endValue}
              onChange={changeEvent => setEndValue(changeEvent.target.value)}
              className="rounded-[var(--rt-radius-sm,0.25rem)] border border-[var(--rt-color-border,#e2e8f0)] px-2 py-1 text-sm font-normal text-[var(--rt-color-foreground,#0f172a)]"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={allDay}
            onChange={changeEvent => setAllDay(changeEvent.target.checked)}
          />
          {t('allDay')}
        </label>

        {errorKey ? (
          <p
            id={errorId}
            role="alert"
            className="text-xs text-[var(--rt-color-danger,#dc2626)]"
          >
            {t(errorKey)}
          </p>
        ) : null}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] px-3 py-1 text-sm hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            className="rounded-[var(--rt-radius-md,0.5rem)] bg-[var(--rt-color-primary,#2563eb)] px-3 py-1 text-sm font-medium text-[var(--rt-color-primary-foreground,#ffffff)]"
          >
            {t('save')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
