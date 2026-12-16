import { cn } from '@rouftomb/core'

import type { EventAttendee } from '../types'

export interface AvatarStackProps {
  attendees: EventAttendee[]
  /** Pastilles affichées avant le « +n ». Défaut : 3. */
  max?: number
  /** `xs` (16 px) ou `sm` (20 px). Défaut : `xs`. */
  size?: 'xs' | 'sm'
  /** Libellé accessible du groupe. */
  label?: string
  className?: string
}

const FALLBACK_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#ea580c',
  '#0891b2',
  '#16a34a',
  '#ca8a04',
  '#475569'
]

function hashCode(value: string): number {
  let hash = 0

  for (const character of value) {
    hash = (hash * 31 + character.codePointAt(0)!) | 0
  }

  return Math.abs(hash)
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)

  if (words.length === 0) return '?'

  const first = Array.from(words[0])[0] ?? ''
  const last =
    words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : ''

  return `${first}${last}`.toUpperCase()
}

/**
 * Pile de participants (`-space-x-*`) pour les cartes d'événement.
 *
 * Sans photo, la pastille affiche les initiales sur une couleur stable dérivée
 * du nom : deux rendus du même événement gardent la même couleur. Le composant
 * ne dépend que des tokens `--rt-*` déjà utilisés par les vues.
 */
export function AvatarStack({
  attendees,
  max = 3,
  size = 'xs',
  label,
  className
}: AvatarStackProps) {
  if (attendees.length === 0) return null

  const visible = attendees.slice(0, Math.max(1, max))
  const hidden = attendees.length - visible.length
  const dimension = size === 'sm' ? 'size-5' : 'size-4'
  const text = size === 'sm' ? 'text-[10px]' : 'text-[8px]'

  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        'inline-flex shrink-0 items-center -space-x-1.5',
        className
      )}
    >
      {visible.map((attendee, index) => {
        const background =
          attendee.color ??
          FALLBACK_COLORS[hashCode(attendee.name) % FALLBACK_COLORS.length]

        return attendee.avatar ? (
          <img
            key={`${attendee.name}-${index}`}
            src={attendee.avatar}
            alt=""
            title={attendee.name}
            className={cn(
              dimension,
              'rounded-full border border-[var(--rt-color-surface,#ffffff)] object-cover'
            )}
          />
        ) : (
          <span
            key={`${attendee.name}-${index}`}
            title={attendee.name}
            style={{ backgroundColor: background }}
            className={cn(
              dimension,
              text,
              'flex items-center justify-center rounded-full border border-[var(--rt-color-surface,#ffffff)] font-semibold text-white'
            )}
          >
            {initials(attendee.name)}
          </span>
        )
      })}

      {hidden > 0 ? (
        <span
          title={attendees
            .slice(visible.length)
            .map(attendee => attendee.name)
            .join(', ')}
          className={cn(
            dimension,
            text,
            'flex items-center justify-center rounded-full border border-[var(--rt-color-surface,#ffffff)] bg-[var(--rt-color-surface-muted,#f1f5f9)] font-semibold text-[var(--rt-color-foreground-muted,#64748b)]'
          )}
        >
          +{hidden}
        </span>
      ) : null}
    </span>
  )
}
