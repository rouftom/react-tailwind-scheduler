# @rouftomb/scheduler

## 0.5.2

### Patch Changes

- 7170af9: Le README du paquet documente le repère du jour et de l'heure courantes et
  pointe vers la démo publiée sur GitHub Pages, visible sur la page npm.

## 0.5.1

### Patch Changes

- 7218a7b: Déclarer `@rouftomb/core` avec une plage de versions publiable (`^0.3.0`) au
  lieu du protocole `workspace:^`, que npm ne réécrit pas à la publication : le
  paquet publié réclamait une dépendance inexistante sur le registre et
  l'installation échouait avec `EUNSUPPORTEDPROTOCOL`. Le lien vers le paquet du
  monorepo reste actif en développement, la version publiée satisfaisant la
  plage.

## 0.5.0

### Minor Changes

- e8905fd: Signale le jour courant et l'heure courante dans les vues semaine et jour : la
  date du jour est mise en avant dans l'en-tête et une ligne rouge avec une
  pastille marque l'instant présent dans sa colonne, rafraîchie toutes les 30
  secondes. Le repère suit `startHour`/`endHour` et disparaît quand aujourd'hui
  n'est pas affiché.

## 0.4.0

### Minor Changes

- b5319c9: Ajoute un menu d'options à la barre d'outils du scheduler Tailwind (export CSV,
  export PDF et impression) et les aides d'export associées : `eventsToCsv`,
  `eventsToPdf`, `downloadEventsCsv`, `downloadEventsPdf` et le composant
  `OptionsMenu`. Les libellés `options`, `exportCsv`, `exportPdf` et `print`
  rejoignent les huit dictionnaires de `@rouftomb/core`.

### Patch Changes

- Updated dependencies [b5319c9]
  - @rouftomb/core@0.3.0

## 0.3.0

### Minor Changes

- Le paquet ne publie plus que le modèle intervalle : `LegacyEvent`,
  `fromLegacyEvent` et `parseLegacyHour` sont retirés. Les libellés restent
  surchargeables via la prop `messages` du `Scheduler`.

### Patch Changes

- Updated dependencies
  - @rouftomb/core@0.2.1

## 0.2.0

### Minor Changes

- deced98: Ajoute les participants aux événements (`EventAttendee`, champ `attendees`) et
  les affiche en pile d'initiales via `AvatarStack` dans les vues semaine, mois,
  agenda et timeline ; `data-event="<id>"` est posé sur chaque bouton
  d'événement pour brancher un menu contextuel externe.
  
  Corrige aussi la timeline : une barre qui commence ou finit hors de la période
  a désormais un angle droit (`continuesBefore` / `continuesAfter`) et une
  largeur minimale, au lieu de disparaître sous le pixel sur une échelle
  hebdomadaire. Les ombres par défaut sont retirées (timeline, cartes, sélecteur
  de date) et le glisser affiche un aperçu flottant qui suit le pointeur.
  
  Côté `@rouftomb/core`, le vocabulaire commun gagne les clés d'un menu de tâche
  (`actions`, `details`, `none`, `moreActions`, `edit`, `duplicate`, `delete`,
  `close`, `attendees`, `description`, `group`, `assignee`, `color`, `date`) dans
  les 8 locales.
- 5d4e692: Remplace les boutons de vue de la toolbar par `ViewSelect`, une listbox ARIA
  icône + texte (flèches, `Home`/`End`, `Entrée`, `Échap`).
  
  Réécrit `EventEditorDialog` : date et heure séparées par borne (plus de
  `datetime-local` côte à côte), validation du titre, de la date réelle et de la
  fin postérieure au début, parsing local sans débordement (`parseDateTimeInput`)
  et slots `header` / `fields` / `footer` pour remplacer une partie du dialogue.

### Patch Changes

- 02bcc5d: Corrige le focus au clavier des grilles mois et semaine : quand la case cible
  est déjà la case active (focus posé ailleurs, bord de grille), l'état ne
  changeait pas, l'effet de focus ne tournait pas et le focus restait sur la case
  précédente. Le test correspondant échouait le 16 décembre, la case active
  initiale étant « aujourd'hui ».
- Updated dependencies [22657e8]
- Updated dependencies [308732d]
- Updated dependencies [fa2d4e0]
- Updated dependencies [4952d61]
- Updated dependencies [6755e9b]
- Updated dependencies [deced98]
  - @rouftomb/core@0.2.0

## 0.1.0

### Minor Changes

- adc691d: Nouvelle vue **agenda** : liste chronologique groupée par jour, sans grille
  horizontale (`AgendaView`, `buildAgenda(events, date, options)` exporté).
  `agendaDays` règle le nombre de jours listés (7 par défaut), `includeEmptyDays`
  garde les journées vides, un événement multi-jours n'apparaît que sur son jour de
  début et la journée entière passe avant les événements horaires. La toolbar
  couvre la période (`15 - 21 déc. 2026`) et la navigation avance de la fenêtre.
  `view`/`defaultView` acceptent `agenda` ; la vue rejoint les vues par défaut.
  Nouvelle clé i18n `viewSwitcher` dans les huit langues (nom accessible du groupe
  de boutons de vue).
- 6528f8c: Déplacement et redimensionnement des événements horaires dans les vues
  semaine/jour : `onEventMove(event, { start, end })` en glissant le corps,
  `onEventResize(event, { start, end })` en glissant la poignée basse. Le pas
  est d'une heure de grille, durée et minutes conservées (`moveEventRange`), fin
  calée sur la borne de la case survolée (`resizeEventRange`), tous deux
  exportés. Un clic sans déplacement reste un clic, le clic qui suit un glisser
  est neutralisé, un événement à cheval sur minuit n'est pas manipulable et le
  clavier passe par l'éditeur. La case visée est teintée pendant le glisser.
- e1c9af3: Points d'extension sans réimplémenter les interactions : `renderEvent(event, view)`
  remplace le contenu du bouton d'événement dans les quatre vues (clic,
  double-clic, glisser et titre accessible conservés), `toolbarExtra` ajoute du
  contenu à la fin de la toolbar et `onEventDelete` remonte `Suppr`/`Retour
  arrière` (sans modificateur) sur un événement focalisé. Type `RenderEvent`
  exporté.

### Patch Changes

- b4caea3: Audit `axe-core` automatisé (`src/__tests__/a11y.test.tsx`) : quatre vues, état
  vide, « +n », sélecteur de date ouvert et vue arabe. `color-contrast` est
  désactivé sous happy-dom (aucune mise en page) ; les contrastes restent tenus par
  les tokens. Aucune violation sur l'état actuel.
- 7f3ddaf: Sélecteur de date dans la toolbar : `DatePickerPopover` (bouton calendrier +
  panneau mois), monté par `SchedulerToolbar` dès que `onDateChange` est fourni et
  câblé par `Scheduler` sur sa date courante. La grille réutilise `getMonthMatrix`
  de `@rouftomb/core` - pas de `react-day-picker` ni de feuille de style externe.
  Panneau non modal : `Échap` et clic extérieur le referment avec retour du focus,
  *roving tabindex*, flèches (inversées en RTL), `Home`/`End`,
  `PageUp`/`PageDown`, `Entrée`/`Espace`. Nouvelle clé i18n `selectDate` dans les
  huit langues.
- 5291aa1: `onEventDoubleClick` sur les quatre vues et sur `Scheduler` : le double-clic
  remonte l'événement pour ouvrir un éditeur. Le clic simple reste émis
  immédiatement (pas de temporisation), à l'appelant de distinguer les deux.
- e8fb246: `EventEditorDialog` : création et édition d'un événement dans un `<dialog>`
  natif (`showModal()`, piège de focus et `Échap` fournis par le navigateur, repli
  sur l'attribut `open` sans `showModal`). Champs titre, début, fin, journée
  entière ; validation (titre requis, fin ≥ début) avec messages traduits en
  `role="alert"` ; `onSubmit` reçoit `{ title, start, end, allDay }` et ne ferme
  pas le dialogue. `toDateTimeInputValue` est exporté. Nouvelles clés i18n pour le
  dialogue dans les huit langues, plus un test `axe` du dialogue ouvert.
- a9ae712: Navigation clavier de la grille mois : *roving tabindex* (une seule case dans
  l'ordre de tabulation), flèches d'un jour / d'une semaine, `Home`/`End` aux
  bords de la semaine, `PageUp`/`PageDown` pour changer de mois via la nouvelle
  prop `onMonthChange` (câblée par `Scheduler`), `Entrée`/`Espace` pour activer le
  jour. Les lignes de la grille sont désormais de vraies `row` et aujourd'hui est
  marqué `aria-current="date"` au lieu d'un `aria-selected` trompeur.
- 3b6c16d: Première couche de données du scheduler Tailwind : modèle `EventInput`
  (`start`/`end` réels, `allDay`, `color`, `groupLabel`, `user`, `meta`),
  `normalizeEvents` (validation, tri, `issues` remontées), `layoutOverlaps`
  (grappes de chevauchements par
  colonnes) et `groupEventsByDay` (découpage par jour).
- 35e8cda: Sélection de plage dans les vues semaine/jour : `onRangeSelect(start, end)` sur
  `WeekView` et `Scheduler`. Glisser entre deux cases (relâchement hors grille
  compris) ou `Maj` + flèches puis `Entrée` ; `Échap` annule. La plage est
  ordonnée, peut traverser minuit, et un clic simple vaut une plage d'une heure
  quand la sélection est active - le clic qui suit un glisser n'émet pas
  `onSlotClick`.
- bcf9004: Recherche dans la toolbar : prop `searchable` (champ contrôlé, filtre appliqué
  après `searchDebounceMs`, 200 ms par défaut) et `filterEvents(events, query)`
  exporté - titre, `groupLabel` et `user`, accents et casse ignorés, requête vide
  renvoyant le même tableau pour ne pas recalculer les layouts. Nouveau hook
  `useDebouncedValue` dans `@rouftomb/core`.
- cfdff65: Vue timeline : `TimelineView` (frise horizontale sur la semaine, une ligne par
  `groupLabel`/`user`, « non assigné » en dernier, couloirs pour les
  recouvrements) et `buildTimelineLayout` exporté - barre continue pour les
  événements de nuit, jours complets pour la journée entière, ratios 0 → 1 sur la
  période. `Scheduler` accepte `view="timeline"` et `laneHeight`, et n'affiche
  plus aucune vue vide dans son sélecteur.
- 29c6268: Composants de rendu du scheduler Tailwind : `MonthView` (grille 6 × 7,
  événements par jour avec découpage des nuits, journée entière sans heure,
  « +n » au-delà de `maxEventsPerDay`), `SchedulerToolbar` (navigation
  précédent/aujourd'hui/suivant, titre dépendant de la vue, sélecteur limité aux
  vues implémentées) et `Scheduler` contrôlable (`date`/`view` + callbacks,
  `locale`, `messages`, RTL pour `ar`, normalisation systématique des
  événements). Le rendu s'appuie sur les classes Tailwind et les tokens `--rt-*`
  de `@rouftomb/core`, avec repli en dur.
- 69c5faa: Vues semaine et jour : `WeekView` (grille horaire, 7 colonnes ou 1 seule,
  `startHour`/`endHour`/`hourHeight`, bande « journée entière », en-têtes de jours
  cliquables) et `buildWeekLayout` exporté - les événements sont rognés sur le
  jour affiché et sur la plage horaire visible avant le calcul des chevauchements,
  puis positionnés en minutes depuis le haut de la grille. `Scheduler` accepte
  désormais `view="week"` et `view="day"`.
- Updated dependencies [89bf743]
- Updated dependencies [0ed5ce0]
- Updated dependencies [adc691d]
- Updated dependencies [7f3ddaf]
- Updated dependencies [e8fb246]
- Updated dependencies [bcf9004]
  - @rouftomb/core@0.1.0
