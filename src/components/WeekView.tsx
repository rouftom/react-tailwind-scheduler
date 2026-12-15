import { useMemo } from 'react'

import {
  cn,
  formatDate,
  formatTime,
  isToday
} from '@rouftomb/core'
import type { WeekStartsOn } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'

import type { NormalizedEvent } from '../types'
import { buildWeekLayout, getHourTicks, resolveHourRange } from '../week'

export interface WeekViewProps {
  /** Semaine (ou jour) affichée. */
  date: Date
  events: NormalizedEvent[]
  locale?: string
  weekStartsOn?: WeekStartsOn
  /** 7 = vue semaine, 1 = vue jour. */
  days?: 1 | 7
  startHour?: number
  endHour?: number
  /** Hauteur d'une heure en pixels. Défaut : 44. */
  hourHeight?: number
  onEventClick?: (event: NormalizedEvent) => void
  /** Clic sur l'en-tête d'un jour. */
  onDayClick?: (date: Date) => void
  className?: string
}

const GUTTER = '4rem'

/**
 * Vue semaine / jour : grille horaire, une colonne par jour.
 *
 * Les événements sont rognés sur le jour et sur la plage horaire visible
 * (`buildWeekLayout`), puis répartis en colonnes par `layoutOverlaps` : deux
 * rendez-vous simultanés se partagent la largeur au lieu de se recouvrir.
 *
 * La grille défile verticalement (`max-h-[70vh]`) : la plage 0 h–24 h complète
 * tient dans le conteneur sans écraser les événements courts.
 */
export function WeekView({
  date,
  events,
  locale,
  weekStartsOn = 1,
  days = 7,
  startHour = 0,
  endHour = 24,
  hourHeight = 44,
  onEventClick,
  onDayClick,
  className
}: WeekViewProps) {
  const t = useViewTranslator(locale)
  const time = date.getTime()

  const columns = useMemo(
    () =>
      buildWeekLayout(events, new Date(time), {
        days,
        weekStartsOn,
        startHour,
        endHour
      }),
    // `time` + options capturent la semaine affichée.
    [events, time, days, weekStartsOn, startHour, endHour]
  )

  const range = resolveHourRange(startHour, endHour)
  const ticks = getHourTicks(range.startHour, range.endHour)
  const gridHeight = (range.endHour - range.startHour) * hourHeight
  const gridTemplateColumns = `${GUTTER} repeat(${days}, minmax(0, 1fr))`
  const hasAllDay = columns.some(column => column.allDay.length > 0)

  return (
    <div
      className={cn(
        'overflow-hidden rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)]',
        'bg-[var(--rt-color-surface,#ffffff)] text-[var(--rt-color-foreground,#0f172a)]',
        className
      )}
    >
      <div
        className="grid border-b border-[var(--rt-color-border,#e2e8f0)]"
        style={{ gridTemplateColumns }}
      >
        <div aria-hidden="true" />
        {columns.map(({ day, key }) => (
          <div
            key={key}
            className="border-l border-[var(--rt-color-border,#e2e8f0)] px-1 py-1.5 text-center"
          >
            <button
              type="button"
              onClick={() => onDayClick?.(day)}
              aria-label={formatDate(day, locale, { dateStyle: 'full' })}
              className="flex w-full flex-col items-center gap-0.5 rounded-[var(--rt-radius-sm,0.25rem)] hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
            >
              <span className="text-xs capitalize text-[var(--rt-color-foreground-muted,#64748b)]">
                {formatDate(day, locale, { weekday: days === 1 ? 'long' : 'short' })}
              </span>
              <span
                className={cn(
                  'flex h-6 min-w-6 items-center justify-center rounded-[var(--rt-radius-full,9999px)] px-1 text-sm font-medium tabular-nums',
                  isToday(day)
                    ? 'bg-[var(--rt-color-primary,#2563eb)] text-[var(--rt-color-primary-foreground,#ffffff)]'
                    : ''
                )}
              >
                {day.getDate()}
              </span>
            </button>
          </div>
        ))}
      </div>

      {hasAllDay && (
        <div
          className="grid border-b border-[var(--rt-color-border,#e2e8f0)]"
          style={{ gridTemplateColumns }}
        >
          <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-[var(--rt-color-foreground-muted,#64748b)]">
            {t('allDay')}
          </div>
          {columns.map(({ key, allDay }) => (
            <div
              key={key}
              className="flex min-h-8 flex-col gap-0.5 border-l border-[var(--rt-color-border,#e2e8f0)] p-1"
            >
              {allDay.map(event => (
                <button
                  key={String(event.id)}
                  type="button"
                  title={event.title}
                  onClick={() => onEventClick?.(event)}
                  className="truncate rounded-[var(--rt-radius-sm,0.25rem)] border-l-2 bg-[var(--rt-color-surface-muted,#f8fafc)] px-1 py-0.5 text-left text-xs hover:bg-[var(--rt-color-border,#e2e8f0)]"
                  style={{
                    borderLeftColor:
                      event.color ?? 'var(--rt-color-primary,#2563eb)'
                  }}
                >
                  {event.title}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="grid max-h-[70vh] overflow-y-auto" style={{ gridTemplateColumns }}>
        <div className="relative" style={{ height: gridHeight }}>
          {ticks.slice(0, -1).map(hour => (
            <div
              key={hour}
              className="absolute right-1 -translate-y-1/2 text-[10px] tabular-nums text-[var(--rt-color-foreground-muted,#64748b)]"
              style={{ top: (hour - range.startHour) * hourHeight }}
            >
              {formatTime(new Date(2026, 0, 1, hour), locale, {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </div>
          ))}
        </div>

        {columns.map(({ key, timed }) => (
          <div
            key={key}
            className="relative border-l border-[var(--rt-color-border,#e2e8f0)]"
            style={{ height: gridHeight }}
          >
            {ticks.map(hour => (
              <div
                key={hour}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-[var(--rt-color-border,#e2e8f0)]"
                style={{ top: (hour - range.startHour) * hourHeight }}
              />
            ))}

            {timed.map(
              ({ event, column, columns: columnsCount, startMinutes, endMinutes }) => (
                <button
                  key={`${String(event.id)}-${startMinutes}`}
                  type="button"
                  title={event.title}
                  onClick={() => onEventClick?.(event)}
                  className="absolute z-10 overflow-hidden rounded-[var(--rt-radius-sm,0.25rem)] border-l-2 bg-[var(--rt-color-surface-muted,#f8fafc)] px-1 py-0.5 text-left text-xs shadow-sm hover:bg-[var(--rt-color-border,#e2e8f0)]"
                  style={{
                    top: (startMinutes / 60) * hourHeight,
                    height: Math.max(
                      ((endMinutes - startMinutes) / 60) * hourHeight,
                      18
                    ),
                    borderLeftColor:
                      event.color ?? 'var(--rt-color-primary,#2563eb)',
                    left: `${(column / columnsCount) * 100}%`,
                    width: `${100 / columnsCount}%`
                  }}
                >
                  <span className="flex items-center gap-1">
                    <span className="shrink-0 tabular-nums text-[var(--rt-color-foreground-muted,#64748b)]">
                      {formatTime(event.start, locale)}
                    </span>
                    <span className="truncate font-medium">{event.title}</span>
                  </span>
                </button>
              )
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
