export type SerpDevice = 'desktop' | 'mobile'

/**
 * Approximate space Google gives a result. Google does not publish these limits and
 * changes them, so treat them as guidance. Pixel widths beat character counts
 * because "WWW" takes far more room than "iii".
 */
export const SERP_LIMITS: Record<SerpDevice, {title: number; description: number}> = {
  // One title line and two description lines.
  desktop: {title: 580, description: 960},
  // Two title lines and three description lines on a narrow screen.
  mobile: {title: 640, description: 900},
}

export const SERP_FONTS = {title: '20px Arial, sans-serif', description: '14px Arial, sans-serif'}

export type MeasureText = (text: string, font: string) => number

/** Average glyph width relative to font size, used where canvas is unavailable. */
const AVERAGE_GLYPH_RATIO = 0.5

let context: CanvasRenderingContext2D | null | undefined

export const measureText: MeasureText = (text, font) => {
  if (context === undefined) {
    context =
      typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  }
  if (!context) return text.length * parseInt(font, 10) * AVERAGE_GLYPH_RATIO
  context.font = font
  return context.measureText(text).width
}

/** Cut `text` to `maxWidth` pixels, preferring a word boundary, and add an ellipsis. */
export function truncateToWidth(
  text: string,
  maxWidth: number,
  font: string,
  measure: MeasureText = measureText,
): string {
  if (measure(text, font) <= maxWidth) return text

  // Split by code point so an emoji is never cut in half.
  const chars = Array.from(text)
  let low = 0
  let high = chars.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (measure(`${chars.slice(0, middle).join('')} …`, font) <= maxWidth) low = middle
    else high = middle - 1
  }

  const cut = chars.slice(0, low).join('')
  const lastSpace = cut.lastIndexOf(' ')
  const endsMidWord = chars[low] !== ' ' && lastSpace > cut.length * 0.5
  return `${(endsMidWord ? cut.slice(0, lastSpace) : cut).trimEnd()} …`
}

export interface SerpUrlInput {
  canonicalUrl?: string | null
  baseUrl: string
  prefix?: string
  slug?: string
}

const trimSlashes = (value: string): string => value.replace(/^\/+|\/+$/g, '')

/** The page URL split the way Google shows it: origin, then breadcrumb segments. */
export function getSerpUrlParts({canonicalUrl, baseUrl, prefix = '', slug = ''}: SerpUrlInput): {
  origin: string
  hostname: string
  segments: string[]
} {
  const cleanSlug = trimSlashes(slug)
  const cleanPrefix = trimSlashes(prefix)
  // A `prefix` function may already return the whole path, slug included.
  const prefixHasSlug =
    !cleanSlug || cleanPrefix === cleanSlug || cleanPrefix.endsWith(`/${cleanSlug}`)
  const path = prefixHasSlug ? cleanPrefix : [cleanPrefix, cleanSlug].filter(Boolean).join('/')

  for (const candidate of [canonicalUrl, `${baseUrl.replace(/\/+$/, '')}/${path}`]) {
    if (!candidate) continue
    try {
      const url = new URL(candidate)
      return {
        origin: url.origin,
        hostname: url.hostname,
        segments: url.pathname.split('/').filter(Boolean).map(safeDecode),
      }
    } catch {
      // Canonical URL is still being typed — use the page path instead.
    }
  }
  return {origin: 'https://example.com', hostname: 'example.com', segments: []}
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}
