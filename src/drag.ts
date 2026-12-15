import { combineDateTime } from '@rouftomb/core'

/** Nouvelle plage horaire d'un événement. */
export interface EventRange {
  start: Date
  end: Date
}

/**
 * Déplace un événement sur `day` à `hour` en conservant sa durée et ses
 * minutes de départ (`09:30` déplacé sur 14 h devient `14:30`).
 *
 * La durée est conservée en millisecondes : les changements d'heure d'été
 * peuvent la décaler d'une heure, cas rare et documenté.
 */
export function moveEventRange(
  start: Date,
  end: Date,
  day: Date,
  hour: number
): EventRange {
  const minutes = String(start.getMinutes()).padStart(2, '0')
  const nextStart = combineDateTime(day, `${hour}:${minutes}`)
  const duration = end.getTime() - start.getTime()

  return { start: nextStart, end: new Date(nextStart.getTime() + duration) }
}

/**
 * Redimensionne un événement pour qu'il se termine à la fin de la case `hour`
 * (borne exclusive). Renvoie `null` si la nouvelle fin ne suit pas le début.
 */
export function resizeEventRange(
  start: Date,
  day: Date,
  hour: number
): EventRange | null {
  const end = combineDateTime(day, `${hour + 1}:00`)

  return end.getTime() > start.getTime() ? { start, end } : null
}
