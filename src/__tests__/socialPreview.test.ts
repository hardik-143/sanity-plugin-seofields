import {buildSeoMeta} from '../helpers/seoMeta'
import {resolveSanityImage} from '../utils/sanityImage'
import {getSocialWarnings, resolveSocialPreview} from '../utils/socialPreview'

const context = {baseUrl: 'https://www.example.com', projectId: 'p1', dataset: 'production'}
const image = (size: string, format = 'jpg') => ({asset: {_ref: `image-abc-${size}-${format}`}})

describe('resolveSanityImage', () => {
  it('builds the CDN URL and size from the reference', () => {
    expect(resolveSanityImage(image('1200x630'), 'p1', 'production')).toMatchObject({
      url: 'https://cdn.sanity.io/images/p1/production/abc-1200x630.jpg',
      width: 1200,
      height: 630,
      objectPosition: '50% 50%',
    })
  })

  it('applies the crop and moves the hotspot into the cropped area', () => {
    const result = resolveSanityImage(
      {
        ...image('1000x1000'),
        crop: {left: 0.5, right: 0, top: 0, bottom: 0.5},
        hotspot: {x: 0.75, y: 0.5},
      },
      'p1',
      'production',
    )
    expect(result).toMatchObject({width: 500, height: 500, objectPosition: '50% 100%'})
    expect(result?.url).toContain('?rect=500,0,500,500')
  })

  it('returns null for missing or malformed references', () => {
    expect(resolveSanityImage(undefined, 'p1', 'production')).toBeNull()
    expect(resolveSanityImage({asset: {_ref: 'file-abc-pdf'}}, 'p1', 'production')).toBeNull()
  })
})

describe('resolveSocialPreview', () => {
  it('falls back from X to Open Graph to meta fields and records the source', () => {
    const {x, openGraph} = resolveSocialPreview(
      {title: 'Meta', description: 'Meta desc', openGraph: {title: 'OG'}},
      context,
    )
    expect(openGraph.title).toEqual({value: 'OG', source: 'openGraph'})
    expect(x.title).toEqual({value: 'OG', source: 'openGraph'})
    expect(x.description).toEqual({value: 'Meta desc', source: 'meta'})
  })

  it('uses an image URL only when the image type is "url"', () => {
    const fields = {imageUrl: 'https://cdn.test/a.png', image: image('1200x630')}
    const url = resolveSocialPreview({openGraph: {...fields, imageType: 'url'}}, context)
    const upload = resolveSocialPreview({openGraph: {...fields, imageType: 'upload'}}, context)
    expect(url.openGraph.image?.url).toBe('https://cdn.test/a.png')
    expect(upload.openGraph.image?.url).toContain('cdn.sanity.io')
  })

  it('shows the same values that buildSeoMeta renders', () => {
    const seo = {
      title: 'Meta',
      description: 'Meta desc',
      metaImage: {asset: {_ref: 'image-abc-1200x630-jpg', _type: 'reference'}},
      openGraph: {description: 'OG desc'},
      twitter: {title: 'X title'},
    }
    const preview = resolveSocialPreview(seo, context)
    const meta = buildSeoMeta({
      seo,
      imageUrlResolver: (value) => resolveSanityImage(value, 'p1', 'production')?.url,
    })
    expect(preview.openGraph.title?.value).toBe(meta.openGraph?.title)
    expect(preview.openGraph.description?.value).toBe(meta.openGraph?.description)
    expect(preview.openGraph.image?.url).toBe(meta.openGraph?.images?.[0].url)
    expect(preview.x.title?.value).toBe(meta.twitter?.title)
    expect(preview.x.description?.value).toBe(meta.twitter?.description)
    expect(preview.x.image?.url).toBe(meta.twitter?.images?.[0])
    expect(preview.x.cardType).toBe(meta.twitter?.card)
  })

  it('picks the domain without www and survives an empty document', () => {
    const preview = resolveSocialPreview(undefined, context)
    expect(preview.domain).toBe('example.com')
    expect(getSocialWarnings(preview.openGraph)).toHaveLength(3)
  })
})

describe('getSocialWarnings', () => {
  const warningsFor = (metaImage: ReturnType<typeof image>) =>
    getSocialWarnings(
      resolveSocialPreview({title: 'T', description: 'D', metaImage}, context).openGraph,
    )

  it.each([
    ['1200x630', 'jpg', null],
    ['800x420', 'jpg', '1200×630px'],
    ['300x200', 'jpg', 'small thumbnail'],
    ['1200x630', 'svg', 'SVG'],
  ])('checks a %s %s image', (size, format, expected) => {
    const warnings = warningsFor(image(size, format))
    if (expected) expect(warnings[0]).toContain(expected)
    else expect(warnings).toEqual([])
  })
})
