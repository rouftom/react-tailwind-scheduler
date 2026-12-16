import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import {
  addDays,
  addMonths,
  cn,
  createTranslator,
  isRtl,
  TranslatorContext,
  useControllableState,
  useDebouncedValue
} from '@rouftomb/core'
import type { MessageOverrides, WeekStartsOn } from '@rouftomb/core'

import type { EventRange } from '../drag'
import { normalizeEvents, parseDateInput } from '../normalize'
import { filterEvents } from '../search'
import type { RenderEvent } from '../slots'
import type { DateInput, EventInput, NormalizedEvent } from '../types'
import { implementedViews, isImplementedView } from '../views'
import type { SchedulerView } from '../views'
import { AgendaView } from './AgendaView'
import { MonthView } from './MonthView'
import { TimelineView } from './TimelineView'
import { WeekView } from './WeekView'
import { SchedulerToolbar } from './Toolbar'

export interface SchedulerProps {
  /** Événements à afficher ; `normalizeEvents` s'applique avant le rendu. */
  events: EventInput[]
  /** Code de langue (`fr`, `fr-FR`, `zh_Hans`…). Défaut : `en`. */
  locale?: string
  /** Surcharges de libellés, fusionnées avec le dictionnaire de la locale. */
  messages?: MessageOverrides
  /** Date affichée (mode contrôlé). */
  date?: DateInput
  /** Date initiale (mode non contrôlé). Défaut : aujourd'hui. */
  defaultDate?: DateInput
  onDateChange?: (date: Date) => void
  /** Vue affichée (mode contrôlé). */
  view?: SchedulerView
  /** Vue initiale (mode non contrôlé). Défaut : `month`. */
  defaultView?: SchedulerView
  onViewChange?: (view: SchedulerView) => void
  /** Vues proposées dans le sélecteur. Défaut : les vues implémentées. */
  views?: readonly SchedulerView[]
  weekStartsOn?: WeekStartsOn
  maxEventsPerDay?: number
  /** Plage horaire des vues semaine/jour (0-23 puis 1-24). */
  startHour?: number
  endHour?: number
  /** Hauteur d'une heure en pixels dans les vues semaine/jour. */
  hourHeight?: number
  /** Hauteur d'un couloir dans la timeline. */
  laneHeight?: number
  /** Nombre de jours listés par la vue agenda. Défaut : 7. */
  agendaDays?: number
  /** Ajoute un champ de recherche dans la toolbar. Défaut : `false`. */
  searchable?: boolean
  /** Délai d'inactivité avant d'appliquer le filtre (ms). Défaut : 200. */
  searchDebounceMs?: number
  defaultDurationMinutes?: number
  onEventClick?: (event: NormalizedEvent) => void
  /** Double-clic sur un événement, pour ouvrir un éditeur par exemple. */
  onEventDoubleClick?: (event: NormalizedEvent) => void
  /** `Suppr`/`Retour arrière` sur un événement ayant le focus. */
  onEventDelete?: (event: NormalizedEvent) => void
  /** Contenu personnalisé d'un événement, dans le bouton de chaque vue. */
  renderEvent?: RenderEvent
  onDayClick?: (date: Date) => void
  /** Créneau d'une heure cliqué (ou activé au clavier) dans semaine/jour. */
  onSlotClick?: (start: Date, end: Date) => void
  /** Plage sélectionnée au glisser dans semaine/jour (active la sélection). */
  onRangeSelect?: (start: Date, end: Date) => void
  /** Événement déplacé au glisser dans semaine/jour (durée conservée). */
  onEventMove?: (event: NormalizedEvent, range: EventRange) => void
  /** Événement redimensionné par sa poignée basse dans semaine/jour. */
  onEventResize?: (event: NormalizedEvent, range: EventRange) => void
  onShowMore?: (date: Date, events: NormalizedEvent[]) => void
  /** Affiche le menu d'options (export CSV/PDF, impression). Défaut : `true`. */
  showOptions?: boolean
  /** Contenu ajouté à la fin de la toolbar. */
  toolbarExtra?: ReactNode
  className?: string
}

/**
 * Calendrier Tailwind.
 *
 * Le composant est contrôlable (`date`/`view` + callbacks) ou autonome
 * (`defaultDate`/`defaultView`). Les événements passent systématiquement par
 * `normalizeEvents` : une entrée invalide est écartée, jamais rendue de travers.
 *
 * L'hôte doit scanner `dist/` avec Tailwind et injecter les tokens
 * (`tokensToCssText()`), ou définir les variables `--rt-*` lui-même.
 */
export function Scheduler({
  events,
  locale = 'en',
  messages,
  date,
  defaultDate,
  onDateChange,
  view,
  defaultView = 'month',
  onViewChange,
  views = implementedViews,
  weekStartsOn = 1,
  maxEventsPerDay = 3,
  startHour = 0,
  endHour = 24,
  hourHeight = 44,
  laneHeight = 32,
  agendaDays = 7,
  searchable = false,
  searchDebounceMs = 200,
  defaultDurationMinutes = 60,
  onEventClick,
  onEventDoubleClick,
  onEventDelete,
  renderEvent,
  onDayClick,
  onShowMore,
  showOptions = true,
  toolbarExtra,
  onSlotClick,
  onRangeSelect,
  onEventMove,
  onEventResize,
  className
}: SchedulerProps) {
  const translator = useMemo(
    () => createTranslator(locale, messages),
    [locale, messages]
  )

  const normalized = useMemo(
    () => normalizeEvents(events, { defaultDurationMinutes }).events,
    [events, defaultDurationMinutes]
  )

  // Une date par défaut invalide retombe sur aujourd'hui plutôt que de casser
  // le premier rendu.
  const fallbackDate = useMemo(
    () => (defaultDate ? (parseDateInput(defaultDate) ?? new Date()) : new Date()),
    [defaultDate]
  )

  const [currentDate, setCurrentDate] = useControllableState<Date>({
    value: date ? (parseDateInput(date) ?? undefined) : undefined,
    defaultValue: fallbackDate,
    onChange: onDateChange
  })

  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query, searchDebounceMs)

  // La liste filtrée alimente les vues ; une requête vide renvoie la même
  // référence, donc les `useMemo` des vues ne recalculent pas.
  const visible = useMemo(
    () => filterEvents(normalized, debouncedQuery),
    [normalized, debouncedQuery]
  )

  const [currentView, setCurrentView] = useControllableState<SchedulerView>({
    value: view,
    defaultValue: defaultView,
    onChange: onViewChange
  })

  const availableViews = useMemo(() => {
    const filtered = views.filter(isImplementedView)

    return filtered.length > 0 ? filtered : implementedViews
  }, [views])

  const handleNavigate = (direction: -1 | 0 | 1) => {
    if (direction === 0) {
      setCurrentDate(new Date())
      return
    }

    setCurrentDate(previous => shiftDate(previous, currentView, direction))
  }

  return (
    <TranslatorContext.Provider value={translator}>
      <section
        dir={isRtl(locale) ? 'rtl' : undefined}
        data-view={currentView}
        className={cn(
          'flex flex-col gap-2 font-[var(--rt-font-sans,ui-sans-serif)]',
          'text-[var(--rt-color-foreground,#0f172a)]',
          className
        )}
      >
        <SchedulerToolbar
          date={currentDate}
          view={currentView}
          views={availableViews}
          locale={locale}
          weekStartsOn={weekStartsOn}
          agendaDays={agendaDays}
          onNavigate={handleNavigate}
          onDateChange={setCurrentDate}
          searchValue={searchable ? query : undefined}
          onSearchChange={searchable ? setQuery : undefined}
          onViewChange={setCurrentView}
          events={visible}
          showOptions={showOptions}
          extra={toolbarExtra}
        />

        {currentView === 'month' ? (
          <MonthView
            date={currentDate}
            events={visible}
            locale={locale}
            weekStartsOn={weekStartsOn}
            maxEventsPerDay={maxEventsPerDay}
            onEventClick={onEventClick}
            onEventDoubleClick={onEventDoubleClick}
            onEventDelete={onEventDelete}
            renderEvent={renderEvent}
            onDayClick={onDayClick}
            onShowMore={onShowMore}
            onMonthChange={setCurrentDate}
          />
        ) : null}

        {currentView === 'agenda' ? (
          <AgendaView
            date={currentDate}
            events={visible}
            locale={locale}
            days={agendaDays}
            onEventClick={onEventClick}
            onEventDelete={onEventDelete}
            renderEvent={renderEvent}
            onDayClick={onDayClick}
          />
        ) : null}

        {currentView === 'timeline' ? (
          <TimelineView
            date={currentDate}
            events={visible}
            locale={locale}
            weekStartsOn={weekStartsOn}
            laneHeight={laneHeight}
            onEventClick={onEventClick}
            onEventDoubleClick={onEventDoubleClick}
            onEventDelete={onEventDelete}
            renderEvent={renderEvent}
            onDayClick={onDayClick}
          />
        ) : null}

        {currentView === 'week' || currentView === 'day' ? (
          <WeekView
            date={currentDate}
            events={visible}
            locale={locale}
            weekStartsOn={weekStartsOn}
            days={currentView === 'day' ? 1 : 7}
            startHour={startHour}
            endHour={endHour}
            hourHeight={hourHeight}
            onEventClick={onEventClick}
            onEventDoubleClick={onEventDoubleClick}
            onEventDelete={onEventDelete}
            renderEvent={renderEvent}
            onDayClick={onDayClick}
            onSlotClick={onSlotClick}
            onRangeSelect={onRangeSelect}
            onEventMove={onEventMove}
            onEventResize={onEventResize}
          />
        ) : null}
      </section>
    </TranslatorContext.Provider>
  )
}

/** Décalage de la période affichée selon la vue. */
export function shiftDate(
  date: Date,
  view: SchedulerView,
  direction: -1 | 1
): Date {
  switch (view) {
    case 'week':
    case 'timeline':
    case 'agenda':
      return addDays(date, direction * 7)
    case 'day':
      return addDays(date, direction)
    case 'month':
    default:
      return addMonths(date, direction)
  }
}
