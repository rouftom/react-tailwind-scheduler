import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { cn } from '@rouftomb/core'

import { downloadEventsCsv, downloadEventsPdf } from '../export'
import { useViewTranslator } from '../i18n'
import type { NormalizedEvent } from '../types'

export interface OptionsMenuProps {
  /** Événements exportés par le menu. */
  events: readonly NormalizedEvent[]
  locale?: string
  className?: string
}

/**
 * Menu d'options de la barre d'outils : export CSV, export PDF et impression.
 *
 * Le bouton porte `aria-haspopup="menu"` ; le menu suit le motif ARIA
 * (`role="menu"`, flèches, Échap, clic extérieur).
 */
export function OptionsMenu({ events, locale, className }: OptionsMenuProps) {
  const t = useViewTranslator(locale)
  const id = useId()
  const menuId = `${id}-menu`
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }

    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const closeMenu = (restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) buttonRef.current?.focus()
  }

  const run = (action: () => void) => {
    action()
    closeMenu()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      closeMenu()
      return
    }

    if (!open) return

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const items = [
        ...(rootRef.current?.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]'
        ) ?? [])
      ]
      const current = items.indexOf(document.activeElement as HTMLButtonElement)

      if (items.length > 0) {
        const offset = event.key === 'ArrowDown' ? 1 : -1
        const next =
          current === -1
            ? offset === 1
              ? 0
              : items.length - 1
            : (current + offset + items.length) % items.length
        items[next]?.focus()
      }
    }
  }

  const items = [
    {
      key: 'exportCsv',
      label: t('exportCsv'),
      action: () => downloadEventsCsv(events)
    },
    {
      key: 'exportPdf',
      label: t('exportPdf'),
      action: () => downloadEventsPdf(events)
    },
    {
      key: 'print',
      label: t('print'),
      action: () => {
        if (typeof window !== 'undefined') window.print()
      }
    }
  ]

  return (
    <div
      ref={rootRef}
      className={cn('relative', className)}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={t('options')}
        title={t('options')}
        onClick={() => (open ? closeMenu(false) : setOpen(true))}
        className={cn(
          'flex items-center justify-center rounded-[var(--rt-radius-md,0.5rem)]',
          'border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)]',
          'px-2 py-1 text-sm leading-none hover:bg-[var(--rt-color-surface-muted,#f8fafc)]'
        )}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="size-4 shrink-0"
          fill="currentColor"
        >
          <circle cx="10" cy="4" r="1.6" />
          <circle cx="10" cy="10" r="1.6" />
          <circle cx="10" cy="16" r="1.6" />
        </svg>
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={t('options')}
          className={cn(
            'absolute end-0 top-full z-[var(--rt-z-index-dropdown,1000)] mt-1 w-48 rounded-[var(--rt-radius-md,0.5rem)]',
            'border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)] p-1 shadow-lg'
          )}
        >
          {items.map(item => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              onClick={() => run(item.action)}
              className="flex w-full items-center rounded-[var(--rt-radius-sm,0.25rem)] px-2 py-1.5 text-start text-sm hover:bg-[var(--rt-color-surface-muted,#f8fafc)] focus-visible:bg-[var(--rt-color-surface-muted,#f8fafc)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--rt-color-primary,#2563eb)]"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
