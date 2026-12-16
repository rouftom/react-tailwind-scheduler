import { useMemo } from 'react'

import { cn, formatDate, formatTimeRange, isToday } from '@rouftomb/core'
import type { WeekStartsOn } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'
import { isDeleteKey } from '../keys'
import type { RenderEvent } from '../slots'

import { buildTimelineLayout, getTimelineDays, UNGROUPED } from '../timeline'
import type { NormalizedEvent } from '../types'

export interface TimelineViewProps {
  date: Date
  events: NormalizedEvent[]
  locale?: string
  weekStartsOn?: WeekStartsOn
  /** Hauteur d'un couloir dans une ligne de groupe. Défaut : 32. */
  laneHeight?: number
  onEventClick?: (event: NormalizedEvent) => void
  /** Double-clic sur un événement (le clic simple est aussi émis). */
  onEventDoubleClick?: (event: NormalizedEvent) => void
  /** `Suppr`/`Retour arrière` sur un événement ayant le focus. */
  onEventDelete?: (event: NormalizedEvent) => void
  /** Contenu personnalisé d'un événement (le bouton et ses interactions restent gérés). */
  renderEvent?: RenderEvent
  onDayClick?: (date: Date) => void
  className?: string
}

const GUTTER = '8rem'

/**
 * Vue timeline : frise horizontale sur la semaine, une ligne par groupe
 * (`groupLabel`, sinon `user`, sinon « non assigné »).
 *
 * À la différence de la vue semaine, un événement de nuit reste **une barre
 * continue** et un événement « journée entière » couvre des jours entiers. Les
 * recouvrements au sein d'un même groupe sont répartis en couloirs.
 */
export function TimelineView({
  date,
  events,
  locale,
  weekStartsOn = 1,
  laneHeight = 32,
  onEventClick,
  onEventDoubleClick,
  onEventDelete,
  renderEvent,
  onDayClick,
  className
}: TimelineViewProps) {
  const t = useViewTranslator(locale)
  const time = date.getTime()

  const rows = useMemo(
    () => buildTimelineLayout(events, new Date(time), { weekStartsOn }),
    [events, time, weekStartsOn]
  )

  const days = useMemo(
    () => getTimelineDays(new Date(time), weekStartsOn),
    [time, weekStartsOn]
  )

  const gridTemplateColumns = `${GUTTER} minmax(0, 1fr)`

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
        <div className="grid grid-cols-7">
          {days.map(({ day, key }) => (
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
                  {formatDate(day, locale, { weekday: 'short' })}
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
      </div>

      {rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-[var(--rt-color-foreground-muted,#64748b)]">
          {t('noEvents')}
        </p>
      ) : (
        rows.map(row => (
          <div
            key={row.group || 'ungrouped'}
            className="grid border-b border-[var(--rt-color-border,#e2e8f0)] last:border-b-0"
            style={{ gridTemplateColumns }}
          >
            <div className="truncate px-2 py-1.5 text-xs font-medium">
              {row.group === UNGROUPED ? t('ungrouped') : row.group}
            </div>

            <div
              className="relative"
              style={{ height: row.lanes * laneHeight }}
            >
              {days.map(({ key }, index) => (
                <div
                  key={key}
                  aria-hidden="true"
                  className="absolute inset-y-0 border-l border-[var(--rt-color-border,#e2e8f0)]"
                  style={{ left: `${(index / days.length) * 100}%` }}
                />
              ))}

              {row.items.map(
                ({
                  event,
                  lane,
                  startRatio,
                  endRatio,
                  continuesBefore,
                  continuesAfter
                }) => (
                  <button
                    key={String(event.id)}
                    type="button"
                    title={[
                      event.allDay
                        ? event.title
                        : `${event.title} · ${formatTimeRange(event.start, event.end, locale)}`,
                      event.attendees.length > 0
                        ? event.attendees
                            .map(attendee => attendee.name)
                            .join(', ')
                        : null
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    data-event={String(event.id)}
                    onClick={() => onEventClick?.(event)}
                    onDoubleClick={() => onEventDoubleClick?.(event)}
                    onKeyDown={keyEvent => {
                      if (!onEventDelete || !isDeleteKey(keyEvent)) return

                      keyEvent.preventDefault()
                      onEventDelete(event)
                    }}
                    className={cn(
                      'absolute z-10 flex items-center gap-1 overflow-hidden border-l-2 bg-[var(--rt-color-surface-muted,#f8fafc)] px-1 text-left text-[11px] leading-none hover:bg-[var(--rt-color-border,#e2e8f0)]',
                      // Une barre qui touche un bord de période est signalée par
                      // un angle droit : l'événement continue hors du cadre.
                      continuesBefore
                        ? 'rounded-s-none border-s-0'
                        : 'rounded-s-[var(--rt-radius-sm,0.25rem)]',
                      continuesAfter
                        ? 'rounded-e-none'
                        : 'rounded-e-[var(--rt-radius-sm,0.25rem)]'
                    )}
                    style={{
                      left: `${startRatio * 100}%`,
                      width: `${(endRatio - startRatio) * 100}%`,
                      // Un événement court (30 min sur une semaine) tombe sous le
                      // pixel : sans largeur minimale il devient invisible.
                      minWidth: '4.5rem',
                      top: lane * laneHeight,
                      height: laneHeight - 4,
                      borderLeftColor:
                        event.color ?? 'var(--rt-color-primary,#2563eb)'
                    }}
                  >
                    {renderEvent ? (
                      renderEvent(event, 'timeline')
                    ) : (
                      <span className="truncate font-medium">
                        {event.title}
                      </span>
                    )}
                  </button>
                )
              )}
            </div>
          </div>
        ))
      )}
    </div>
  )
}
