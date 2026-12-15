export {
  fromLegacyEvent,
  normalizeEvents,
  parseDateInput,
  parseLegacyHour,
  sortEvents
} from './normalize'

export {
  getEventDays,
  groupEventsByDay,
  layoutOverlaps
} from './layout'
export type { LayoutOptions } from './layout'

export type {
  DateInput,
  EventId,
  EventInput,
  LegacyEvent,
  NormalizeIssue,
  NormalizeIssueReason,
  NormalizeOptions,
  NormalizeResult,
  NormalizedEvent,
  PositionedEvent
} from './types'
