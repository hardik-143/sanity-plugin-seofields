import type {SeoHealthMetrics, SeoHealthStatus} from '../types'
import {getFocusKeywordPlacement, hasKeywordOveruse, hasMatchingKeyword} from './seoUtils'

const getStatusCategory = (score: number): SeoHealthStatus => {
  if (score >= 80) return 'excellent'
  if (score >= 60) return 'good'
  if (score >= 40) return 'fair'
  if (score > 0) return 'poor'
  return 'missing'
}

const scoreMetaTitle = (title?: string): {score: number; issues: string[]} => {
  const issues: string[] = []
  let score = 0

  if (title && title.length >= 50 && title.length <= 60) {
    score = 15
  } else if (title && title.length > 0) {
    score = 10
    if (title.length < 50) issues.push('Meta title too short (< 50 chars)')
    if (title.length > 60) issues.push('Meta title too long (> 60 chars)')
  } else {
    issues.push('Missing meta title')
  }

  return {score, issues}
}

const scoreMetaDescription = (description?: string): {score: number; issues: string[]} => {
  const issues: string[] = []
  let score = 0

  if (description && description.length >= 120 && description.length <= 160) {
    score = 15
  } else if (description && description.length > 0) {
    score = 10
    if (description.length < 120) issues.push('Meta description too short (< 120 chars)')
    if (description.length > 160) issues.push('Meta description too long (> 160 chars)')
  } else {
    issues.push('Missing meta description')
  }

  return {score, issues}
}

// Removing an image in Studio can leave these behind, so they do not prove an image is set.
const IMAGE_LEFTOVER_KEYS = new Set(['_type', 'alt', 'hotspot', 'crop'])

const hasImage = (image: unknown): boolean => {
  if (typeof image === 'string') return image.trim().length > 0
  if (typeof image !== 'object' || image === null) return false
  return Object.entries(image).some(([key, value]) => !IMAGE_LEFTOVER_KEYS.has(key) && value)
}

/** An Open Graph or X image counts whether it was uploaded or given as a URL. */
const hasSocialImage = (fields?: Record<string, unknown>): boolean => {
  if (!fields) return false
  return hasImage(fields.imageType === 'url' ? fields.imageUrl : fields.image)
}

const scoreOpenGraph = (openGraph?: Record<string, unknown>): {score: number; issues: string[]} => {
  const issues: string[] = []
  let score = 0

  if (openGraph) {
    if (openGraph.title) score += 6
    else issues.push('Missing OG title')

    if (openGraph.description) score += 6
    else issues.push('Missing OG description')

    if (hasSocialImage(openGraph)) score += 6
    else issues.push('Missing OG image')

    if (openGraph.type) score += 7
    else issues.push('Missing OG type')
  } else {
    issues.push('Open Graph not configured')
  }

  return {score, issues}
}

const scoreTwitterCard = (twitter?: Record<string, unknown>): {score: number; issues: string[]} => {
  const issues: string[] = []
  let score = 0

  if (twitter) {
    if (twitter.title) score += 5
    else issues.push('Missing Twitter title')

    if (twitter.description) score += 5
    else issues.push('Missing Twitter description')

    if (hasSocialImage(twitter)) score += 5
    else issues.push('Missing Twitter image')
  } else {
    issues.push('Twitter Card not configured')
  }

  return {score, issues}
}

interface KeywordScoreResult {
  score: number
  issues: string[]
  stuffed: boolean
}

// Rewards keywords that are actually used in title/description, not just declared.
const scoreKeywordArray = (
  keywords: string[] | undefined,
  title: string | undefined,
  description: string | undefined,
): KeywordScoreResult => {
  if (!keywords || keywords.length === 0) {
    return {score: 0, issues: ['No keywords defined'], stuffed: false}
  }

  const issues: string[] = []
  let score = 2
  if (
    hasMatchingKeyword(title || '', keywords) ||
    hasMatchingKeyword(description || '', keywords)
  ) {
    score += 3
  } else {
    issues.push('Keywords defined but not used in title or description')
  }

  const stuffed =
    hasKeywordOveruse(title || '', keywords) || hasKeywordOveruse(description || '', keywords)
  if (stuffed) issues.push('Keyword stuffing detected — reduce repeated keyword usage')

  return {score, issues, stuffed}
}

const scoreFocusKeyword = (
  focusKeyword: string | undefined,
  title: string | undefined,
  description: string | undefined,
): KeywordScoreResult => {
  const placement = getFocusKeywordPlacement(focusKeyword, title, description)
  if (!placement.hasFocusKeyword) {
    return {score: 0, issues: ['No focus keyword defined'], stuffed: false}
  }

  const issues: string[] = []
  let score = 1
  if (placement.atStartOfTitle) {
    score += 4
  } else if (placement.inTitle) {
    score += 2
    issues.push('Focus keyword is in the title but not at the start')
  } else if (placement.inDescription) {
    score += 1
    issues.push('Focus keyword missing from meta title')
  } else {
    issues.push('Focus keyword missing from meta title and description')
  }

  if (placement.isStuffed)
    issues.push('Focus keyword appears too many times in title — avoid stuffing')

  return {score, issues, stuffed: placement.isStuffed}
}

// Combined budget stays within the 10 points historically allotted to "keywords" so the 100-point total is unchanged.
const scoreKeywordOptimization = (
  keywords: string[] | undefined,
  focusKeyword: string | undefined,
  title: string | undefined,
  description: string | undefined,
): {score: number; issues: string[]} => {
  const arrayResult = scoreKeywordArray(keywords, title, description)
  const focusResult = scoreFocusKeyword(focusKeyword, title, description)

  let score = arrayResult.score + focusResult.score
  if (arrayResult.stuffed || focusResult.stuffed) score = Math.max(0, score - 2)

  return {score: Math.min(score, 10), issues: [...arrayResult.issues, ...focusResult.issues]}
}

interface SeoDocument {
  seo?: Record<string, unknown>
}

export type SeoScoreCheckId =
  | 'title'
  | 'description'
  | 'metaImage'
  | 'keywords'
  | 'robots'
  | 'openGraph'
  | 'twitter'
  | 'images'

export interface SeoScoreCheck {
  id: SeoScoreCheckId
  label: string
  points: number
  maxPoints: number
  issues: string[]
}

const scoreImages = (
  seo: Record<string, unknown>,
  openGraph?: Record<string, unknown>,
  twitter?: Record<string, unknown>,
): {score: number; issues: string[]} => {
  const missing: string[] = []
  if (!hasImage(seo.metaImage)) missing.push('meta image')
  if (!hasSocialImage(openGraph)) missing.push('OG image')
  if (!hasSocialImage(twitter)) missing.push('Twitter image')
  return missing.length === 0
    ? {score: 5, issues: []}
    : {score: 0, issues: [`Missing images for full score: ${missing.join(', ')}`]}
}

/**
 * The health score split into its checks. `calculateHealthScore` is the sum of these,
 * so the score in the editor, the dashboard and the CLI cannot drift apart.
 */
export const getSeoScoreChecks = (seo: Record<string, unknown> = {}): SeoScoreCheck[] => {
  const title = seo.title as string | undefined
  const description = seo.description as string | undefined
  const robots = seo.robots as {noIndex?: boolean} | undefined
  const openGraph = seo.openGraph as Record<string, unknown> | undefined
  const twitter = seo.twitter as Record<string, unknown> | undefined

  const toCheck = (
    id: SeoScoreCheckId,
    label: string,
    maxPoints: number,
    result: {score: number; issues: string[]},
  ): SeoScoreCheck => ({id, label, maxPoints, points: result.score, issues: result.issues})

  return [
    toCheck('title', 'Meta title', 15, scoreMetaTitle(title)),
    toCheck('description', 'Meta description', 15, scoreMetaDescription(description)),
    toCheck(
      'metaImage',
      'Meta image',
      10,
      hasImage(seo.metaImage)
        ? {score: 10, issues: []}
        : {score: 0, issues: ['Missing meta image']},
    ),
    toCheck(
      'keywords',
      'Keywords and focus keyword',
      10,
      scoreKeywordOptimization(
        seo.keywords as string[] | undefined,
        seo.focusKeyword as string | undefined,
        title,
        description,
      ),
    ),
    toCheck(
      'robots',
      'Visible to search engines',
      5,
      robots?.noIndex
        ? {score: 0, issues: ['No Index is on, so this page will not appear in search results']}
        : {score: 5, issues: []},
    ),
    toCheck('openGraph', 'Open Graph', 25, scoreOpenGraph(openGraph)),
    toCheck('twitter', 'X card', 15, scoreTwitterCard(twitter)),
    toCheck('images', 'Images for every channel', 5, scoreImages(seo, openGraph, twitter)),
  ]
}

export const calculateHealthScore = (doc: SeoDocument): SeoHealthMetrics => {
  if (!doc.seo) {
    return {score: 0, status: 'missing', issues: ['SEO fields not configured']}
  }

  const checks = getSeoScoreChecks(doc.seo)
  const score = checks.reduce((total, check) => total + check.points, 0)
  // noindex is usually deliberate, so it costs points but is not reported as an issue.
  const issues = checks.filter(({id}) => id !== 'robots').flatMap((check) => check.issues)
  return {score, status: getStatusCategory(score), issues}
}
