# @rouftomb/scheduler

Calendrier React pour Tailwind, sans dépendance MUI. **État actuel : la couche
de données** (modèle d'événements, validation, layout des chevauchements). Les
vues mois/semaine/jour/timeline arrivent ensuite — voir `PLAN.md`, Phase 2.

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
