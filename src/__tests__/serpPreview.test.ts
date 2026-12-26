import {getSerpUrlParts, truncateToWidth} from '../utils/serpPreview'

// One unit per character keeps the expectations readable.
const measure = (text: string) => Array.from(text).length

describe('truncateToWidth', () => {
  it('leaves text that fits untouched', () => {
    expect(truncateToWidth('Short title', 11, 'x', measure)).toBe('Short title')
  })

  it('cuts at a word boundary and never exceeds the limit', () => {
    const result = truncateToWidth('A guide to structured data', 20, 'x', measure)
    expect(result).toBe('A guide to …')
    expect(measure(result)).toBeLessThanOrEqual(20)
  })

  it('cuts inside a single long word', () => {
    expect(truncateToWidth('Supercalifragilistic', 10, 'x', measure)).toBe('Supercal …')
  })

  it('does not split an emoji', () => {
    expect(truncateToWidth('🚀🚀🚀🚀🚀🚀', 5, 'x', measure)).toBe('🚀🚀🚀 …')
  })
})

describe('getSerpUrlParts', () => {
  const baseUrl = 'https://example.com/'

  it('builds breadcrumbs from prefix and slug', () => {
    expect(getSerpUrlParts({baseUrl, prefix: '/blog/', slug: '/my-post'}).segments).toEqual([
      'blog',
      'my-post',
    ])
  })

  it('does not repeat the slug when the prefix already includes it', () => {
    expect(getSerpUrlParts({baseUrl, prefix: '/blog/my-post', slug: 'my-post'}).segments).toEqual([
      'blog',
      'my-post',
    ])
  })

  it('uses the canonical URL as it is, without adding the slug', () => {
    expect(
      getSerpUrlParts({baseUrl, canonicalUrl: 'https://other.com/a', slug: 'my-post'}),
    ).toEqual({origin: 'https://other.com', hostname: 'other.com', segments: ['a']})
  })

  it('falls back to the page path while the canonical URL is incomplete', () => {
    expect(getSerpUrlParts({baseUrl, canonicalUrl: 'htt', slug: 'a'}).hostname).toBe('example.com')
  })

  it('handles the home page and invalid base URLs', () => {
    expect(getSerpUrlParts({baseUrl}).segments).toEqual([])
    expect(getSerpUrlParts({baseUrl: 'nope'}).origin).toBe('https://example.com')
  })
})
