import { fireEvent, screen } from '@testing-library/react'

/**
 * Ouvre le sélecteur de vue de la toolbar et choisit une option.
 *
 * Le déclencheur porte un `aria-label` stable (`viewSwitcher`) dans toutes les
 * locales ; les options ne sont rendues qu'une fois la listbox ouverte.
 */
export function chooseView(name: string): void {
  const trigger = document.querySelector(
    '[aria-haspopup="listbox"]'
  ) as HTMLButtonElement | null

  if (!trigger) throw new Error('Sélecteur de vue introuvable')

  fireEvent.click(trigger)
  fireEvent.click(screen.getByRole('option', { name }))
}
