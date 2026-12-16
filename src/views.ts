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
 * Vues rendues par `Scheduler`.
 *
 * La toolbar s'appuie sur cette liste pour ne jamais proposer une vue vide.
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
