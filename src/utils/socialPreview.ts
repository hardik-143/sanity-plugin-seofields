import {resolveSanityImage, type SanityImageValue} from './sanityImage'

/** Where a previewed value comes from, in the order the frontend helpers fall back. */
export type SocialSource = 'x' | 'openGraph' | 'meta'

interface SocialFields {
  title?: string | null
  description?: string | null
  imageType?: string | null
  image?: SanityImageValue | null
  imageUrl?: string | null
}

export interface SocialPreviewSeo {
  title?: string | null
  description?: string | null
  metaImage?: SanityImageValue | null
  canonicalUrl?: string | null
  openGraph?: (SocialFields & {siteName?: string | null; url?: string | null}) | null
  twitter?: (SocialFields & {card?: string | null}) | null
}

export interface SocialImage {
  url: string
  source: SocialSource
  objectPosition: string
  /** Unknown for external image URLs. */
  width?: number
  height?: number
  format?: string
}

export interface SocialText {
  value: string
  source: SocialSource
}

export interface SocialCard {
  title: SocialText | null
  description: SocialText | null
  image: SocialImage | null
}

export interface SocialPreviewData {
  domain: string
  openGraph: SocialCard
  x: SocialCard & {cardType: string}
}

export interface SocialPreviewContext {
  baseUrl?: string
  projectId: string
  dataset: string
}

function firstText(
  candidates: Array<[SocialSource, string | null | undefined]>,
): SocialText | null {
  for (const [source, value] of candidates) {
    if (value?.trim()) return {value: value.trim(), source}
  }
  return null
}

function resolveFieldImage(
  fields: SocialFields | null | undefined,
  source: SocialSource,
  {projectId, dataset}: SocialPreviewContext,
): SocialImage | null {
  if (fields?.imageType === 'url' && fields.imageUrl?.trim()) {
    return {url: fields.imageUrl.trim(), source, objectPosition: '50% 50%'}
  }
  const resolved = resolveSanityImage(fields?.image, projectId, dataset)
  return resolved ? {...resolved, source} : null
}

export function getHostname(...urls: Array<string | null | undefined>): string {
  for (const url of urls) {
    if (!url) continue
    try {
      return new URL(url).hostname.replace(/^www\./, '')
    } catch {
      // Not an absolute URL yet (the editor may still be typing) — try the next one.
    }
  }
  return 'example.com'
}

/**
 * Resolve what each platform will show, using the same fallback order as
 * `buildSeoMeta()`: X → Open Graph → meta fields.
 */
export function resolveSocialPreview(
  seo: SocialPreviewSeo | null | undefined,
  context: SocialPreviewContext,
): SocialPreviewData {
  const og = seo?.openGraph
  const x = seo?.twitter

  const ogImage =
    resolveFieldImage(og, 'openGraph', context) ??
    resolveFieldImage({image: seo?.metaImage}, 'meta', context)

  return {
    domain: getHostname(og?.url, seo?.canonicalUrl, context.baseUrl),
    openGraph: {
      title: firstText([
        ['openGraph', og?.title],
        ['meta', seo?.title],
      ]),
      description: firstText([
        ['openGraph', og?.description],
        ['meta', seo?.description],
      ]),
      image: ogImage,
    },
    x: {
      cardType: x?.card || 'summary_large_image',
      title: firstText([
        ['x', x?.title],
        ['openGraph', og?.title],
        ['meta', seo?.title],
      ]),
      description: firstText([
        ['x', x?.description],
        ['openGraph', og?.description],
        ['meta', seo?.description],
      ]),
      image: resolveFieldImage(x, 'x', context) ?? ogImage,
    },
  }
}

const RECOMMENDED = {width: 1200, height: 630}
const MINIMUM_LARGE = {width: 600, height: 315}

/** Problems that change how the shared link looks, worded for editors. */
export function getSocialWarnings(card: SocialCard): string[] {
  const warnings: string[] = []
  if (!card.title) warnings.push('No title. Add an Open Graph title or a meta title.')
  if (!card.description) {
    warnings.push('No description. Add an Open Graph description or a meta description.')
  }

  const {image} = card
  if (!image) {
    warnings.push('No image. The link will be shared without a picture.')
    return warnings
  }
  if (image.format === 'svg' || /\.svg($|\?)/i.test(image.url)) {
    warnings.push('SVG images are not shown on social platforms. Use a JPG or PNG.')
    return warnings
  }
  if (!image.width || !image.height) return warnings

  const size = `${image.width}×${image.height}px`
  if (image.width < MINIMUM_LARGE.width || image.height < MINIMUM_LARGE.height) {
    warnings.push(
      `Image is ${size}. Below 600×315px, platforms may show a small thumbnail or no image.`,
    )
  } else if (image.width < RECOMMENDED.width || image.height < RECOMMENDED.height) {
    warnings.push(`Image is ${size}. Use at least 1200×630px for a sharp large card.`)
  }
  return warnings
}
