import { useMemo } from 'react'

import {
  cn,
  formatDate,
  formatTime,
  getMonthMatrix,
  getWeekdayNames,
  isSameMonth,
  isToday,
  toDateKey
} from '@rouftomb/core'
import type { WeekStartsOn } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'
import { groupEventsByDay } from '../layout'
import type { NormalizedEvent } from '../types'

export interface MonthViewProps {
  /** Mois affiché (le jour est ignoré). */
  date: Date
  events: NormalizedEvent[]
  locale?: string
  weekStartsOn?: WeekStartsOn
  /** Événements visibles par cellule avant le « +n ». Défaut : 3. */
  maxEventsPerDay?: number
  onEventClick?: (event: NormalizedEvent) => void
  /** Clic sur le numéro du jour. */
  onDayClick?: (date: Date) => void
  /** Remplace le comportement par défaut du « +n » (qui retombe sur `onDayClick`). */
  onShowMore?: (date: Date, events: NormalizedEvent[]) => void
  className?: string
}

function sortForDay(a: NormalizedEvent, b: NormalizedEvent): number {
  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1

  return a.start.getTime() - b.start.getTime()
}

/**
 * Vue mois : grille de 6 semaines × 7 jours, toujours 42 cases.
 *
 * Les événements sont regroupés par jour (`groupEventsByDay`), donc un événement
 * qui traverse minuit apparaît sur chacun des jours concernés. Au-delà de
 * `maxEventsPerDay`, la cellule affiche un « +n » qui délègue à `onShowMore`.
 *
 * Le rendu utilise des classes Tailwind et les variables `--rt-*` du thème :
 * l'hôte doit scanner `dist/` (`@source` en v4, `content` en v3) et injecter les
 * tokens (`tokensToCssText`). Chaque variable a un repli en dur, la vue reste
 * donc lisible sans thème.
 */
export function MonthView({
  date,
  events,
  locale,
  weekStartsOn = 1,
  maxEventsPerDay = 3,
  onEventClick,
  onDayClick,
  onShowMore,
  className
}: MonthViewProps) {
  const t = useViewTranslator(locale)
  const time = date.getTime()

  const weeks = useMemo(
    () => getMonthMatrix(new Date(time), weekStartsOn),
    // `time` capture le mois : une nouvelle `Date` identique ne recalcule pas.
    [time, weekStartsOn]
  )

  const weekdays = useMemo(
    () => getWeekdayNames(locale, { style: 'short', weekStartsOn }),
    [locale, weekStartsOn]
  )

  const byDay = useMemo(() => groupEventsByDay(events), [events])
  const visibleLimit = Math.max(1, maxEventsPerDay)

  return (
    <div
      role="grid"
      aria-label={formatDate(date, locale, { month: 'long', year: 'numeric' })}
      className={cn(
        'grid grid-cols-7 gap-px overflow-hidden rounded-[var(--rt-radius-md,0.5rem)]',
        'bg-[var(--rt-color-border,#e2e8f0)] text-[var(--rt-color-foreground,#0f172a)]',
        className
      )}
    >
      {weekdays.map((label, index) => (
        <div
          key={`${label}-${index}`}
          role="columnheader"
          className="bg-[var(--rt-color-surface-muted,#f8fafc)] px-2 py-1.5 text-center text-xs font-medium text-[var(--rt-color-foreground-muted,#64748b)]"
        >
          {label}
        </div>
      ))}

      {weeks.flat().map(day => {
        const key = toDateKey(day)
        const dayEvents = [...(byDay.get(key) ?? [])].sort(sortForDay)
        const visible = dayEvents.slice(0, visibleLimit)
        const hidden = dayEvents.length - visible.length
        const outside = !isSameMonth(day, date)
        const today = isToday(day)

        return (
          <div
            key={key}
            role="gridcell"
            aria-selected={today}
            className={cn(
              'flex min-h-24 flex-col gap-1 p-1.5 text-left align-top',
              'bg-[var(--rt-color-surface,#ffffff)]',
              outside &&
                'bg-[var(--rt-color-surface-muted,#f8fafc)] text-[var(--rt-color-foreground-muted,#64748b)]'
            )}
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => onDayClick?.(day)}
                aria-label={formatDate(day, locale, { dateStyle: 'full' })}
                className={cn(
                  'flex h-6 min-w-6 items-center justify-center rounded-[var(--rt-radius-full,9999px)] px-1 text-xs font-medium tabular-nums',
                  today
                    ? 'bg-[var(--rt-color-primary,#2563eb)] text-[var(--rt-color-primary-foreground,#ffffff)]'
                    : 'hover:bg-[var(--rt-color-surface-muted,#f8fafc)]'
                )}
              >
                {day.getDate()}
              </button>
            </div>

            {visible.length > 0 && (
              <ul className="flex flex-col gap-0.5">
                {visible.map(event => (
                  <li key={String(event.id)}>
                    <button
                      type="button"
                      onClick={() => onEventClick?.(event)}
                      title={event.title}
                      className={cn(
                        'flex w-full items-center gap-1 truncate rounded-[var(--rt-radius-sm,0.25rem)] border-l-2',
                        'bg-[var(--rt-color-surface-muted,#f8fafc)] px-1 py-0.5 text-left text-xs',
                        'hover:bg-[var(--rt-color-border,#e2e8f0)]'
                      )}
                      style={{
                        borderLeftColor:
                          event.color ?? 'var(--rt-color-primary,#2563eb)'
                      }}
                    >
                      {event.allDay ? (
                        <span className="truncate font-medium">{event.title}</span>
                      ) : (
                        <>
                          <span className="shrink-0 tabular-nums text-[var(--rt-color-foreground-muted,#64748b)]">
                            {formatTime(event.start, locale)}
                          </span>
                          <span className="truncate">{event.title}</span>
                        </>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {hidden > 0 && (
              <button
                type="button"
                title={t('more')}
                onClick={() =>
                  onShowMore
                    ? onShowMore(day, dayEvents)
                    : onDayClick?.(day)
                }
                className="self-start rounded-[var(--rt-radius-sm,0.25rem)] px-1 text-xs font-medium text-[var(--rt-color-primary,#2563eb)] hover:underline"
              >
                +{hidden} {t('more')}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
