import type { NormalizedEvent } from './types'

const CSV_COLUMNS = [
  'id',
  'title',
  'start',
  'end',
  'allDay',
  'groupLabel',
  'user',
  'color',
  'attendees'
] as const

function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value)

  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * Sérialise les événements en CSV (RFC 4180, CRLF).
 *
 * Les colonnes reprennent le modèle normalisé : identifiant, titre, bornes
 * ISO, journée entière, groupe, personne, couleur et noms des participants.
 */
export function eventsToCsv(events: readonly NormalizedEvent[]): string {
  const rows = [
    CSV_COLUMNS,
    ...events.map(event => [
      event.id,
      event.title,
      event.start.toISOString(),
      event.end.toISOString(),
      event.allDay ? 'true' : 'false',
      event.groupLabel ?? '',
      event.user ?? '',
      event.color ?? '',
      event.attendees.map(attendee => attendee.name).join('; ')
    ])
  ]

  return `${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}

export interface EventsPdfOptions {
  /** Titre imprimé en tête de chaque page. Défaut : `Events`. */
  title?: string
}

const PDF_PAGE_WIDTH = 595
const PDF_PAGE_HEIGHT = 842
const PDF_MARGIN = 40
const PDF_LINE_HEIGHT = 14
const PDF_HEADER_Y = 800
const PDF_FIRST_LINE_Y = 776
const PDF_LINES_PER_PAGE = Math.floor(
  (PDF_FIRST_LINE_Y - PDF_MARGIN) / PDF_LINE_HEIGHT
)
const PDF_MAX_CHARS = 95

const WIN_ANSI_EXTRA: Record<string, string> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u2013': '-',
  '\u2014': '-',
  '\u2026': '...',
  '\u20ac': '\u0080'
}

/**
 * Ramène le texte aux caractères WinAnsi supportés par Helvetica.
 *
 * Les accents latins passent tels quels ; un caractère hors jeu est
 * décomposé (é → e) quand c'est possible, sinon remplacé par `?`.
 */
function toPdfText(text: string): string {
  let result = ''

  for (const char of text) {
    const mapped = WIN_ANSI_EXTRA[char] ?? char
    const code = mapped.codePointAt(0) ?? 0

    if (code < 32 || code === 127) {
      result += ' '
    } else if (code <= 255) {
      result += mapped
    } else {
      const stripped = mapped
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
      const strippedCode = stripped.codePointAt(0) ?? 0

      result +=
        stripped.length === 1 && strippedCode <= 255 && strippedCode >= 32
          ? stripped
          : '?'
    }
  }

  return result
}

function pdfString(text: string): string {
  return toPdfText(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function wrapLine(text: string, maxChars = PDF_MAX_CHARS): string[] {
  if (text.length <= maxChars) return [text]

  const lines: string[] = []
  let line = ''

  for (const word of text.split(/\s+/)) {
    if (!line) {
      line = word
    } else if (line.length + 1 + word.length <= maxChars) {
      line += ` ${word}`
    } else {
      lines.push(line)
      line = word
    }
  }

  if (line) lines.push(line)

  return lines
}

const pad = (value: number): string => String(value).padStart(2, '0')

function formatPdfDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatPdfTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function eventPdfLines(event: NormalizedEvent): string[] {
  const sameDay =
    event.start.getFullYear() === event.end.getFullYear() &&
    event.start.getMonth() === event.end.getMonth() &&
    event.start.getDate() === event.end.getDate()

  let when: string

  if (event.allDay) {
    when = `${formatPdfDate(event.start)} (all day)`
  } else if (sameDay) {
    when = `${formatPdfDate(event.start)} ${formatPdfTime(event.start)} - ${formatPdfTime(event.end)}`
  } else {
    when = `${formatPdfDate(event.start)} ${formatPdfTime(event.start)} to ${formatPdfDate(event.end)} ${formatPdfTime(event.end)}`
  }

  const details: string[] = []
  if (event.groupLabel) details.push(event.groupLabel)
  if (event.user) details.push(event.user)
  if (event.attendees.length > 0) {
    details.push(event.attendees.map(attendee => attendee.name).join(', '))
  }
  if (typeof event.meta.description === 'string' && event.meta.description) {
    details.push(event.meta.description)
  }

  const lines = wrapLine(`${when}  ${event.title}`)

  if (details.length > 0) {
    lines.push(...wrapLine(`    ${details.join(' | ')}`))
  }

  return lines
}

function buildPdfPages(
  events: readonly NormalizedEvent[],
  options: EventsPdfOptions
): string[][] {
  const title = toPdfText(options.title ?? 'Events')
  const body: string[] = []

  if (events.length === 0) {
    body.push('No events')
  } else {
    for (const event of events) {
      body.push(...eventPdfLines(event))
      body.push('')
    }
    if (body[body.length - 1] === '') body.pop()
  }

  const pages: string[][] = []

  for (let index = 0; index < body.length; index += PDF_LINES_PER_PAGE) {
    pages.push(body.slice(index, index + PDF_LINES_PER_PAGE))
  }

  if (pages.length === 0) pages.push([])

  return pages.map(lines => [title, ...lines])
}

/**
 * Construit un PDF A4 minimal (Helvetica, texte seul) des événements.
 *
 * Aucune dépendance externe : le document est écrit octet par octet, avec
 * pagination et table de références croisées valide.
 */
export function eventsToPdf(
  events: readonly NormalizedEvent[],
  options: EventsPdfOptions = {}
): Uint8Array {
  const pages = buildPdfPages(events, options)
  const pageIds = pages.map((_, index) => 5 + index * 2)

  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  ]

  pages.forEach((lines, index) => {
    const contentId = 4 + index * 2
    const commands: string[] = [
      `BT /F1 14 Tf ${PDF_MARGIN} ${PDF_HEADER_Y} Td (${pdfString(lines[0])}) Tj ET`
    ]
    let y = PDF_FIRST_LINE_Y

    for (const line of lines.slice(1)) {
      if (line) {
        commands.push(
          `BT /F1 10 Tf ${PDF_MARGIN} ${y} Td (${pdfString(line)}) Tj ET`
        )
      }
      y -= PDF_LINE_HEIGHT
    }

    const stream = `${commands.join('\n')}\n`

    objects.push(
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_WIDTH} ${PDF_PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`
    )
  })

  let pdf = `%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n`
  const offsets: number[] = []

  objects.forEach((object, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })

  const xrefOffset = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`

  const bytes = new Uint8Array(pdf.length)
  for (let index = 0; index < pdf.length; index++) {
    bytes[index] = pdf.charCodeAt(index) & 0xff
  }

  return bytes
}

function triggerDownload(blob: Blob, filename: string): boolean {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)

  return true
}

/** Télécharge les événements en CSV dans le navigateur. */
export function downloadEventsCsv(
  events: readonly NormalizedEvent[],
  filename = 'events.csv'
): boolean {
  return triggerDownload(
    new Blob([eventsToCsv(events)], { type: 'text/csv;charset=utf-8' }),
    filename
  )
}

/** Télécharge les événements en PDF dans le navigateur. */
export function downloadEventsPdf(
  events: readonly NormalizedEvent[],
  options: EventsPdfOptions = {},
  filename = 'events.pdf'
): boolean {
  const bytes = eventsToPdf(events, options)
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer

  return triggerDownload(
    new Blob([buffer], { type: 'application/pdf' }),
    filename
  )
}

export { PDF_LINES_PER_PAGE }
