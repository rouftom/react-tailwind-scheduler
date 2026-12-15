/** Vues exposées par `@rouftomb/scheduler`. */
export type SchedulerView = 'month' | 'week' | 'day' | 'timeline' | 'agenda'

/** Ordre d'affichage dans le sélecteur de vue. */
export const allViews: readonly SchedulerView[] = [
  'month',
  'week',
  'day',
  'timeline',
  'agenda'
] as const

/**
 * Vues réellement rendues à ce stade.
 *
 * `Scheduler` n'affiche que celles-ci : la toolbar ne doit pas proposer une vue
 * vide. Toutes les vues sont désormais rendues.
 */
export const implementedViews: readonly SchedulerView[] = [
  'month',
  'week',
  'day',
  'timeline',
  'agenda'
] as const

export function isImplementedView(view: SchedulerView): boolean {
  return implementedViews.includes(view)
}
