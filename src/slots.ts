import type { ReactNode } from 'react'

import type { NormalizedEvent } from './types'
import type { SchedulerView } from './views'

/**
 * Rendu personnalisé du contenu d'un événement.
 *
 * Appelé à la place du libellé par défaut (heure + titre, titre seul en
 * journée entière) **dans le bouton de la vue** : le clic, le double-clic, la
 * suppression au clavier et le glisser restent gérés par le composant. La vue
 * est passée pour adapter l'affichage (mois compact, semaine avec l'heure…).
 */
export type RenderEvent = (
  event: NormalizedEvent,
  view: SchedulerView
) => ReactNode
