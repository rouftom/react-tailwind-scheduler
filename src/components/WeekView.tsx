import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import {
  cn,
  combineDateTime,
  formatDate,
  formatTime,
  isSameDay,
  isToday,
  toDateKey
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
  /** Double-clic sur un événement (le clic simple est aussi émis). */
  onEventDoubleClick?: (event: NormalizedEvent) => void
  /** Clic sur l'en-tête d'un jour. */
  onDayClick?: (date: Date) => void
  /** Clic (ou Entrée/Espace) sur un créneau vide d'une heure. */
  onSlotClick?: (start: Date, end: Date) => void
  className?: string
}

const GUTTER = '4rem'

const slotKey = (day: Date, hour: number) => `${toDateKey(day)}-${hour}`

/**
 * Vue semaine / jour : grille horaire, une colonne par jour.
 *
 * Les événements sont rognés sur le jour et sur la plage horaire visible
 * (`buildWeekLayout`), puis répartis en colonnes par `layoutOverlaps` : deux
 * rendez-vous simultanés se partagent la largeur au lieu de se recouvrir.
 *
 * La grille défile verticalement (`max-h-[70vh]`) : la plage 0 h–24 h complète
 * tient dans le conteneur sans écraser les événements courts.
 *
 * Chaque heure de chaque jour est un bouton transparent (sous les événements)
 * qui remonte `onSlotClick` — c'est le point d'entrée d'une future création par
 * clic. Une seule case est tabulable (*roving tabindex*) et les flèches
 * parcourent la grille : `↓`/`↑` d'une heure, `←`/`→` d'un jour, `Home`/`End`
 * aux bornes de la journée. Les flèches restent dans la semaine affichée : le
 * changement de période reste l'affaire de la toolbar.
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
  onEventDoubleClick,
  onDayClick,
  onSlotClick,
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

  const gridRef = useRef<HTMLDivElement>(null)
  const keyboardNav = useRef(false)
  const [activeSlot, setActiveSlot] = useState(() => {
    const first = columns[0]
    const today = columns.find(column => isSameDay(column.day, new Date()))

    return slotKey((today ?? first).day, range.startHour)
  })

  // Le focus suit la case active après une navigation clavier uniquement : un
  // re-rendu (changement d'événements) ne doit pas voler le focus.
  useEffect(() => {
    if (!keyboardNav.current) return

    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-slot="${activeSlot}"]`)
      ?.focus()
  }, [activeSlot])

  const moveSlot = (key: string) => {
    keyboardNav.current = true
    setActiveSlot(key)
  }

  const handleSlotKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    dayIndex: number,
    hour: number
  ) => {
    const column = columns[dayIndex]
    const lastHour = range.endHour - 1
    const clamp = (value: number) => Math.min(Math.max(value, range.startHour), lastHour)

    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault()
        moveSlot(slotKey(column.day, clamp(hour - 1)))
        break
      case 'ArrowDown':
        event.preventDefault()
        moveSlot(slotKey(column.day, clamp(hour + 1)))
        break
      case 'ArrowLeft':
        event.preventDefault()
        moveSlot(
          slotKey(columns[Math.max(0, dayIndex - 1)].day, hour)
        )
        break
      case 'ArrowRight':
        event.preventDefault()
        moveSlot(
          slotKey(columns[Math.min(columns.length - 1, dayIndex + 1)].day, hour)
        )
        break
      case 'Home':
        event.preventDefault()
        moveSlot(slotKey(column.day, range.startHour))
        break
      case 'End':
        event.preventDefault()
        moveSlot(slotKey(column.day, lastHour))
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        emitSlot(column.day, hour)
        break
      default:
        break
    }
  }

  const emitSlot = (day: Date, hour: number) => {
    onSlotClick?.(
      combineDateTime(day, `${hour}:00`),
      combineDateTime(day, `${hour + 1}:00`)
    )
  }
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
              data-day-header={key}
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
                  onDoubleClick={() => onEventDoubleClick?.(event)}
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

      <div
        ref={gridRef}
        className="grid max-h-[70vh] overflow-y-auto"
        style={{ gridTemplateColumns }}
      >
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

        {columns.map(({ day, key, timed }, dayIndex) => (
          <div
            key={key}
            role="group"
            aria-label={formatDate(day, locale, { dateStyle: 'full' })}
            className="relative border-l border-[var(--rt-color-border,#e2e8f0)]"
            style={{ height: gridHeight }}
          >
            {ticks.slice(0, -1).map(hour => {
              const slot = slotKey(day, hour)
              const start = combineDateTime(day, `${hour}:00`)

              return (
                <button
                  key={hour}
                  type="button"
                  data-slot={slot}
                  tabIndex={slot === activeSlot ? 0 : -1}
                  aria-label={`${formatDate(day, locale, { dateStyle: 'full' })}, ${formatTime(start, locale)}`}
                  onClick={() => emitSlot(day, hour)}
                  onKeyDown={event => handleSlotKeyDown(event, dayIndex, hour)}
                  className="absolute inset-x-0 z-0 rounded-none border-0 bg-transparent hover:bg-[var(--rt-color-surface-muted,#f8fafc)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--rt-color-primary,#2563eb)]"
                  style={{
                    top: (hour - range.startHour) * hourHeight,
                    height: hourHeight
                  }}
                />
              )
            })}

            {ticks.map(hour => (
              <div
                key={hour}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 border-t border-[var(--rt-color-border,#e2e8f0)]"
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
                  onDoubleClick={() => onEventDoubleClick?.(event)}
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
