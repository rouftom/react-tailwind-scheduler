import { useContext, useMemo } from 'react'

import { createTranslator, TranslatorContext } from '@rouftomb/core'
import type { Translator } from '@rouftomb/core'

/**
 * Traducteur d'une vue montée seule.
 *
 * Si un `TranslatorContext` est fourni (`Scheduler` le fait), il gagne : il
 * contient déjà la locale **et** les surcharges de l'appelant. Sinon la vue
 * déduit son traducteur de sa prop `locale`, ce qui rend `MonthView`,
 * `WeekView` et `TimelineView` utilisables isolément.
 */
export function useViewTranslator(locale?: string): Translator {
  const provided = useContext(TranslatorContext)

  return useMemo(
    () => provided ?? createTranslator(locale),
    [provided, locale]
  )
}
