import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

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
import { isDeleteKey } from '../keys'
import type { RenderEvent } from '../slots'

import { AvatarStack } from './AvatarStack'
import { moveEventRange, resizeEventRange } from '../drag'
import type { EventRange } from '../drag'
import type { NormalizedEvent } from '../types'
import { useNow } from '../now'
import {
  buildWeekLayout,
  currentTimeOffset,
  getHourTicks,
  resolveHourRange
} from '../week'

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
  /** `Suppr`/`Retour arrière` sur un événement ayant le focus. */
  onEventDelete?: (event: NormalizedEvent) => void
  /** Contenu personnalisé d'un événement (le bouton et ses interactions restent gérés). */
  renderEvent?: RenderEvent
  /** Clic sur l'en-tête d'un jour. */
  onDayClick?: (date: Date) => void
  /** Clic (ou Entrée/Espace) sur un créneau vide d'une heure. */
  onSlotClick?: (start: Date, end: Date) => void
  /**
   * Sélection d'une plage (glisser, ou `Maj` + flèches). Fournir ce callback
   * active la sélection : un simple clic devient alors une plage d'une heure.
   */
  onRangeSelect?: (start: Date, end: Date) => void
  /** Événement déplacé au glisser (jour et heure d'une case). */
  onEventMove?: (event: NormalizedEvent, range: EventRange) => void
  /** Événement redimensionné par sa poignée basse. */
  onEventResize?: (event: NormalizedEvent, range: EventRange) => void
  className?: string
}

const GUTTER = '4rem'

const slotKey = (day: Date, hour: number) => `${toDateKey(day)}-${hour}`

interface SlotRef {
  dayIndex: number
  hour: number
  day: Date
}

interface DragState {
  mode: 'move' | 'resize'
  event: NormalizedEvent
  start: Date
  end: Date
  /** Case survolée pendant le glisser ; `null` tant que rien n'a bougé. */
  target: SlotRef | null
  originX: number
  originY: number
  /** Position du pointeur, pour l'aperçu flottant. */
  pointerX: number
  pointerY: number
}

/**
 * Vue semaine / jour : grille horaire, une colonne par jour.
 *
 * Les événements sont rognés sur le jour et sur la plage horaire visible
 * (`buildWeekLayout`), puis répartis en colonnes par `layoutOverlaps` : deux
 * rendez-vous simultanés se partagent la largeur au lieu de se recouvrir.
 *
 * La grille défile verticalement (`max-h-[70vh]`) : la plage 0 h-24 h complète
 * tient dans le conteneur sans écraser les événements courts.
 *
 * Chaque heure de chaque jour est un bouton transparent (sous les événements)
 * qui remonte `onSlotClick` - c'est le point d'entrée d'une future création par
 * clic. Une seule case est tabulable (*roving tabindex*) et les flèches
 * parcourent la grille : `↓`/`↑` d'une heure, `←`/`→` d'un jour, `Home`/`End`
 * aux bornes de la journée. Les flèches restent dans la semaine affichée : le
 * changement de période reste l'affaire de la toolbar.
 *
 * Avec `onRangeSelect`, un glisser (ou `Maj` + flèches puis `Entrée`) sélectionne
 * une plage d'heures ; un simple clic vaut alors une plage d'une heure.
 *
 * `onEventMove` et `onEventResize` rendent les événements manipulables au
 * pointeur : glisser le corps déplace l'événement (durée conservée), glisser la
 * poignée basse change l'heure de fin. Le pas est l'heure de la grille ; un
 * clic sans déplacement reste un clic. Le clavier passe par l'éditeur
 * (`onEventDoubleClick`) plutôt que par un glisser inaccessible.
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
  onEventDelete,
  renderEvent,
  onDayClick,
  onSlotClick,
  onRangeSelect,
  onEventMove,
  onEventResize,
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

  // Ligne de l'heure courante : seulement si aujourd'hui est dans la semaine
  // affichée et si l'instant tombe dans la plage horaire visible.
  const now = useNow()
  const nowIndex = columns.findIndex(column => isSameDay(column.day, now))
  const nowTop =
    nowIndex === -1
      ? null
      : currentTimeOffset(now, {
          startHour: range.startHour,
          endHour: range.endHour,
          hourHeight
        })

  const gridRef = useRef<HTMLDivElement>(null)
  const keyboardNav = useRef(false)
  const rangeDragging = useRef(false)
  const eventDragging = useRef(false)
  const suppressClick = useRef(false)
  const suppressEventClick = useRef(false)
  const [moving, setMoving] = useState(false)

  const [drag, setDrag] = useState<DragState | null>(null)

  const lastHour = range.endHour - 1
  const clampHour = (value: number) =>
    Math.min(Math.max(value, range.startHour), lastHour)

  const [activeSlot, setActiveSlot] = useState(() => {
    const today = columns.find(column => isSameDay(column.day, new Date()))
    const first = today ?? columns[0]

    return slotKey(first.day, range.startHour)
  })

  const [selection, setSelection] = useState<{
    anchor: SlotRef
    focus: SlotRef
  } | null>(null)

  /** Référence d'une case : l'index de colonne porte le tri, `day` la date. */
  function slotAt(dayIndex: number, hour: number): SlotRef {
    return { dayIndex, hour, day: columns[dayIndex].day }
  }

  const commitRange = useCallback(
    (anchor: SlotRef, focus: SlotRef) => {
      if (!onRangeSelect) return

      const [first, last] =
        anchor.dayIndex < focus.dayIndex ||
        (anchor.dayIndex === focus.dayIndex && anchor.hour <= focus.hour)
          ? [anchor, focus]
          : [focus, anchor]

      // La borne de fin est exclusive : une case de 9 h vaut 9 h → 10 h.
      onRangeSelect(
        combineDateTime(first.day, `${first.hour}:00`),
        combineDateTime(last.day, `${last.hour + 1}:00`)
      )
    },
    [onRangeSelect]
  )

  const [firstSlot, lastSlot] = selection
    ? selection.anchor.dayIndex < selection.focus.dayIndex ||
      (selection.anchor.dayIndex === selection.focus.dayIndex &&
        selection.anchor.hour <= selection.focus.hour)
      ? [selection.anchor, selection.focus]
      : [selection.focus, selection.anchor]
    : [null, null]

  const inSelection = (dayIndex: number, hour: number) =>
    firstSlot !== null &&
    lastSlot !== null &&
    (dayIndex > firstSlot.dayIndex ||
      (dayIndex === firstSlot.dayIndex && hour >= firstSlot.hour)) &&
    (dayIndex < lastSlot.dayIndex ||
      (dayIndex === lastSlot.dayIndex && hour <= lastSlot.hour))

  const isDragTarget = (dayIndex: number, hour: number) =>
    drag?.target !== null &&
    drag?.target !== undefined &&
    drag.target.dayIndex === dayIndex &&
    drag.target.hour === hour

  const focusSlot = useCallback((key: string) => {
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-slot="${key}"]`)
      ?.focus()
  }, [])

  /**
   * Comme dans `MonthView` : si la cible est déjà la case active (bord de
   * grille, focus posé ailleurs), l'état ne change pas et l'effet ne tourne
   * pas, donc on focalise ici.
   */
  const selectSlot = useCallback(
    (key: string) => {
      if (key === activeSlot) focusSlot(key)

      setActiveSlot(key)
    },
    [activeSlot, focusSlot]
  )

  // Le focus suit la case active après une navigation clavier uniquement : un
  // re-rendu (changement d'événements) ne doit pas voler le focus.
  useEffect(() => {
    if (!keyboardNav.current) return

    focusSlot(activeSlot)
  }, [activeSlot, focusSlot])

  // Le relâchement peut tomber hors de la grille : on écoute la fenêtre tant
  // qu'une sélection est en cours.
  useEffect(() => {
    if (!selection) return

    const finish = () => {
      if (!rangeDragging.current) return

      rangeDragging.current = false
      suppressClick.current = true
      commitRange(selection.anchor, selection.focus)
      setSelection(null)
    }

    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)

    return () => {
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [commitRange, selection])

  // Même principe pour le déplacement/redimensionnement : le relâchement peut
  // tomber hors de la grille, on écoute la fenêtre tant qu'un glisser est actif.
  useEffect(() => {
    if (!drag) return

    const finish = (cancel: boolean) => {
      if (!eventDragging.current) return

      eventDragging.current = false
      const current = drag
      const target = current.target

      if (!cancel && target) {
        suppressEventClick.current = true

        const range =
          current.mode === 'move'
            ? moveEventRange(
                current.start,
                current.end,
                target.day,
                target.hour
              )
            : resizeEventRange(current.start, target.day, target.hour)

        if (range) {
          if (current.mode === 'move') onEventMove?.(current.event, range)
          else onEventResize?.(current.event, range)
        }
      }

      setDrag(null)
      setMoving(false)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!eventDragging.current) return

      const exceeded =
        Math.abs(event.clientX - drag.originX) > 4 ||
        Math.abs(event.clientY - drag.originY) > 4

      // On suit le pointeur en continu : l'aperçu flottant doit coller au
      // curseur, y compris avant le seuil qui déclenche le déplacement.
      setDrag(current =>
        current
          ? {
              ...current,
              pointerX: event.clientX,
              pointerY: event.clientY
            }
          : current
      )

      if (exceeded && !moving) setMoving(true)
    }

    const onPointerUp = () => finish(false)
    const onPointerCancel = () => finish(true)

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
    }
  }, [drag, moving, onEventMove, onEventResize])

  const startEventDrag = (
    pointerEvent: ReactPointerEvent,
    mode: DragState['mode'],
    event: NormalizedEvent
  ) => {
    if (mode === 'move' && !onEventMove) return
    if (mode === 'resize' && !onEventResize) return

    eventDragging.current = true
    suppressEventClick.current = false
    setDrag({
      mode,
      event,
      start: event.start,
      end: event.end,
      target: null,
      originX: pointerEvent.clientX,
      originY: pointerEvent.clientY,
      pointerX: pointerEvent.clientX,
      pointerY: pointerEvent.clientY
    })
  }

  const emitSlot = (day: Date, hour: number) => {
    onSlotClick?.(
      combineDateTime(day, `${hour}:00`),
      combineDateTime(day, `${hour + 1}:00`)
    )
  }

  const handleSlotKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    dayIndex: number,
    hour: number
  ) => {
    const targets: Record<string, SlotRef> = {
      ArrowUp: slotAt(dayIndex, clampHour(hour - 1)),
      ArrowDown: slotAt(dayIndex, clampHour(hour + 1)),
      ArrowLeft: slotAt(Math.max(0, dayIndex - 1), hour),
      ArrowRight: slotAt(Math.min(columns.length - 1, dayIndex + 1), hour),
      Home: slotAt(dayIndex, range.startHour),
      End: slotAt(dayIndex, lastHour)
    }

    const next = targets[event.key]

    if (next) {
      event.preventDefault()
      keyboardNav.current = true
      selectSlot(slotKey(next.day, next.hour))

      if (event.shiftKey && onRangeSelect) {
        // `Maj` démarre la plage sur la case courante puis l'étend.
        setSelection(current => ({
          anchor: current?.anchor ?? slotAt(dayIndex, hour),
          focus: next
        }))
      } else if (selection) {
        setSelection(null)
      }

      return
    }

    switch (event.key) {
      case 'Enter':
      case ' ': {
        event.preventDefault()

        if (selection) {
          commitRange(selection.anchor, selection.focus)
          setSelection(null)
          return
        }

        emitSlot(columns[dayIndex].day, hour)
        break
      }
      case 'Escape':
        setSelection(null)
        break
      default:
        break
    }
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
                {formatDate(day, locale, {
                  weekday: days === 1 ? 'long' : 'short'
                })}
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
                  onKeyDown={keyEvent => {
                    if (!onEventDelete || !isDeleteKey(keyEvent)) return

                    keyEvent.preventDefault()
                    onEventDelete(event)
                  }}
                  className="truncate rounded-[var(--rt-radius-sm,0.25rem)] border-l-2 bg-[var(--rt-color-surface-muted,#f8fafc)] px-1 py-0.5 text-left text-xs hover:bg-[var(--rt-color-border,#e2e8f0)]"
                  style={{
                    borderLeftColor:
                      event.color ?? 'var(--rt-color-primary,#2563eb)'
                  }}
                >
                  {renderEvent ? (
                    renderEvent(event, 'week')
                  ) : (
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate">{event.title}</span>
                      {event.attendees.length > 0 ? (
                        <AvatarStack
                          attendees={event.attendees}
                          max={2}
                          className="ms-auto"
                        />
                      ) : null}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div
        ref={gridRef}
        className={cn(
          'grid max-h-[70vh] overflow-y-auto',
          (selection || drag) && 'select-none'
        )}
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
                  data-selected={
                    inSelection(dayIndex, hour) ? 'true' : undefined
                  }
                  data-drag-target={
                    isDragTarget(dayIndex, hour) ? 'true' : undefined
                  }
                  tabIndex={slot === activeSlot ? 0 : -1}
                  aria-label={`${formatDate(day, locale, { dateStyle: 'full' })}, ${formatTime(start, locale)}`}
                  onPointerDown={() => {
                    if (!onRangeSelect) return

                    rangeDragging.current = true
                    suppressClick.current = false

                    const current = slotAt(dayIndex, hour)

                    setSelection({ anchor: current, focus: current })
                  }}
                  onPointerEnter={() => {
                    if (rangeDragging.current) {
                      setSelection(current =>
                        current
                          ? { ...current, focus: slotAt(dayIndex, hour) }
                          : null
                      )
                      return
                    }

                    if (eventDragging.current) {
                      const target = slotAt(dayIndex, hour)

                      setDrag(current =>
                        current ? { ...current, target } : null
                      )
                    }
                  }}
                  onClick={() => {
                    // Un glisser a déjà validé la plage : ne pas doubler par un
                    // créneau d'une heure.
                    if (suppressClick.current) {
                      suppressClick.current = false
                      return
                    }

                    emitSlot(day, hour)
                  }}
                  onKeyDown={event => handleSlotKeyDown(event, dayIndex, hour)}
                  className="absolute inset-x-0 z-0 rounded-none border-0 bg-transparent hover:bg-[var(--rt-color-surface-muted,#f8fafc)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--rt-color-primary,#2563eb)]"
                  style={{
                    top: (hour - range.startHour) * hourHeight,
                    height: hourHeight,
                    backgroundColor: isDragTarget(dayIndex, hour)
                      ? 'color-mix(in srgb, var(--rt-color-primary,#2563eb) 28%, transparent)'
                      : inSelection(dayIndex, hour)
                        ? 'color-mix(in srgb, var(--rt-color-primary,#2563eb) 16%, transparent)'
                        : undefined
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

            {dayIndex === nowIndex && nowTop !== null ? (
              <div
                aria-hidden="true"
                data-now-line={key}
                className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-[var(--rt-color-now,#ea4335)]"
                style={{ top: nowTop }}
              >
                <span className="absolute left-0 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--rt-color-now,#ea4335)]" />
              </div>
            ) : null}

            {timed.map(
              ({
                event,
                column,
                columns: columnsCount,
                startMinutes,
                endMinutes
              }) => {
                const height = Math.max(
                  ((endMinutes - startMinutes) / 60) * hourHeight,
                  18
                )
                const top = (startMinutes / 60) * hourHeight
                const left = `${(column / columnsCount) * 100}%`
                const width = `${100 / columnsCount}%`
                // Un événement à cheval sur deux jours n'est ni déplacé ni
                // redimensionné : sa géométrie ne décrit qu'une portion.
                const sameDay =
                  isSameDay(event.start, day) && isSameDay(event.end, day)
                const dragBlocked = drag !== null && moving

                return (
                  <Fragment key={`${String(event.id)}-${startMinutes}`}>
                    <button
                      type="button"
                      data-event={String(event.id)}
                      title={event.title}
                      onPointerDown={
                        sameDay && onEventMove
                          ? pointerEvent =>
                              startEventDrag(pointerEvent, 'move', event)
                          : undefined
                      }
                      onClick={() => {
                        if (suppressEventClick.current) {
                          suppressEventClick.current = false
                          return
                        }

                        onEventClick?.(event)
                      }}
                      onDoubleClick={() => onEventDoubleClick?.(event)}
                      onKeyDown={keyEvent => {
                        if (!onEventDelete || !isDeleteKey(keyEvent)) return

                        keyEvent.preventDefault()
                        onEventDelete(event)
                      }}
                      className={cn(
                        'absolute z-10 overflow-hidden rounded-[var(--rt-radius-sm,0.25rem)] border-l-2 bg-[var(--rt-color-surface-muted,#f8fafc)] px-1 py-0.5 text-left text-xs hover:bg-[var(--rt-color-border,#e2e8f0)]',
                        sameDay && onEventMove && 'cursor-grab touch-none',
                        drag?.event === event &&
                          drag.mode === 'move' &&
                          'opacity-60',
                        dragBlocked && 'pointer-events-none'
                      )}
                      style={{
                        top,
                        height,
                        borderLeftColor:
                          event.color ?? 'var(--rt-color-primary,#2563eb)',
                        left,
                        width
                      }}
                    >
                      {renderEvent ? (
                        renderEvent(event, 'week')
                      ) : (
                        <span className="flex min-w-0 items-center gap-1">
                          <span className="shrink-0 tabular-nums text-[var(--rt-color-foreground-muted,#64748b)]">
                            {formatTime(event.start, locale)}
                          </span>
                          <span className="truncate font-medium">
                            {event.title}
                          </span>
                          {event.attendees.length > 0 ? (
                            <AvatarStack
                              attendees={event.attendees}
                              max={2}
                              className="ms-auto"
                            />
                          ) : null}
                        </span>
                      )}
                    </button>

                    {sameDay && onEventResize ? (
                      <div
                        aria-hidden="true"
                        data-resize={String(event.id)}
                        onPointerDown={pointerEvent => {
                          pointerEvent.stopPropagation()
                          startEventDrag(pointerEvent, 'resize', event)
                        }}
                        className={cn(
                          'absolute z-20 cursor-ns-resize touch-none',
                          dragBlocked && 'pointer-events-none'
                        )}
                        style={{
                          top: top + height - 6,
                          height: 6,
                          left,
                          width
                        }}
                      />
                    ) : null}
                  </Fragment>
                )
              }
            )}
          </div>
        ))}
      </div>

      {drag && moving ? <DragPreview drag={drag} locale={locale} /> : null}
    </div>
  )
}

interface DragPreviewProps {
  drag: DragState
  locale?: string
}

/**
 * Aperçu flottant du glisser : la carte d'origine reste en place, atténuée, et
 * cet aperçu suit le pointeur avec l'horaire d'arrivée. Sans lui, une tâche
 * déplacée semblait disparaître pendant le geste.
 */
function DragPreview({ drag, locale }: DragPreviewProps) {
  const range = drag.target
    ? drag.mode === 'move'
      ? moveEventRange(drag.start, drag.end, drag.target.day, drag.target.hour)
      : resizeEventRange(drag.start, drag.target.day, drag.target.hour)
    : null

  // Près du bord droit, l'aperçu bascule à gauche du curseur.
  const flip =
    typeof window !== 'undefined' && drag.pointerX > window.innerWidth - 240

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-50 flex max-w-56 flex-col gap-0.5 rounded-[var(--rt-radius-sm,0.25rem)] border border-[var(--rt-color-border,#e2e8f0)] border-s-4 bg-[var(--rt-color-surface,#ffffff)] px-2 py-1 text-xs text-[var(--rt-color-foreground,#0f172a)] shadow-none"
      style={{
        left: drag.pointerX + (flip ? -228 : 14),
        top: drag.pointerY + 10,
        borderInlineStartColor:
          drag.event.color ?? 'var(--rt-color-primary,#2563eb)'
      }}
    >
      <span className="truncate font-medium">{drag.event.title}</span>
      <span className="tabular-nums text-[var(--rt-color-foreground-muted,#64748b)]">
        {range
          ? `${formatTime(range.start, locale)} - ${formatTime(range.end, locale)}`
          : formatTime(drag.event.start, locale)}
      </span>
    </div>
  )
}
