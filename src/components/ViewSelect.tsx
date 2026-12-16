import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { cn } from '@rouftomb/core'

import { useViewTranslator } from '../i18n'
import type { SchedulerView } from '../views'

export interface ViewSelectProps {
  value: SchedulerView
  options: readonly SchedulerView[]
  onChange?: (view: SchedulerView) => void
  locale?: string
  className?: string
}

const icons: Record<SchedulerView, string> = {
  month: 'M3 5h14v12H3zM3 8h14M7 3v3M13 3v3',
  week: 'M3 5h14v12H3zM3 8h14M7 5v12M11 5v12',
  day: 'M4 4h12v14H4zM4 8h12',
  timeline: 'M4 6h7M4 10h12M4 14h9',
  agenda: 'M4 5h12M4 9h12M4 13h8M4 17h8'
}

/**
 * Sélecteur de vue non natif : bouton + listbox, icône et libellé.
 *
 * Il remplace le groupe de boutons `Mois / Semaine / Jour` : la toolbar reste
 * compacte même avec cinq vues, le libellé courant reste visible et le clavier
 * suit le motif ARIA listbox (flèches, Home/End, Entrée, Échap).
 */
export function ViewSelect({
  value,
  options,
  onChange,
  locale,
  className
}: ViewSelectProps) {
  const t = useViewTranslator(locale)
  const id = useId()
  const listboxId = `${id}-listbox`
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(() => options.indexOf(value))

  const current = options.includes(value) ? value : options[0]

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }

    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const openList = () => {
    setActive(options.indexOf(current))
    setOpen(true)
  }

  const closeList = (restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) buttonRef.current?.focus()
  }

  const choose = (view: SchedulerView) => {
    onChange?.(view)
    closeList()
  }

  const move = (offset: number) => {
    if (options.length === 0) return

    setActive(
      currentIndex => (currentIndex + offset + options.length) % options.length
    )
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' '
      ) {
        event.preventDefault()
        openList()
      }
      return
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        move(1)
        break
      case 'ArrowUp':
        event.preventDefault()
        move(-1)
        break
      case 'Home':
        event.preventDefault()
        setActive(0)
        break
      case 'End':
        event.preventDefault()
        setActive(options.length - 1)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (active >= 0) choose(options[active])
        break
      case 'Escape':
        event.preventDefault()
        closeList()
        break
      case 'Tab':
        setOpen(false)
        break
      default:
        break
    }
  }

  return (
    <div
      ref={rootRef}
      className={cn('relative', className)}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={t('viewSwitcher')}
        title={t(current)}
        onClick={() => (open ? closeList(false) : openList())}
        className={cn(
          'flex min-w-32 items-center gap-2 rounded-[var(--rt-radius-md,0.5rem)]',
          'border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)]',
          'px-2 py-1 text-sm font-medium hover:bg-[var(--rt-color-surface-muted,#f8fafc)]'
        )}
      >
        <ViewIcon view={current} />
        <span className="flex-1 text-start">{t(current)}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="size-3.5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 8l4 4 4-4" />
        </svg>
      </button>

      {open ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={t('viewSwitcher')}
          aria-activedescendant={
            active >= 0 ? `${id}-${options[active]}` : undefined
          }
          className={cn(
            'absolute end-0 top-full z-[var(--rt-z-index-dropdown,1000)] mt-1 w-48 rounded-[var(--rt-radius-md,0.5rem)]',
            'border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)] p-1 shadow-lg'
          )}
        >
          {options.map((option, index) => {
            const selected = option === current

            return (
              <li
                key={option}
                id={`${id}-${option}`}
                role="option"
                aria-selected={selected}
                onPointerEnter={() => setActive(index)}
                onClick={() => choose(option)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-[var(--rt-radius-sm,0.25rem)] px-2 py-1.5 text-sm',
                  index === active &&
                    'bg-[var(--rt-color-surface-muted,#f8fafc)]',
                  selected && 'font-semibold'
                )}
              >
                <ViewIcon view={option} />
                <span className="flex-1">{t(option)}</span>
                {selected ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="size-3.5 shrink-0 text-[var(--rt-color-primary,#2563eb)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 10l3.5 3.5L15 7" />
                  </svg>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}

function ViewIcon({ view }: { view: SchedulerView }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="size-4 shrink-0 text-[var(--rt-color-foreground-muted,#64748b)]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[view]} />
    </svg>
  )
}
