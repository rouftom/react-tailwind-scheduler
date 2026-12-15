# @rouftomb/scheduler

Calendrier React pour Tailwind, sans dépendance MUI. **État actuel** : modèle
d'événements, layout des chevauchements, vue **mois** et toolbar. Les vues
semaine/jour/timeline arrivent ensuite — voir `PLAN.md`, Phase 2.

```bash
bun add @rouftomb/scheduler
```

## Modèle

L'API v2 de `react-mui-scheduler` portait `date` + `startHour`/`endHour` en
chaînes, ce qui rendait les événements de plus d'une heure et les chevauchements
impossibles à rendre correctement. Ici, un événement est un **intervalle réel** :

```ts
import { normalizeEvents, layoutOverlaps } from '@rouftomb/scheduler'

const { events, issues } = normalizeEvents([
  {
    id: 'consult-1',
    title: 'Consultation',
    start: '2026-12-15T09:00:00',
    end: '2026-12-15T10:30:00',
    groupLabel: 'Dr Murphy',
    color: 'var(--rt-color-primary)'
  },
  { id: 'off', title: 'Férié', start: '2026-12-15', allDay: true }
])
```

`start` / `end` acceptent `Date`, ISO 8601 ou `yyyy-MM-dd`. Une date `yyyy-MM-dd`
est interprétée à **minuit local** (pas de décalage UTC).

`normalizeEvents` trie, complète et valide :

| Cas | Comportement |
|---|---|
| `end` absent | `start` + 60 min (`defaultDurationMinutes`) |
| `end` illisible | signalé `invalid-end`, durée par défaut appliquée |
| `end <= start` | signalé `end-before-start`, durée par défaut appliquée |
| `allDay` | minuit → 23:59:59.999 |
| `id` absent / en double | écarté et signalé (`missing-id`, `duplicate-id`) |
| `start` illisible | écarté et signalé (`invalid-start`) |

Rien n'est perdu silencieusement : `issues` contient `{ index, id?, reason }`.

## Chevauchements

```ts
const positioned = layoutOverlaps(events)
// [{ event, column, columns }, …]

// Dans la vue : left = column / columns, width = 1 / columns
```

L'algorithme découpe les événements en grappes qui se chevauchent (y compris par
transitivité : 9-10, 9 h 30-12, 10 h 30-11 forment **une** grappe) puis affecte
la première colonne libre. Une grappe suivante repart en pleine largeur.

`groupEventsByDay()` indexe les événements par jour (`yyyy-MM-dd`) en découpant
ceux qui traversent minuit — la base des vues semaine et jour.

## Migration depuis `react-mui-scheduler`

```ts
import { fromLegacyEvent, normalizeEvents } from '@rouftomb/scheduler'

const { events } = normalizeEvents(legacyEvents.map(fromLegacyEvent))
```

`fromLegacyEvent` convertit `label`, `date`, `startHour`/`endHour` (format
`04:00 AM`) et conserve `color`, `groupLabel`, `user`, `icon`.

## Composant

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

| Prop | Rôle |
|---|---|
| `events` | `EventInput[]`, normalisés avant rendu (les entrées invalides sont écartées) |
| `date` / `defaultDate` | mode contrôlé / non contrôlé (défaut : aujourd'hui) |
| `view` / `defaultView` | `month` (seule implémentée) ; `week`, `day`, `timeline` à venir |
| `views` | vues proposées dans le sélecteur — filtrées sur celles réellement rendues |
| `locale` / `messages` | langue (`fr-FR` → `fr`) et surcharges de libellés |
| `weekStartsOn` | `1` (lundi, défaut) ou `0` (dimanche) |
| `maxEventsPerDay` | événements visibles par cellule avant le « +n » (défaut : 3) |
| `onEventClick`, `onDayClick`, `onShowMore` | interaction |

`MonthView` et `SchedulerToolbar` sont aussi exportés séparément si tu veux
composer ton propre en-tête.

## Styling

Les composants utilisent des classes Tailwind et les variables `--rt-*` du
socle, **chacune avec un repli en dur** : la vue est lisible sans configuration.

Avec Tailwind v4, demandez-lui de scanner le paquet et injectez les tokens :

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

Tailwind v3 : ajoutez le même chemin `dist` à `content`.

`color` d'un événement colore la barre latérale de la pastille (le fond reste
neutre), ce qui garantit un contraste correct avec n'importe quelle couleur.
