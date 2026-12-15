/** Vues exposées par `@rouftomb/scheduler`. */
export type SchedulerView = 'month' | 'week' | 'day' | 'timeline'

/** Ordre d'affichage dans le sélecteur de vue. */
export const allViews: readonly SchedulerView[] = [
  'month',
  'week',
  'day',
  'timeline'
] as const

/**
 * Vues réellement rendues à ce stade.
 *
 * `Scheduler` n'affiche que celles-ci : la toolbar ne doit pas proposer une vue
 * vide. La liste s'allonge au fur et à mesure (semaine, jour, timeline).
 */
export const implementedViews: readonly SchedulerView[] = ['month'] as const

export function isImplementedView(view: SchedulerView): boolean {
  return implementedViews.includes(view)
}
