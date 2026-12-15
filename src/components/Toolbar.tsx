import type { ReactNode } from 'react'

import {
  addDays,
  cn,
  endOfWeek,
  formatDate,
  formatMonthYear,
  startOfWeek
} from '@rouftomb/core'
import type { WeekStartsOn } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'
import type { SchedulerView } from '../views'
import { DatePickerPopover } from './DatePickerPopover'

export interface SchedulerToolbarProps {
  date: Date
  view: SchedulerView
  /** Vues proposées dans le sélecteur, dans l'ordre d'affichage. */
  views?: readonly SchedulerView[]
  locale?: string
  weekStartsOn?: WeekStartsOn
  /** Nombre de jours couverts par le titre en vue agenda. Défaut : 7. */
  agendaDays?: number
  /** `-1` précédent, `0` aujourd'hui, `1` suivant. */
  onNavigate?: (direction: -1 | 0 | 1) => void
  /** Date choisie dans le sélecteur ; sans callback, le sélecteur est masqué. */
  onDateChange?: (date: Date) => void
  /** Texte de recherche contrôlé ; sans callback, le champ est masqué. */
  searchValue?: string
  onSearchChange?: (value: string) => void
  onViewChange?: (view: SchedulerView) => void
  /** Contenu ajouté à la fin de la barre (boutons propres à l'application). */
  extra?: ReactNode
  className?: string
}

/**
 * En-tête du scheduler : titre de la période, navigation et sélecteur de vue.
 *
 * Le titre suit la vue (`décembre 2026`, `14 – 20 déc. 2026`, `mardi 15
 * décembre 2026`, `15 – 21 déc. 2026` en agenda) et les libellés viennent du traducteur courant. Le sélecteur
 * de date n'apparaît que si `onDateChange` est fourni : sans callback il ne
 * pourrait rien faire.
 */
export function SchedulerToolbar({
  date,
  view,
  views = ['month'],
  locale,
  weekStartsOn = 1,
  agendaDays = 7,
  onNavigate,
  onDateChange,
  searchValue = '',
  onSearchChange,
  onViewChange,
  extra,
  className
}: SchedulerToolbarProps) {
  const t = useViewTranslator(locale)

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2',
        'text-[var(--rt-color-foreground,#0f172a)]',
        className
      )}
    >
      <div className="flex items-center gap-1">
        <ToolbarButton
          label={t('previous')}
          glyph="‹"
          onClick={() => onNavigate?.(-1)}
        />
        <button
          type="button"
          onClick={() => onNavigate?.(0)}
          className="rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] px-2 py-1 text-sm font-medium hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
        >
          {t('today')}
        </button>
        <ToolbarButton
          label={t('next')}
          glyph="›"
          onClick={() => onNavigate?.(1)}
        />
        {onDateChange ? (
          <DatePickerPopover
            date={date}
            locale={locale}
            weekStartsOn={weekStartsOn}
            onSelect={onDateChange}
          />
        ) : null}
      </div>

      <h2
        aria-live="polite"
        className="order-first w-full text-base font-semibold sm:order-none sm:w-auto"
      >
        {getViewTitle(view, date, locale, weekStartsOn, agendaDays)}
      </h2>

      <div className="flex flex-wrap items-center gap-2">
        {onSearchChange ? (
          <input
            type="search"
            value={searchValue}
            onChange={event => onSearchChange(event.target.value)}
            placeholder={t('search')}
            aria-label={t('search')}
            className="w-40 rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)] px-2 py-1 text-sm placeholder:text-[var(--rt-color-foreground-muted,#64748b)]"
          />
        ) : null}

        {views.length > 1 && (
          <div
            role="group"
            aria-label={t('viewSwitcher')}
            className="flex items-center gap-1 rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] p-0.5"
          >
          {views.map(option => (
            <button
              key={option}
              type="button"
              aria-pressed={option === view}
              onClick={() => onViewChange?.(option)}
              className={cn(
                'rounded-[var(--rt-radius-sm,0.25rem)] px-2 py-1 text-sm',
                option === view
                  ? 'bg-[var(--rt-color-primary,#2563eb)] text-[var(--rt-color-primary-foreground,#ffffff)]'
                  : 'hover:bg-[var(--rt-color-surface-muted,#f8fafc)]'
              )}
            >
              {t(option)}
            </button>
            ))}
          </div>
        )}

        {extra}
      </div>
    </div>
  )
}

interface ToolbarButtonProps {
  label: string
  glyph: string
  onClick: () => void
}

function ToolbarButton({ label, glyph, onClick }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)] px-2 py-1 text-sm leading-none hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  )
}

/** Titre de la période affichée, dépendant de la vue. */
export function getViewTitle(
  view: SchedulerView,
  date: Date,
  locale?: string,
  weekStartsOn: WeekStartsOn = 1,
  agendaDays = 7
): string {
  switch (view) {
    case 'day':
      return formatDate(date, locale, { dateStyle: 'full' })
    case 'agenda': {
      if (agendaDays <= 1) return formatDate(date, locale, { dateStyle: 'full' })

      const last = addDays(date, agendaDays - 1)

      return `${formatDate(date, locale, { day: 'numeric', month: 'short' })} – ${formatDate(last, locale, { day: 'numeric', month: 'short', year: 'numeric' })}`
    }
    case 'week':
    case 'timeline': {
      const start = startOfWeek(date, weekStartsOn)
      const end = endOfWeek(date, weekStartsOn)

      return `${formatDate(start, locale, { day: 'numeric', month: 'short' })} – ${formatDate(end, locale, { day: 'numeric', month: 'short', year: 'numeric' })}`
    }
    case 'month':
    default:
      return formatMonthYear(date, locale)
  }
}
