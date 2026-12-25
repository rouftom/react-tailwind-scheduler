# @rouftomb/scheduler

React calendar styled with Tailwind, with no MUI dependency: event model,
overlap layout, five views (month, week, day, timeline, agenda) and a toolbar.
Today is highlighted in the week and day headers and a red line marks the
current time, as in Google Calendar.

[Demo here](https://rouftom.github.io/react-tailwind-scheduler-demo/)

```bash
bun add @rouftomb/scheduler
```

## Model

An event is a **real interval**:

```ts
import { normalizeEvents, layoutOverlaps } from '@rouftomb/scheduler'

const { events, issues } = normalizeEvents([
  {
    id: 'consult-1',
    title: 'Consultation',
    start: '2026-12-15T09:00:00',
    end: '2026-12-15T10:30:00',
    groupLabel: 'Dr Murphy',
    color: 'var(--rt-color-primary)',
    attendees: [
      { name: 'Shaun Murphy' },
      { name: 'Aïssa Diallo', color: '#a78bfa' }
    ]
  },
  { id: 'off', title: 'Férié', start: '2026-12-15', allDay: true }
])
```

`start` / `end` accept `Date`, ISO 8601 or `yyyy-MM-dd`. A `yyyy-MM-dd` date is
interpreted at **local midnight** (no UTC shift).

`normalizeEvents` sorts, fills in and validates:

| Case                     | Behaviour                                           |
| ----------------------- | ------------------------------------------------------ |
| missing `end`            | `start` + 60 min (`defaultDurationMinutes`)            |
| unreadable `end`         | reported as `invalid-end`, default duration applied    |
| `end <= start`           | reported as `end-before-start`, default duration applied |
| `allDay`                | midnight → 23:59:59.999                                |
| missing / duplicate `id` | discarded and reported (`missing-id`, `duplicate-id`)  |
| unreadable `start`       | discarded and reported (`invalid-start`)               |

Nothing is lost silently: `issues` contains `{ index, id?, reason }`.

`attendees` accepts a list `{ name, color?, avatar? }`. Without `avatar`, the
badge shows the initials on a stable colour derived from the name (or `color`
when it is provided): two renders of the same event keep the same badge. The
week, month, agenda and timeline views summarise the list with `AvatarStack`
(exported), which groups the overflow behind a "+n" and exposes the names in a
tooltip. An entry without `name` is ignored.

## Overlaps

```ts
const positioned = layoutOverlaps(events)
// [{ event, column, columns }, …]

// In the view: left = column / columns, width = 1 / columns
```

The algorithm splits the events into overlapping clusters (including
transitively: 9-10, 9:30-12, 10:30-11 form **one** cluster) then assigns the
first free column. A following cluster starts again at full width.

`groupEventsByDay()` indexes the events by day (`yyyy-MM-dd`) by splitting those
that cross midnight - the base of the week and day views.

## Component

```tsx
import { Scheduler } from '@rouftomb/scheduler'

<Scheduler
  events={events}
  defaultDate="2026-12-15"
  locale="fr"
  onEventClick={event => console.log(event.id)}
  onDayClick={date => openCreateDialog(date)}
/>
```

| Prop                                       | Role                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| `events`                                   | `EventInput[]`, normalised before rendering (invalid entries are discarded)  |
| `date` / `defaultDate`                     | controlled / uncontrolled mode (default: today)                              |
| `view` / `defaultView`                     | `month`, `week`, `day`, `timeline`, `agenda`                                 |
| `views`                                    | views offered in the selector - filtered on the ones actually rendered       |
| `locale` / `messages`                      | language (`fr-FR` → `fr`) and label overrides                                |
| `weekStartsOn`                             | `1` (Monday, default) or `0` (Sunday)                                        |
| `maxEventsPerDay`                          | events visible per month cell before the "+n" (default: 3)                   |
| `startHour` / `endHour`                    | hour range of the week/day views (default: 0-24)                             |
| `hourHeight`                               | height of one hour in pixels in the week/day views (default: 44)             |
| `laneHeight`                               | height of a lane in the timeline (default: 32)                               |
| `agendaDays`                               | number of days listed by the agenda view (default: 7)                        |
| `onEventDoubleClick`                       | double click on an event (the single click is also emitted)                  |
| `onSlotClick`                              | one-hour slot clicked/activated in the week and day views                    |
| `onRangeSelect`                            | range dragged in week/day (enables selection)                                |
| `onEventMove`                              | event moved by dragging in week/day                                          |
| `onEventDelete`                            | `Del`/`Backspace` on a focused event                                         |
| `renderEvent`                              | custom rendering of an event content                                         |
| `showOptions`                              | shows the options menu (Export CSV/PDF, Print) in the toolbar (default: `true`) |
| `toolbarExtra`                             | content appended at the end of the toolbar                                   |
| `onEventResize`                            | event resized by its bottom handle                                           |
| `searchable`                               | shows a search field in the toolbar (default: `false`)                       |
| `searchDebounceMs`                         | idle delay before applying the filter (default: 200)                         |
| `onEventClick`, `onDayClick`, `onShowMore` | interaction                                                                  |

`MonthView`, `WeekView`, `TimelineView`, `AgendaView`, `SchedulerToolbar` and
`OptionsMenu` are also exported separately if you want to compose your own
header. Mounted alone, each derives its labels from its `locale` prop; under
`<Scheduler>`, the parent translator (locale + `messages` overrides) takes
precedence.

## Options menu and export

The toolbar options menu (`OptionsMenu`, shown when `showOptions` is not
`false`) offers **Export CSV**, **Export PDF** and **Print**. Export helpers work
in the browser without any dependency:

```ts
import {
  eventsToCsv,
  eventsToPdf,
  downloadEventsCsv,
  downloadEventsPdf
} from '@rouftomb/scheduler'

const csv = eventsToCsv(events) // RFC 4180, CRLF line endings
const pdf = eventsToPdf(events, { title: 'Agenda' }) // Uint8Array (A4, Helvetica)
downloadEventsCsv(events, 'agenda.csv')
downloadEventsPdf(events, { title: 'Agenda' }, 'agenda.pdf')
```

The exports use the normalised event model (`NormalizedEvent`): ISO start/end,
all-day flag, group, person, colour and attendee names. The PDF writer paginates
long lists and approximates characters outside WinAnsi. Menu labels come from
`@rouftomb/core` messages (`options`, `exportCsv`, `exportPdf`, `print`) and
follow the scheduler locale or `messages` overrides.

## Week / day view

`WeekView` shows an hourly grid, one column per day (`days={7}`) or a single one
(`days={1}`):

```tsx
<WeekView
  date={new Date(2026, 11, 16)}
  events={events}
  days={7}
  startHour={8}
  endHour={20}
  hourHeight={48}
  locale="fr-FR"
/>
```

Two behaviour points:

- an event from 10 pm to 2 am is **clipped** on each day: 10 pm → midnight on the
  first, midnight → 2 am on the next (otherwise it would block the whole
  following day in the overlap computation);
- all-day events leave the grid and occupy the top band.

The computation is isolated in `buildWeekLayout(events, date, options)` (exported
and tested): it returns, per day, the all-day events and, for each timed event,
`column`/`columns` plus `startMinutes`/`endMinutes` from the top of the grid. The
pixel rendering only multiplies by `hourHeight`.

Each hour of each day is a transparent button **under** the events:
`onSlotClick(start, end)` receives the clicked hour (or the one activated with the
keyboard), which gives the entry point of a creation. Only one cell is tabbable:
`↓`/`↑` one hour, `←`/`→` one day, `Home`/`End` to the bounds of the day,
`Enter`/`Space` to select. Arrows stay within the displayed week; changing the
period remains the toolbar's job.

## Styling

The components use Tailwind classes and the `--rt-*` variables of the foundation,
**each with a hard-coded fallback**: the view is readable without configuration.

With Tailwind v4, ask it to scan the package and inject the tokens:

```css
@import 'tailwindcss';
@source '../node_modules/@rouftomb/scheduler/dist';
```

```ts
import { defaultTokens, tokensToCssText } from '@rouftomb/core'

document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: tokensToCssText(defaultTokens)
  })
)
```

Tailwind v3: add the same `dist` path to `content`.

An event `color` colours the side bar of the badge (the background stays
neutral), which guarantees a correct contrast with any colour.

## Timeline

Horizontal timeline over the week, one row per resource (`groupLabel`, otherwise
`user`, otherwise "unassigned"):

```tsx
<TimelineView date={date} events={events} locale="fr-FR" laneHeight={32} />
```

- an overnight event stays **one continuous bar** (unlike the week view, which
  splits it at midnight);
- an all-day event covers whole days;
- overlaps of the same resource are spread across lanes (`lane`).

`buildTimelineLayout(events, date, { weekStartsOn })` is exported: it returns
`startRatio`/`endRatio` ratios (0 → 1 over the period), so the rendering handles
no date at all.

## Accessibility and keyboard

The month grid exposes `role="grid"` with rows (`role="row"`), `columnheader`
headers and `gridcell` cells. Today is marked `aria-current="date"` (never
`aria-selected`: no selection exists).

Only one month cell is in the tab order (*roving tabindex*), then:

| Key                | Action                                                   |
| --------------------- | -------------------------------------------------------- |
| `←` / `→`             | previous / next day                                      |
| `↑` / `↓`             | previous / next week                                     |
| `Home` / `End`        | first / last day of the week                             |
| `PageUp` / `PageDown` | previous / next month (when `onMonthChange` is provided) |
| `Enter` / `Space`     | activates the day (`onDayClick`)                         |

`MonthView` exposes `onMonthChange` for pagination; `Scheduler` wires it to its
current date. Mounted alone without this callback, the view does not change month
from the keyboard - it cannot decide on behalf of the caller.

The week and day views expose the hours as tabbable cells (*roving tabindex*):
`↓`/`↑` one hour, `←`/`→` one day, `Home`/`End` to the bounds, `Enter`/`Space` to
select. The date picker follows the same model (arrows reversed in RTL) and closes
on `Escape`.

An `axe-core` audit runs on the views, the empty state, the "+n", the open picker
and an Arabic view (`src/__tests__/a11y.test.tsx`). The `color-contrast` rule is
disabled there: happy-dom does not compute layout; the colours come from the
`--rt-*` tokens, tested in `@rouftomb/core`.

## Date picker

The toolbar shows a calendar button as soon as `onDateChange` is provided
(`Scheduler` wires it to its current date):

```tsx
<Scheduler date={date} onDateChange={setDate} events={events} />
```

The panel (`DatePickerPopover`, exported) is written on `getMonthMatrix` - no
`react-day-picker`, so no stylesheet to import and a rendering identical to the
views (week start, `Intl` labels, `--rt-*` tokens). It is not modal: `Escape` or
an outside click closes it, and focus returns to the button; only one cell is
tabbable, the arrows move the cursor (reversed in RTL), `PageUp`/`PageDown` change
month, `Enter`/`Space` select.

## Agenda view

`AgendaView` lists the events of several days in a row, grouped by day - the view
that stays readable on a small screen, without a horizontal grid.

```tsx
<Scheduler events={events} defaultView="agenda" agendaDays={7} />
```

- `days` (`agendaDays` on `Scheduler`): number of days listed, 7 by default;
- `includeEmptyDays`: keep the days without any event (default `false`);
- an event is attached to the **first** day of the window it touches: an on-call
  shift started the day before appears on the first displayed day, a multi-day
  event only on its start day;
- all-day events come before the timed events; the computation is isolated in
  `buildAgenda(events, date, options)` (exported and tested);
- `onEventClick` and `onDayClick` work as in the other views.

The toolbar title covers the period (`15 - 21 Dec 2026`) and the navigation moves
forward by `days` days.

## Interaction

- `onEventClick` / `onEventDoubleClick` on the events of every view. A double
  click **also** emits the single click (no timer that would delay the
  selection): the caller decides, for example by opening the editor on the double
  click only.
- `onDayClick` on the day numbers (month, week headers, timeline).
- `onSlotClick(start, end)` on each hour of the week/day views.

### Move and resize

Providing `onEventMove` (drag the body) or `onEventResize` (bottom handle) makes
the timed events manipulable:

```tsx
<Scheduler
  events={items}
  onEventMove={(event, { start, end }) => update(event.id, { start, end })}
  onEventResize={(event, { start, end }) => update(event.id, { start, end })}
/>
```

- the step is **the grid hour**; `moveEventRange` keeps the duration and the
  starting minutes (`09:30` dragged to 14:00 becomes `14:30`), `resizeEventRange`
  ends the event at the end of the hovered cell;
- the computation is isolated in `moveEventRange` / `resizeEventRange` (exported
  and tested), without reading layout: no `getBoundingClientRect`, so the same
  behaviour in RTL and inside a scrolling container;
- a **click without a move** remains a click (`onEventClick`), and the click that
  follows a drag is neutralised; an event straddling midnight is neither moved
  nor resized (its geometry only describes a portion of a day);
- the keyboard does not go through dragging: `onEventDoubleClick` opens the
  editor, where the hours are typed with the keyboard (`EventEditorDialog`);
- while a drag is active, the events switch to `pointer-events: none` after
  4 px to let the pointer reach the cells, and the targeted cell is tinted; the
  duration stays in milliseconds, so daylight saving time changes can shift it by
  one hour (rare case, documented).

### Range selection

The toolbar replaces the old view buttons with a **non-native selector** (icon +
text, `ViewSelect`): an `aria-haspopup="listbox"` trigger opens an ARIA listbox,
navigable with arrows, `Home`/`End`, `Enter` and `Escape`. `views` still filters
the offered options.

Providing `onRangeSelect` enables the selection in the week and day views:

```tsx
<Scheduler
  events={events}
  onRangeSelect={(start, end) => openDialog(start, end)}
/>
```

- **drag** from one cell to another: `off(pointerup)` outside the grid still
  validates, a `pointercancel` does too;
- `Shift` + arrows extends the range from the active cell, `Enter` validates it,
  `Escape` cancels it;
- the range is **ordered** (dragging from bottom to top or right to left gives the
  same interval) and can cross midnight;
- one-hour granularity: `9:00 → 11:00` covers 9:00 → 12:00 (end bound exclusive);
- as long as `onRangeSelect` is provided, a simple click is worth a one-hour range
  and the click that follows a drag does not emit `onSlotClick` - the two
  callbacks never fire twice.

The preview (tinted cells) uses `color-mix()` on `--rt-color-primary`, with no
hard-coded colour. Moving and resizing are described above; keyboard deletion goes
through `onEventDelete`.

## Create / edit dialog

`EventEditorDialog` is self-contained: `Scheduler` does not mount it, the
application decides when to open it - which is what allows plugging a real
mutation into it.

```tsx
const [editor, setEditor] = useState(null)

<Scheduler
  events={items}
  onRangeSelect={(start, end) => setEditor({ range: { start, end } })}
  onEventDoubleClick={event => setEditor({ event })}
/>

<EventEditorDialog
  open={editor !== null}
  event={editor?.event ?? null}
  defaultRange={editor?.range ?? null}
  locale="fr-FR"
  onCancel={() => setEditor(null)}
  onSubmit={draft => {
    /* create or update, then setEditor(null) */
  }}
/>
```

- **native** `<dialog>` + `showModal()`: focus trap, inert background and `Escape`
  come from the browser - no Radix, no external CSS; fallback to the `open`
  attribute when `showModal` does not exist (SSR, tests);
- fields: title, **separate date and time** for each bound (`<input type="date">`
  + `<input type="time">`) and all-day - two columns that stack on mobile,
  without `datetime-local` side by side;
- validation: non-empty title, genuinely existing date (`2026-02-31` is
  rejected), end strictly after start, translated messages and `role="alert"`;
- `onSubmit` receives `{ title, start, end, allDay }` as `Date` and **does not
  close** the dialog: the caller closes it, or displays a business error;
- `toDateInputValue`, `toTimeInputValue`, `toDateTimeInputValue` and
  `parseDateTimeInput` are exported (`yyyy-MM-dd`, `HH:mm`, and local parsing
  without overflow).

`slots` replaces part of the dialog without losing validation:

```tsx
<EventEditorDialog
  open
  onSubmit={save}
  onCancel={close}
  slots={{
    header: ({ t }) => <h2>{t('createEvent')}</h2>,
    fields: ({ fields, errors, setField, t }) => <MonFormulaire … />,
    footer: ({ submit, cancel, t }) => <MesActions … />
  }}
/>
```

### Keyboard delete

`onEventDelete` is called on `Del` or `Backspace` (without a modifier) when an
event button has focus. The component deletes nothing itself: the application
decides (confirmation, mutation, cancellation).

Interactions are complete: click, double click, range selection, move, resize and
keyboard delete.

## Slots and customisation

Two extension points, without reimplementing the interactions:

```tsx
<Scheduler
  events={items}
  toolbarExtra={<button onClick={exportIcs}>Exporter</button>}
  renderEvent={(event, view) =>
    view === 'month' ? (
      <span className="font-medium">{event.title}</span>
    ) : (
      <span>{event.title}</span>
    )
  }
  onEventDelete={event => remove(event.id)}
/>
```

- `renderEvent(event, view)` replaces the **content** of the event button (time +
  title by default, title alone for an all-day event) in the four views; the
  button, its accessible title, the click, the double click, the keyboard
  deletion and the drag remain handled by the component. The view is passed so
  the density can be adapted (`month` is more compact than `week`).
- `toolbarExtra` adds content at the end of the native toolbar (export button,
  filter, time zone selector…) without replacing the navigation, the date picker
  or the search.
- each event button carries `data-event="<id>"` in the four views: an external
  context menu (right click, magnifier, sidebar) finds the event back with
  `event.target.closest('[data-event]')`.

Completely replacing the toolbar or the dialog remains possible by composing the
exported bricks (`SchedulerToolbar`, the views, `EventEditorDialog`) rather than
overriding `Scheduler`.

## Search

`searchable` adds a field in the toolbar; filtering applies to all the views after
an idle delay (`searchDebounceMs`):

```tsx
<Scheduler events={events} searchable searchDebounceMs={200} />
```

`filterEvents(events, query)` (exported) indexes the title, `groupLabel` and
`user`, ignores accents and case - `medecin` finds "Médecin", `DINER` finds
"Dîner". An empty query returns **the same array**, so the views do not recompute
their layout. The typing itself is not delayed: the field stays controlled, only
the filter waits (`useDebouncedValue` in `@rouftomb/core`).

## License

MIT (c) rouftom
