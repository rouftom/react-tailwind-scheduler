# @rouftomb/scheduler

Calendrier React pour Tailwind, sans dépendance MUI. **État actuel** : modèle
d'événements, layout des chevauchements, les **cinq vues** (mois, semaine,
jour, timeline) et la toolbar — voir `PLAN.md`, Phase 2.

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
    color: 'var(--rt-color-primary)',
    attendees: [
      { name: 'Shaun Murphy' },
      { name: 'Aïssa Diallo', color: '#a78bfa' }
    ]
  },
  { id: 'off', title: 'Férié', start: '2026-12-15', allDay: true }
])
```

`start` / `end` acceptent `Date`, ISO 8601 ou `yyyy-MM-dd`. Une date `yyyy-MM-dd`
est interprétée à **minuit local** (pas de décalage UTC).

`normalizeEvents` trie, complète et valide :

| Cas                     | Comportement                                           |
| ----------------------- | ------------------------------------------------------ |
| `end` absent            | `start` + 60 min (`defaultDurationMinutes`)            |
| `end` illisible         | signalé `invalid-end`, durée par défaut appliquée      |
| `end <= start`          | signalé `end-before-start`, durée par défaut appliquée |
| `allDay`                | minuit → 23:59:59.999                                  |
| `id` absent / en double | écarté et signalé (`missing-id`, `duplicate-id`)       |
| `start` illisible       | écarté et signalé (`invalid-start`)                    |

Rien n'est perdu silencieusement : `issues` contient `{ index, id?, reason }`.

`attendees` accepte une liste `{ name, color?, avatar? }`. Sans `avatar`, la
pastille affiche les initiales sur une couleur stable dérivée du nom (ou
`color` quand elle est fournie) : deux rendus du même événement gardent la même
pastille. Les vues semaine, mois, agenda et timeline résument la liste avec
`AvatarStack` (exporté), qui regroupe le surplus derrière un « +n » et expose
les noms en infobulle. Une entrée sans `name` est ignorée.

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

## Pont avec les événements v2

```ts
import { fromLegacyEvent, normalizeEvents } from '@rouftomb/scheduler'

const { events } = normalizeEvents(legacyEvents.map(fromLegacyEvent))
```

`fromLegacyEvent` convertit `label`, `date`, `startHour`/`endHour` (format
`04:00 AM`) et conserve `color`, `groupLabel`, `user`, `icon`. Le tableau de
correspondance complet (options, toolbar, callbacks) est en fin de document.

## Composant

```tsx
import { Scheduler } from '@rouftomb/scheduler'

;<Scheduler
  events={events}
  defaultDate="2026-12-15"
  locale="fr"
  onEventClick={event => console.log(event.id)}
  onDayClick={date => openCreateDialog(date)}
/>
```

| Prop                                       | Rôle                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| `events`                                   | `EventInput[]`, normalisés avant rendu (les entrées invalides sont écartées) |
| `date` / `defaultDate`                     | mode contrôlé / non contrôlé (défaut : aujourd'hui)                          |
| `view` / `defaultView`                     | `month`, `week`, `day`, `timeline`, `agenda`                                 |
| `views`                                    | vues proposées dans le sélecteur — filtrées sur celles réellement rendues    |
| `locale` / `messages`                      | langue (`fr-FR` → `fr`) et surcharges de libellés                            |
| `weekStartsOn`                             | `1` (lundi, défaut) ou `0` (dimanche)                                        |
| `maxEventsPerDay`                          | événements visibles par cellule mois avant le « +n » (défaut : 3)            |
| `startHour` / `endHour`                    | plage horaire des vues semaine/jour (défaut : 0–24)                          |
| `hourHeight`                               | hauteur d'une heure en pixels dans les vues semaine/jour (défaut : 44)       |
| `laneHeight`                               | hauteur d'un couloir dans la timeline (défaut : 32)                          |
| `agendaDays`                               | nombre de jours listés par la vue agenda (défaut : 7)                        |
| `onEventDoubleClick`                       | double-clic sur un événement (le clic simple est aussi émis)                 |
| `onSlotClick`                              | créneau d'une heure cliqué/activé dans semaine et jour                       |
| `onRangeSelect`                            | plage glissée dans semaine/jour (active la sélection)                        |
| `onEventMove`                              | événement déplacé au glisser dans semaine/jour                               |
| `onEventDelete`                            | `Suppr`/`Retour arrière` sur un événement ayant le focus                     |
| `renderEvent`                              | rendu personnalisé du contenu d'un événement                                 |
| `toolbarExtra`                             | contenu ajouté à la fin de la toolbar                                        |
| `onEventResize`                            | événement redimensionné par sa poignée basse                                 |
| `searchable`                               | affiche un champ de recherche dans la toolbar (défaut : `false`)             |
| `searchDebounceMs`                         | délai d'inactivité avant d'appliquer le filtre (défaut : 200)                |
| `onEventClick`, `onDayClick`, `onShowMore` | interaction                                                                  |

`MonthView`, `WeekView`, `TimelineView`, `AgendaView` et `SchedulerToolbar` sont aussi
exportés séparément si tu veux composer ton propre en-tête. Montées seules,
chacune déduit ses libellés de sa prop `locale` ; sous `<Scheduler>`, le
traducteur (locale + surcharges `messages`) du parent l'emporte.

## Vue semaine / jour

`WeekView` affiche une grille horaire, une colonne par jour (`days={7}`) ou une
seule (`days={1}`) :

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

Deux points de comportement :

- un événement de 22 h à 2 h est **rogné** sur chaque jour : 22 h → minuit le
  premier, minuit → 2 h le lendemain (sinon il bloquerait toute la journée
  suivante dans le calcul des chevauchements) ;
- les événements « journée entière » sortent de la grille et occupent la bande
  supérieure.

Le calcul est isolé dans `buildWeekLayout(events, date, options)` (exporté et
testé) : il renvoie, par jour, les événements journée entière et, pour chaque
événement horaire, `column`/`columns` plus `startMinutes`/`endMinutes` depuis le
haut de la grille. Le rendu en pixels ne fait plus que multiplier par
`hourHeight`.

Chaque heure de chaque jour est un bouton transparent **sous** les événements :
`onSlotClick(start, end)` reçoit l'heure cliquée (ou activée au clavier), ce qui
donne le point d'entrée d'une création. Une seule case est tabulable :
`↓`/`↑` d'une heure, `←`/`→` d'un jour, `Home`/`End` aux bornes de la journée,
`Entrée`/`Espace` pour sélectionner. Les flèches restent dans la semaine
affichée ; changer de période reste le rôle de la toolbar.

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

## Timeline

Frise horizontale sur la semaine, une ligne par ressource (`groupLabel`, sinon
`user`, sinon « non assigné ») :

```tsx
<TimelineView date={date} events={events} locale="fr-FR" laneHeight={32} />
```

- un événement de nuit reste **une barre continue** (contrairement à la vue
  semaine, qui le découpe à minuit) ;
- une journée entière couvre des jours complets ;
- les recouvrements d'une même ressource sont répartis en couloirs (`lane`).

`buildTimelineLayout(events, date, { weekStartsOn })` est exporté : il renvoie
des ratios `startRatio`/`endRatio` (0 → 1 sur la période), donc le rendu ne
manipule aucune date.

## Accessibilité et clavier

La grille mois expose `role="grid"` avec des lignes (`role="row"`), des en-têtes
`columnheader` et des `gridcell`. Aujourd'hui est marqué `aria-current="date"`
(jamais `aria-selected` : aucune sélection n'existe).

Une seule case mois est dans l'ordre de tabulation (_roving tabindex_), puis :

| Touche                | Action                                                   |
| --------------------- | -------------------------------------------------------- |
| `←` / `→`             | jour précédent / suivant                                 |
| `↑` / `↓`             | semaine précédente / suivante                            |
| `Home` / `End`        | premier / dernier jour de la semaine                     |
| `PageUp` / `PageDown` | mois précédent / suivant (si `onMonthChange` est fourni) |
| `Entrée` / `Espace`   | active le jour (`onDayClick`)                            |

`MonthView` expose `onMonthChange` pour la pagination ; `Scheduler` le câble sur
sa date courante. Montée seule sans ce callback, la vue ne change pas de mois au
clavier — elle ne peut pas décider à la place de l'appelant.

Les vues semaine et jour exposent les heures comme des cases tabulables
(_roving tabindex_) : `↓`/`↑` d'une heure, `←`/`→` d'un jour, `Home`/`End` aux
bornes, `Entrée`/`Espace` pour sélectionner. Le sélecteur de date suit le même
modèle (flèches inversées en RTL) et referme sur `Échap`.

Un audit `axe-core` tourne sur les vues, l'état vide, le « +n », le
sélecteur ouvert et une vue arabe (`src/__tests__/a11y.test.tsx`). La règle
`color-contrast` y est désactivée : happy-dom ne calcule pas de mise en page ; les
couleurs viennent des tokens `--rt-*`, testés dans `@rouftomb/core`.

## Sélecteur de date

La toolbar affiche un bouton calendrier dès que `onDateChange` est fourni
(`Scheduler` le câble sur sa date courante) :

```tsx
<Scheduler date={date} onDateChange={setDate} events={events} />
```

Le panneau (`DatePickerPopover`, exporté) est écrit sur `getMonthMatrix` — pas de
`react-day-picker`, donc pas de feuille de style à importer et un rendu identique
aux vues (début de semaine, libellés `Intl`, tokens `--rt-*`). Il n'est pas
modal : `Échap` ou un clic extérieur le referme, et le focus revient au bouton ;
une seule case est tabulable, les flèches déplacent le curseur (inversées en
RTL), `PageUp`/`PageDown` changent de mois, `Entrée`/`Espace` sélectionnent.

## Vue agenda

`AgendaView` liste les événements de plusieurs jours à la suite, groupés par
journée — la vue qui reste lisible sur petit écran, sans grille horizontale.

```tsx
<Scheduler events={events} defaultView="agenda" agendaDays={7} />
```

- `days` (`agendaDays` sur `Scheduler`) : nombre de jours listés, 7 par défaut ;
- `includeEmptyDays` : garder les journées sans événement (défaut `false`) ;
- un événement est rattaché au **premier** jour de la fenêtre qu'il touche : une
  astreinte commencée la veille apparaît sur le premier jour affiché, un
  événement multi-jours uniquement sur son jour de début ;
- la journée entière passe avant les événements horaires ; le calcul est isolé
  dans `buildAgenda(events, date, options)` (exporté et testé) ;
- `onEventClick` et `onDayClick` fonctionnent comme dans les autres vues.

Le titre de la toolbar couvre la période (`15 – 21 déc. 2026`) et la navigation
avance de `days` jours.

## Interaction

- `onEventClick` / `onEventDoubleClick` sur les événements de toutes les vues. Un
  double-clic émet **aussi** le clic simple (pas de temporisation qui
  retarderait la sélection) : l'appelant décide, par exemple en ouvrant
  l'éditeur sur le double-clic seulement.
- `onDayClick` sur les numéros de jour (mois, en-têtes semaine, timeline).
- `onSlotClick(start, end)` sur chaque heure des vues semaine/jour.

### Déplacement et redimensionnement

Fournir `onEventMove` (glisser le corps) ou `onEventResize` (poignée basse)
rend les événements horaires manipulables :

```tsx
<Scheduler
  events={items}
  onEventMove={(event, { start, end }) => update(event.id, { start, end })}
  onEventResize={(event, { start, end }) => update(event.id, { start, end })}
/>
```

- le pas est **l'heure de la grille** ; `moveEventRange` conserve la durée et les
  minutes de départ (`09:30` déplacé sur 14 h devient `14:30`), `resizeEventRange`
  termine l'événement à la fin de la case survolée ;
- le calcul est isolé dans `moveEventRange` / `resizeEventRange` (exportés et
  testés), sans lecture de mise en page : pas de `getBoundingClientRect`, donc
  même comportement en RTL et sous conteneur défilant ;
- un **clic sans déplacement** reste un clic (`onEventClick`), et le clic qui
  suit un glisser est neutralisé ; un événement à cheval sur minuit n'est ni
  déplacé ni redimensionné (sa géométrie ne décrit qu'une portion de journée) ;
- le clavier ne passe pas par le glisser : `onEventDoubleClick` ouvre l'éditeur
  où les heures se saisissent au clavier (`EventEditorDialog`) ;
- sous un glisser actif, les événements passent en `pointer-events: none` après
  4 px pour laisser le pointeur atteindre les cases, et la case visée est
  teintée ; la durée reste en millisecondes, les changements d'heure d'été
  peuvent donc la décaler d'une heure (cas rare, documenté).

### Sélection de plage

La toolbar remplace les anciens boutons de vue par un **sélecteur non natif**
(icône + texte, `ViewSelect`) : un déclencheur `aria-haspopup="listbox"` ouvre
une listbox ARIA, navigable aux flèches, `Home`/`End`, `Entrée` et `Échap`.
`views` filtre toujours les options proposées.

Fournir `onRangeSelect` active la sélection dans les vues semaine et jour :

```tsx
<Scheduler
  events={events}
  onRangeSelect={(start, end) => openDialog(start, end)}
/>
```

- **glisser** d'une case à l'autre : `off(pointerup)` à l'extérieur de la grille
  valide quand même, un `pointercancel` aussi ;
- `Maj` + flèches étend la plage depuis la case active, `Entrée` la valide,
  `Échap` l'annule ;
- la plage est **ordonnée** (glisser de bas en haut ou de droite à gauche donne
  le même intervalle) et peut traverser minuit ;
- granularité d'une heure : `9 h → 11 h` couvre 9 h → 12 h (borne de fin
  exclusive) ;
- tant que `onRangeSelect` est fourni, un simple clic vaut une plage d'une
  heure et le clic qui suit un glisser n'émet pas `onSlotClick` — les deux
  callbacks ne se déclenchent jamais en double.

L'aperçu (cases teintées) utilise `color-mix()` sur `--rt-color-primary`, sans
couleur codée en dur. Le déplacement et le redimensionnement sont décrits plus
haut ; la suppression au clavier passe par `onEventDelete`.

## Dialogue de création / édition

`EventEditorDialog` est autonome : `Scheduler` ne le monte pas, l'application
décide quand l'ouvrir — c'est ce qui permet d'y brancher une vraie mutation.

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
    /* créer ou mettre à jour, puis setEditor(null) */
  }}
/>
```

- `<dialog>` **natif** + `showModal()` : piège de focus, fond inerte et `Échap`
  viennent du navigateur — pas de Radix, pas de CSS externe ; repli sur
  l'attribut `open` quand `showModal` n'existe pas (SSR, tests) ;
- champs : titre, **date et heure séparées** pour chaque borne (`<input
type="date">` + `<input type="time">`) et journée entière — deux colonnes
  qui passent en pile sur mobile, sans `datetime-local` côte à côte ;
- validation : titre non vide, date réellement existante (`2026-02-31` est
  refusé), fin strictement postérieure au début, messages traduits et
  `role="alert"` ;
- `onSubmit` reçoit `{ title, start, end, allDay }` en `Date` et **ne ferme
  pas** le dialogue : l'appelant referme, ou affiche une erreur métier ;
- `toDateInputValue`, `toTimeInputValue`, `toDateTimeInputValue` et
  `parseDateTimeInput` sont exportés (`yyyy-MM-dd`, `HH:mm`, et parsing local
  sans débordement).

`slots` remplace une partie du dialogue sans perdre la validation :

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

### Suppression au clavier

`onEventDelete` est appelé sur `Suppr` ou `Retour arrière` (sans modificateur)
quand un bouton d'événement a le focus. Le composant ne supprime rien lui-même :
l'application décide (confirmation, mutation, annulation).

Les interactions sont complètes : clic, double-clic, sélection de plage,
déplacement, redimensionnement et suppression au clavier.

## Slots et personnalisation

Deux points d'extension, sans réimplémenter les interactions :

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

- `renderEvent(event, view)` remplace le **contenu** du bouton d'événement
  (heure + titre par défaut, titre seul en journée entière) dans les quatre
  vues ; le bouton, son titre accessible, le clic, le double-clic, la
  suppression au clavier et le glisser restent gérés par le composant. La vue
  est passée pour adapter la densité (`month` est plus compact que `week`).
- `toolbarExtra` ajoute du contenu à la fin de la toolbar native (bouton
  d'export, filtre, sélecteur de fuseau…) sans remplacer la navigation, le
  sélecteur de date ni la recherche.
- chaque bouton d'événement porte `data-event="<id>"` dans les quatre vues :
  un menu contextuel externe (clic droit, loupe, barre latérale) retrouve
  l'événement avec `event.target.closest('[data-event]')`.

Le remplacement complet de la toolbar ou du dialogue reste possible en
composant les briques exportées (`SchedulerToolbar`, vues, `EventEditorDialog`)
plutôt qu'en surchargeant `Scheduler`.

## Recherche

`searchable` ajoute un champ dans la toolbar ; le filtrage s'applique à toutes
les vues après un délai d'inactivité (`searchDebounceMs`) :

```tsx
<Scheduler events={events} searchable searchDebounceMs={200} />
```

`filterEvents(events, query)` (exporté) indexe le titre, `groupLabel` et `user`,
ignore accents et casse — `medecin` trouve « Médecin », `DINER` trouve « Dîner ».
Une requête vide renvoie **le même tableau**, donc les vues ne recalculent pas
leur layout. La saisie elle-même n'est pas retardée : le champ reste contrôlé,
seul le filtre attend (`useDebouncedValue` dans `@rouftomb/core`).

## Migration depuis `react-mui-scheduler` v2

Le modèle d'événement change : v2 ne portait qu'une date et deux libellés
d'heure, v3 travaille sur un `start`/`end` réels. `fromLegacyEvent` fait le pont
pendant la transition :

```tsx
import { fromLegacyEvent } from '@rouftomb/scheduler'

const events = legacyEvents.map(fromLegacyEvent)
```

| v2 (`react-mui-scheduler` 2.x)                                         | v3 (`@rouftomb/scheduler`)                                                                  |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `events: { id, label, date, startHour, endHour }`                      | `events: { id, title, start, end, allDay?, color?, groupLabel?, user? }` (`Date` ou ISO)    |
| `options.defaultMode`                                                  | `defaultView` (`month`, `week`, `day`, `timeline`, `agenda`)                                |
| `options.startWeekOn: 'mon' \| 'sun'`                                  | `weekStartsOn: 1 \| 0`                                                                      |
| `options.transitionMode`                                               | retiré : plus d'animation de changement de vue, le CSS de l'hôte décide                     |
| `options.minWidth` / `maxWidth` / `minHeight` / `maxHeight` / `height` | `className` / `style` sur le conteneur                                                      |
| `alertProps` (Alerte MUI)                                              | retiré : la notification est du ressort de l'application                                    |
| `toolbarProps.showSearchBar`                                           | `searchable`                                                                                |
| `toolbarProps.showSwitchModeButtons`                                   | `views` (liste des vues proposées) — une seule vue masque le sélecteur                      |
| `toolbarProps.showDatePicker`                                          | le sélecteur apparaît dès que `onDateChange` est fourni                                     |
| `toolbarProps.showOptions`                                             | `toolbarExtra`                                                                              |
| `locale` / `messages`                                                  | identiques ; `messages` est typé (`CommonMessages`) et fusionné                             |
| `legacyStyle`                                                          | retiré : un seul rendu                                                                      |
| `PaperProps`                                                           | `className`                                                                                 |
| `preventDefaultOnSearch`                                               | retiré : la recherche n'est pas un formulaire soumis                                        |
| `onCellClick(event, row, day)`                                         | `onDayClick(date)`, `onSlotClick(start, end)`, `onRangeSelect(start, end)`                  |
| `onTaskClick(event, task)`                                             | `onEventClick(event)` + `onEventDoubleClick(event)`                                         |
| `onEventsChange(event)`                                                | `onEventMove(event, range)` / `onEventResize(event, range)` + mutation côté application     |
| `onSearchResult(result)`                                               | retiré : le filtre s'applique en interne (`filterEvents` est exporté pour filtrer en amont) |
| `onAlertCloseButtonClicked`                                            | retiré avec `alertProps`                                                                    |

Ajouts v3 sans équivalent v2 : vue `agenda`, `onEventDelete`,
`renderEvent`, `onSlotClick`, `onRangeSelect`, `onEventMove`, `onEventResize`,
`startHour`/`endHour`, `hourHeight`, `laneHeight`, `agendaDays`,
`defaultDurationMinutes`, `searchDebounceMs`.

Les heures de v2 (`'04:00 AM'`) sont lues en heure locale par
`fromLegacyEvent` ; un événement sans heure devient une journée entière.
