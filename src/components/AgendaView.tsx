import { useMemo } from 'react'

import { cn, formatDate, isToday } from '@rouftomb/core'

import { buildAgenda } from '../agenda'
import { useViewTranslator } from '../i18n'
import { isDeleteKey } from '../keys'
import type { RenderEvent } from '../slots'
import type { NormalizedEvent } from '../types'

export interface AgendaViewProps {
  /** Premier jour de la liste. */
  date: Date
  events: NormalizedEvent[]
  locale?: string
  /** Nombre de jours affichés. Défaut : 7. */
  days?: number
  /** Garder les jours vides. Défaut : `false`. */
  includeEmptyDays?: boolean
  onEventClick?: (event: NormalizedEvent) => void
  /** `Suppr`/`Retour arrière` sur un événement ayant le focus. */
  onEventDelete?: (event: NormalizedEvent) => void
  /** Contenu personnalisé d'un événement (le bouton et ses interactions restent gérés). */
  renderEvent?: RenderEvent
  /** Clic (ou Entrée/Espace) sur l'en-tête d'un jour. */
  onDayClick?: (date: Date) => void
  className?: string
}

/**
 * Vue agenda : liste chronologique sur quelques jours, groupée par journée.
 *
 * C'est la vue qui reste lisible sur petit écran : pas de grille à faire
 * défiler horizontalement, juste des jours et leurs événements. Un événement
 * multi-jours n'apparaît qu'une fois, sur son jour de début ; la journée
 * entière passe avant les événements horaires.
 */
export function AgendaView({
  date,
  events,
  locale,
  days = 7,
  includeEmptyDays = false,
  onEventClick,
  onEventDelete,
  renderEvent,
  onDayClick,
  className
}: AgendaViewProps) {
  const t = useViewTranslator(locale)
  const time = date.getTime()

  const agenda = useMemo(
    () => buildAgenda(events, new Date(time), { days, includeEmptyDays }),
    [events, time, days, includeEmptyDays]
  )

  return (
    <ul
      aria-label={formatDate(date, locale, { dateStyle: 'long' })}
      className={cn(
        'flex flex-col gap-2 rounded-[var(--rt-radius-md,0.5rem)] border border-[var(--rt-color-border,#e2e8f0)]',
        'bg-[var(--rt-color-surface,#ffffff)] text-[var(--rt-color-foreground,#0f172a)]',
        className
      )}
    >
      {agenda.length === 0 ? (
        <li className="p-6 text-center text-sm text-[var(--rt-color-foreground-muted,#64748b)]">
          {t('noEvents')}
        </li>
      ) : (
        agenda.map(({ day, key, allDay, timed }) => (
          <li
            key={key}
            data-agenda-day={key}
            className="flex flex-col gap-1 border-b border-[var(--rt-color-border,#e2e8f0)] p-2 last:border-b-0"
          >
            <button
              type="button"
              onClick={() => onDayClick?.(day)}
              aria-label={formatDate(day, locale, { dateStyle: 'full' })}
              className="flex items-baseline gap-2 self-start rounded-[var(--rt-radius-sm,0.25rem)] px-1 text-left hover:bg-[var(--rt-color-surface-muted,#f8fafc)]"
            >
              <span
                className={cn(
                  'text-sm font-semibold tabular-nums',
                  isToday(day)
                    ? 'text-[var(--rt-color-primary,#2563eb)]'
                    : 'text-[var(--rt-color-foreground,#0f172a)]'
                )}
              >
                {formatDate(day, locale, { day: 'numeric', month: 'short' })}
              </span>
              <span className="text-xs capitalize text-[var(--rt-color-foreground-muted,#64748b)]">
                {formatDate(day, locale, { weekday: 'long' })}
              </span>
            </button>

            <ul className="flex flex-col gap-0.5">
              {[...allDay, ...timed].map(event => (
                <li key={String(event.id)}>
                  <button
                    type="button"
                    data-event={String(event.id)}
                    title={event.title}
                    onClick={() => onEventClick?.(event)}
                    onKeyDown={keyEvent => {
                      if (!onEventDelete || !isDeleteKey(keyEvent)) return

                      keyEvent.preventDefault()
                      onEventDelete(event)
                    }}
                    className="flex w-full items-center gap-2 rounded-[var(--rt-radius-sm,0.25rem)] border-l-2 bg-[var(--rt-color-surface-muted,#f8fafc)] px-2 py-1 text-left text-sm hover:bg-[var(--rt-color-border,#e2e8f0)]"
                    style={{
                      borderLeftColor:
                        event.color ?? 'var(--rt-color-primary,#2563eb)'
                    }}
                  >
                    {renderEvent ? (
                      renderEvent(event, 'agenda')
                    ) : (
                      <>
                        <span className="w-16 shrink-0 text-xs tabular-nums text-[var(--rt-color-foreground-muted,#64748b)]">
                          {event.allDay
                            ? t('allDay')
                            : formatDate(event.start, locale, { timeStyle: 'short' })}
                        </span>
                        <span className="truncate font-medium">{event.title}</span>
                        {event.groupLabel ? (
                          <span className="ml-auto shrink-0 truncate text-xs text-[var(--rt-color-foreground-muted,#64748b)]">
                            {event.groupLabel}
                          </span>
                        ) : null}
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))
      )}
    </ul>
  )
}
