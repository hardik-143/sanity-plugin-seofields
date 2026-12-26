// TypeScript interfaces for SEO Fields Plugin

// Base Sanity types
export interface SanityImage {
  _type: 'image'
  asset: {
    _ref: string
    _type: 'reference'
  }
  hotspot?: {
    x: number
    y: number
    height: number
    width: number
  }
  crop?: {
    top: number
    bottom: number
    left: number
    right: number
  }
  alt?: string
}

export interface SanityImageWithAlt extends SanityImage {
  alt: string
}

// Robots settings
export interface RobotsSettings {
  noIndex?: boolean
  noFollow?: boolean
  noTranslate?: boolean
  noImageIndex?: boolean
  noArchive?: boolean
  noSnippet?: boolean
}

// Meta Attribute
export interface MetaAttribute {
  _type: 'metaAttribute'
  key?: string
  type?: 'string' | 'image'
  value?: string
  image?: SanityImage
}

// Open Graph settings
export interface OpenGraphSettings {
  _type: 'openGraph'
  /** The canonical URL for OpenGraph (og:url). Maps to the `url` field in Sanity. */
  url?: string
  title?: string
  description?: string
  siteName?: string
  type?: 'website' | 'article' | 'profile' | 'book' | 'music' | 'video' | 'product'
  imageType?: 'upload' | 'url'
  image?: SanityImageWithAlt
  imageUrl?: string
}

// X (Formerly Twitter) Card settings
export interface TwitterCardSettings {
  _type: 'twitter'
  card?: 'summary' | 'summary_large_image' | 'app' | 'player'
  site?: string
  creator?: string
  title?: string
  description?: string
  imageType?: 'upload' | 'url'
  image?: SanityImageWithAlt
  imageUrl?: string
}

// Main SEO Fields interface
export interface SeoFields {
  _type: 'seoFields'
  robots?: RobotsSettings
  preview?: string
  title?: string
  description?: string
  metaImage?: SanityImage
  metaAttributes?: MetaAttribute[]
  keywords?: string[]
  canonicalUrl?: string
  openGraph?: OpenGraphSettings
  twitter?: TwitterCardSettings
  focusKeyword?: string
  hreflangs?: Array<{locale: string; url: string}>
}
export type FeedbackTypeColors = 'green' | 'orange' | 'red'
export type FeedbackType = {
  text: string
  color: FeedbackTypeColors
}

// SEO Health Dashboard Types
export type SeoHealthStatus = 'excellent' | 'good' | 'fair' | 'poor' | 'missing'

export interface SeoHealthMetrics {
  score: number
  status: SeoHealthStatus
  issues: string[]
}

export interface DocumentWithSeoHealth {
  _id: string
  _type: string
  title?: string
  slug?: {current: string}
  seo?: SeoFields
  _updatedAt?: string
  health: SeoHealthMetrics
}

/**
 * A single deprecation warning entry produced by the plugin when it detects
 * a deprecated config key.  Each entry carries the migration hint, the plugin
 * version in which the key was deprecated, and the matching changelog URL so
 * the dashboard banner can render per-version links even when warnings come
 * from multiple release cycles.
 */
export interface DeprecationWarning {
  /** Migration hint shown in the banner, e.g. "display.typeColumn → showTypeColumn". */
  key: string
  /** Plugin version that deprecated this key, e.g. "v1.3.2". */
  version: string
  /** Full changelog URL for this deprecation, e.g. ".../CHANGELOG.md#132--2026-03-23". */
  changelogUrl: string
}
