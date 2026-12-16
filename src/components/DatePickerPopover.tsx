import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import {
  addDays,
  addMonths,
  cn,
  endOfWeek,
  formatDate,
  formatMonthYear,
  getMonthMatrix,
  getWeekdayNames,
  isRtl,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  toDateKey
} from '@rouftomb/core'
import type { WeekStartsOn } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'

export interface DatePickerPopoverProps {
  /** Date sélectionnée (mise en évidence à l'ouverture). */
  date: Date
  locale?: string
  weekStartsOn?: WeekStartsOn
  onSelect: (date: Date) => void
  /** Libellé du bouton déclencheur. Défaut : « choisir une date ». */
  label?: string
  className?: string
}

/**
 * Bouton + panneau de sélection de date.
 *
 * Volontairement autonome (pas de `react-day-picker`) : la grille réutilise
 * `getMonthMatrix` de `@rouftomb/core`, donc elle suit le début de semaine, les
 * libellés et les tokens `--rt-*` comme les vues, sans feuille de style à
 * importer.
 *
 * Le panneau n'est pas modal (`aria-modal="false"`) : il ne bloque pas la page,
 * se ferme sur `Échap` ou sur un clic extérieur, et rend le focus au bouton.
 * Une seule case est tabulable, les flèches déplacent le curseur — comme dans
 * la grille du mois.
 */
export function DatePickerPopover({
  date,
  locale,
  weekStartsOn = 1,
  onSelect,
  label,
  className
}: DatePickerPopoverProps) {
  const t = useViewTranslator(locale)
  const [open, setOpen] = useState(false)
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(date))
  const [focusedKey, setFocusedKey] = useState(() => toDateKey(date))
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const rtl = isRtl(locale)

  const weeks = useMemo(
    () => getMonthMatrix(viewMonth, weekStartsOn),
    [viewMonth, weekStartsOn]
  )

  const weekdays = useMemo(
    () => getWeekdayNames(locale, { style: 'narrow', weekStartsOn }),
    [locale, weekStartsOn]
  )

  const close = (restoreFocus = true) => {
    setOpen(false)

    if (restoreFocus) triggerRef.current?.focus()
  }

  // À l'ouverture, le panneau repart de la date sélectionnée et prend le focus.
  useEffect(() => {
    if (!open) return

    setViewMonth(startOfMonth(date))
    setFocusedKey(toDateKey(date))

    const panel = panelRef.current

    panel
      ?.querySelector<HTMLButtonElement>(`[data-day="${toDateKey(date)}"]`)
      ?.focus()
    // `date` à l'ouverture seulement : un changement de sélection referme le
    // panneau, donc pas de boucle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Clic extérieur : fermer sans reprendre le focus (l'utilisateur clique
  // ailleurs, c'est lui qui décide où va le focus).
  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: Event) => {
      const root = rootRef.current

      if (!root) return
      if (event.target instanceof Node && root.contains(event.target)) return

      close(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)

    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  const activeKey = focusedKey

  useEffect(() => {
    if (!open) return

    panelRef.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${activeKey}"]`)
      ?.focus()
  }, [activeKey, open, weeks])

  const goToMonth = (delta: number) => {
    setViewMonth(month => addMonths(month, delta))
  }

  // Déplacer le curseur au clavier ; le panneau suit quand on franchit un mois.
  // (Ne pas déduire le mois du curseur dans un effet : les boutons de mois
  // changeraient la vue puis seraient ramenés en arrière.)
  const setCursor = (next: Date) => {
    setFocusedKey(toDateKey(next))

    if (toDateKey(startOfMonth(next)) !== toDateKey(viewMonth)) {
      setViewMonth(startOfMonth(next))
    }
  }

  const select = (day: Date) => {
    onSelect(day)
    close()
  }

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    day: Date
  ) => {
    const back = rtl ? 1 : -1
    const forward = rtl ? -1 : 1

    const move = (offset: number) => {
      event.preventDefault()
      setCursor(addDays(day, offset))
    }

    switch (event.key) {
      case 'ArrowLeft':
        move(back)
        break
      case 'ArrowRight':
        move(forward)
        break
      case 'ArrowUp':
        move(-7)
        break
      case 'ArrowDown':
        move(7)
        break
      case 'Home':
        event.preventDefault()
        setCursor(startOfWeek(day, weekStartsOn))
        break
      case 'End':
        event.preventDefault()
        setCursor(endOfWeek(day, weekStartsOn))
        break
      case 'PageUp':
        event.preventDefault()
        setCursor(addMonths(day, -1))
        break
      case 'PageDown':
        event.preventDefault()
        setCursor(addMonths(day, 1))
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        select(day)
        break
      case 'Escape':
        event.preventDefault()
        close()
        break
      default:
        break
    }
  }

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label ?? t('selectDate')}
        title={label ?? t('selectDate')}
        onClick={() => setOpen(value => !value)}
        className="rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] px-2 py-1 text-sm leading-none hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
      >
        <span aria-hidden="true">▦</span>
      </button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-label={label ?? t('selectDate')}
          className="absolute z-20 mt-1 w-64 origin-top rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)] p-2 start-0"
        >
          <div className="mb-1 flex items-center justify-between">
            <button
              type="button"
              aria-label={t('previous')}
              title={t('previous')}
              onClick={() => goToMonth(-1)}
              className="rounded-[var(--rt-radius-sm,0.25rem)] px-2 py-0.5 text-sm hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
            >
              <span aria-hidden="true">‹</span>
            </button>
            <span aria-live="polite" className="text-sm font-medium">
              {formatMonthYear(viewMonth, locale)}
            </span>
            <button
              type="button"
              aria-label={t('next')}
              title={t('next')}
              onClick={() => goToMonth(1)}
              className="rounded-[var(--rt-radius-sm,0.25rem)] px-2 py-0.5 text-sm hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
            >
              <span aria-hidden="true">›</span>
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {weekdays.map((weekday, index) => (
              <div
                key={`${weekday}-${index}`}
                aria-hidden="true"
                className="py-0.5 text-center text-[10px] font-medium text-[var(--rt-color-foreground-muted,#64748b)]"
              >
                {weekday}
              </div>
            ))}

            {weeks.flat().map(day => {
              const key = toDateKey(day)
              const outside = !isSameMonth(day, viewMonth)
              const selected = isSameDay(day, date)

              return (
                <button
                  key={key}
                  type="button"
                  data-day={key}
                  tabIndex={key === activeKey ? 0 : -1}
                  aria-current={isToday(day) ? 'date' : undefined}
                  aria-label={formatDate(day, locale, { dateStyle: 'full' })}
                  onClick={() => select(day)}
                  onKeyDown={event => handleKeyDown(event, day)}
                  className={cn(
                    'flex h-7 items-center justify-center rounded-[var(--rt-radius-full,9999px)] text-xs tabular-nums',
                    outside
                      ? 'text-[var(--rt-color-foreground-muted,#64748b)]'
                      : 'text-[var(--rt-color-foreground,#0f172a)]',
                    selected
                      ? 'bg-[var(--rt-color-primary,#2563eb)] text-[var(--rt-color-primary-foreground,#ffffff)]'
                      : 'hover:bg-[var(--rt-color-surface-muted,#f8fafc)]',
                    isToday(day) && !selected
                      ? 'ring-1 ring-inset ring-[var(--rt-color-primary,#2563eb)]'
                      : ''
                  )}
                >
                  {day.getDate()}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
