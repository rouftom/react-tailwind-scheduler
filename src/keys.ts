import type { KeyboardEvent } from 'react'

/**
 * `Suppr` ou `Retour arrière`, sans modificateur.
 *
 * Les deux touches sont acceptées : `Retour arrière` est le réflexe sur macOS,
 * où le clavier n'a pas de touche `Suppr` distincte. Un modificateur est exclu
 * pour ne pas intercepter un raccourci du navigateur ou de l'hôte.
 */
export function isDeleteKey(event: KeyboardEvent): boolean {
  return (
    (event.key === 'Delete' || event.key === 'Backspace') &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey
  )
}
