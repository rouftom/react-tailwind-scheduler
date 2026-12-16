import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import {
  addDays,
  addMonths,
  cn,
  endOfWeek,
  formatDate,
  formatTime,
  getMonthMatrix,
  getWeekdayNames,
  isSameDay,
  isSameMonth,
  isToday,
  parseDateKey,
  startOfMonth,
  startOfWeek,
  toDateKey
} from '@rouftomb/core'
import type { WeekStartsOn } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'
import { isDeleteKey } from '../keys'
import { groupEventsByDay } from '../layout'
import type { RenderEvent } from '../slots'
import type { NormalizedEvent } from '../types'

import { AvatarStack } from './AvatarStack'

export interface MonthViewProps {
  /** Mois affiché (le jour est ignoré). */
  date: Date
  events: NormalizedEvent[]
  locale?: string
  weekStartsOn?: WeekStartsOn
  /** Événements visibles par cellule avant le « +n ». Défaut : 3. */
  maxEventsPerDay?: number
  onEventClick?: (event: NormalizedEvent) => void
  /** Double-clic sur un événement (le clic simple est aussi émis). */
  onEventDoubleClick?: (event: NormalizedEvent) => void
  /** `Suppr`/`Retour arrière` sur un événement ayant le focus. */
  onEventDelete?: (event: NormalizedEvent) => void
  /** Contenu personnalisé d'un événement (le bouton et ses interactions restent gérés). */
  renderEvent?: RenderEvent
  /** Clic (ou Entrée/Espace au clavier) sur le numéro du jour. */
  onDayClick?: (date: Date) => void
  /** Remplace le comportement par défaut du « +n » (qui retombe sur `onDayClick`). */
  onShowMore?: (date: Date, events: NormalizedEvent[]) => void
  /**
   * Appelé par PageUp/PageDown. Sans ce callback, la navigation mensuelle au
   * clavier est désactivée (la vue ne peut pas changer de mois seule).
   */
  onMonthChange?: (date: Date) => void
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
 * Navigation clavier : une seule case est dans l'ordre de tabulation (roving
 * tabindex), les flèches la déplacent d'un jour ou d'une semaine, `Home`/`End`
 * vont aux bords de la semaine, `PageUp`/`PageDown` changent de mois (si
 * `onMonthChange` est fourni) et `Entrée`/`Espace` activent le jour.
 */
export function MonthView({
  date,
  events,
  locale,
  weekStartsOn = 1,
  maxEventsPerDay = 3,
  onEventClick,
  onEventDoubleClick,
  onEventDelete,
  renderEvent,
  onDayClick,
  onShowMore,
  onMonthChange,
  className
}: MonthViewProps) {
  const t = useViewTranslator(locale)
  const time = date.getTime()
  const gridRef = useRef<HTMLDivElement>(null)
  // Vrai dès qu'une touche de navigation est utilisée : le focus doit suivre la
  // case active même si l'ancienne case disparaît (changement de mois).
  const keyboardNav = useRef(false)
  const [focusedKey, setFocusedKey] = useState(() => toDateKey(new Date()))

  const weeks = useMemo(
    () => getMonthMatrix(new Date(time), weekStartsOn),
    // `time` capture le mois : une nouvelle `Date` identique ne recalcule pas.
    [time, weekStartsOn]
  )

  const weekdays = useMemo(
    () => getWeekdayNames(locale, { style: 'short', weekStartsOn }),
    [locale, weekStartsOn]
  )

  const activeDate = useMemo(() => {
    const parsed = parseDateKey(focusedKey)

    // Avec `onMonthChange`, la case peut être hors du mois affiché le temps que
    // le parent applique le nouveau mois : on la garde telle quelle.
    if (onMonthChange) return parsed

    const visible = weeks.some(week => week.some(day => isSameDay(day, parsed)))

    return visible ? parsed : startOfMonth(new Date(time))
  }, [focusedKey, onMonthChange, weeks, time])

  const activeKey = toDateKey(activeDate)

  const focusDay = useCallback((key: string) => {
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-date="${key}"]`)
      ?.focus()
  }, [])

  /**
   * Déplace l'état de la case active.
   *
   * Si la cible est déjà la case active (focus posé programmatiquement sur une
   * autre case, ou bord de grille), l'état ne change pas et l'effet de focus ne
   * tournerait pas : on focalise directement.
   */
  const selectDay = useCallback(
    (key: string) => {
      if (key === activeKey) focusDay(key)

      setFocusedKey(key)
    },
    [activeKey, focusDay]
  )

  // Le focus suit la case active, uniquement après une navigation clavier : un
  // changement de mois depuis la toolbar ne doit pas voler le focus.
  useEffect(() => {
    if (!keyboardNav.current) return

    focusDay(activeKey)
  }, [activeKey, weeks, focusDay])

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    day: Date
  ) => {
    keyboardNav.current = true

    const move = (offset: number) => {
      event.preventDefault()
      selectDay(toDateKey(addDays(day, offset)))
    }

    switch (event.key) {
      case 'ArrowLeft':
        move(-1)
        break
      case 'ArrowRight':
        move(1)
        break
      case 'ArrowUp':
        move(-7)
        break
      case 'ArrowDown':
        move(7)
        break
      case 'Home':
        event.preventDefault()
        selectDay(toDateKey(startOfWeek(day, weekStartsOn)))
        break
      case 'End':
        event.preventDefault()
        selectDay(toDateKey(endOfWeek(day, weekStartsOn)))
        break
      case 'PageUp':
      case 'PageDown': {
        if (!onMonthChange) break

        event.preventDefault()

        const next = addMonths(day, event.key === 'PageUp' ? -1 : 1)

        selectDay(toDateKey(next))
        onMonthChange(next)
        break
      }
      case 'Enter':
      case ' ':
        event.preventDefault()
        onDayClick?.(day)
        break
      default:
        break
    }
  }

  const byDay = useMemo(() => groupEventsByDay(events), [events])
  const visibleLimit = Math.max(1, maxEventsPerDay)

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label={formatDate(date, locale, { month: 'long', year: 'numeric' })}
      className={cn(
        'grid grid-cols-7 gap-px overflow-hidden rounded-[var(--rt-radius-md,0.5rem)]',
        'bg-[var(--rt-color-border,#e2e8f0)] text-[var(--rt-color-foreground,#0f172a)]',
        className
      )}
    >
      <div role="row" className="contents">
        {weekdays.map((label, index) => (
          <div
            key={`${label}-${index}`}
            role="columnheader"
            className="bg-[var(--rt-color-surface-muted,#f8fafc)] px-2 py-1.5 text-center text-xs font-medium text-[var(--rt-color-foreground-muted,#64748b)]"
          >
            {label}
          </div>
        ))}
      </div>

      {weeks.map(week => (
        <div key={toDateKey(week[0])} role="row" className="contents">
          {week.map(day => {
            const key = toDateKey(day)
            const dayEvents = [...(byDay.get(key) ?? [])].sort(sortForDay)
            const visible = dayEvents.slice(0, visibleLimit)
            const hidden = dayEvents.length - visible.length
            const outside = !isSameMonth(day, date)
            const today = isToday(day)
            // Les participants du jour sont résumés dans l'en-tête de la case :
            // les cartes restent lisibles sur une cellule étroite.
            const dayAttendees = [
              ...new Map(
                dayEvents
                  .flatMap(event => event.attendees)
                  .map(attendee => [attendee.name, attendee])
              ).values()
            ]

            return (
              <div
                key={key}
                role="gridcell"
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
                    data-date={key}
                    tabIndex={key === activeKey ? 0 : -1}
                    aria-current={today ? 'date' : undefined}
                    onClick={() => onDayClick?.(day)}
                    onKeyDown={event => handleKeyDown(event, day)}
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
                  {dayAttendees.length > 0 ? (
                    <AvatarStack
                      attendees={dayAttendees}
                      max={2}
                      label={`${dayAttendees.length} participant(s)`}
                    />
                  ) : null}
                </div>

                {visible.length > 0 && (
                  <ul className="flex flex-col gap-0.5">
                    {visible.map(event => (
                      <li key={String(event.id)}>
                        <button
                          type="button"
                          data-event={String(event.id)}
                          onClick={() => onEventClick?.(event)}
                          onDoubleClick={() => onEventDoubleClick?.(event)}
                          onKeyDown={keyEvent => {
                            if (!onEventDelete || !isDeleteKey(keyEvent)) return

                            keyEvent.preventDefault()
                            onEventDelete(event)
                          }}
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
                          {renderEvent ? (
                            renderEvent(event, 'month')
                          ) : event.allDay ? (
                            <span className="truncate font-medium">
                              {event.title}
                            </span>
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
      ))}
    </div>
  )
}
