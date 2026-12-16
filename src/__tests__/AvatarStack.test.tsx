import { afterEach, describe, expect, test } from 'bun:test'

import { cleanup, render } from '@testing-library/react'

import { AvatarStack } from '../components/AvatarStack'

afterEach(cleanup)

describe('AvatarStack', () => {
  test('affiche des initiales stables quand il n’y a pas de photo', () => {
    const { container } = render(
      <AvatarStack
        attendees={[
          { name: 'Shaun Murphy' },
          { name: 'Aïssa Diallo', color: '#a78bfa' }
        ]}
      />
    )

    const pastilles = container.querySelectorAll('span[title]')

    expect(pastilles).toHaveLength(2)
    expect(pastilles[0].textContent).toBe('SM')
    expect(pastilles[1].textContent).toBe('AD')
    expect((pastilles[1] as HTMLElement).style.backgroundColor).toBe('#a78bfa')
  })

  test('regroupe le surplus derrière un « +n » avec les noms en infobulle', () => {
    const { container } = render(
      <AvatarStack
        max={2}
        attendees={[
          { name: 'Shaun Murphy' },
          { name: 'Claire Brown' },
          { name: 'Aïssa Diallo' },
          { name: 'Min-jun Lee' }
        ]}
      />
    )

    const surplus = container.querySelector('span[title*="Aïssa"]')

    expect(surplus?.textContent).toBe('+2')
    expect(surplus?.getAttribute('title')).toBe('Aïssa Diallo, Min-jun Lee')
  })

  test('ne rend rien sans participant', () => {
    const { container } = render(<AvatarStack attendees={[]} />)

    expect(container.innerHTML).toBe('')
  })
})
