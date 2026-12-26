import {ThemeProvider} from '@sanity/ui'
import {buildTheme} from '@sanity/ui/theme'
import {fireEvent, render, screen} from '@testing-library/react'
import type {ComponentType, ReactElement} from 'react'
import type {StringInputProps} from 'sanity'

import CopyFromMetaButton from '../components/CopyFromMetaButton'
import SeoPreview from '../components/SeoPreview'
import SeoScore from '../components/SeoScore'
import SocialPreview from '../components/SocialPreview'
import {calculateHealthScore} from '../utils/scoring'

let mockDocument: Record<string, unknown> = {}

jest.mock('sanity', () => ({
  useFormValue: (path: Array<string | number>) =>
    path.reduce<unknown>(
      (value, key) => (value as Record<string | number, unknown> | undefined)?.[key],
      mockDocument,
    ),
  useClient: () => ({
    config: () => ({projectId: 'p1', dataset: 'production'}),
    fetch: () => Promise.resolve(''),
  }),
}))

const theme = buildTheme()
const show = (element: ReactElement) =>
  render(<ThemeProvider theme={theme}>{element}</ThemeProvider>)

const showField = (Input: ComponentType<StringInputProps>, path: string[], options = {}) =>
  show(<Input {...({path, schemaType: {options}} as unknown as StringInputProps)} />)

beforeEach(() => {
  mockDocument = {
    _type: 'post',
    slug: {current: 'hello'},
    seo: {_type: 'seoFields', title: 'Meta title', description: 'Meta description'},
  }
})

describe('SeoScore', () => {
  it('shows the same score as the dashboard, with the biggest win first', () => {
    showField(SeoScore, ['seo', 'seoScore'])
    const {score} = calculateHealthScore({seo: mockDocument.seo as Record<string, unknown>})
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(String(score))
    const text = screen.getByTestId('seo-score').textContent ?? ''
    expect(text.indexOf('Open Graph')).toBeGreaterThan(-1)
    expect(text.indexOf('Open Graph')).toBeLessThan(text.indexOf('Meta title'))
  })

  it('reveals passed checks on request', () => {
    showField(SeoScore, ['seo', 'seoScore'])
    expect(screen.queryByText(/Visible to search engines/)).toBeNull()
    fireEvent.click(screen.getByText('Show passed checks (1)'))
    expect(screen.getByText(/Visible to search engines/)).toBeTruthy()
  })

  it('says when a check depends on a hidden field', () => {
    showField(SeoScore, ['seo', 'seoScore'], {
      isFieldHidden: (field: string, type?: string) => field === 'metaImage' && type === 'post',
    })
    // The meta image check and the "images for every channel" check.
    expect(screen.getAllByText(/hidden for this document type/)).toHaveLength(2)
  })

  it('works before any SEO field is filled in', () => {
    mockDocument = {_type: 'post'}
    showField(SeoScore, ['seo', 'seoScore'])
    expect(screen.getByText('Not started')).toBeTruthy()
  })
})

describe('SocialPreview', () => {
  it('switches between the four platforms', () => {
    showField(SocialPreview, ['seo', 'socialPreview'], {baseUrl: 'https://www.example.com'})
    for (const name of ['Facebook', 'LinkedIn', 'WhatsApp', 'X']) {
      fireEvent.click(screen.getByRole('tab', {name}))
      expect(screen.getByRole('tabpanel').textContent).toContain('Meta title')
      expect(screen.getByRole('tabpanel').textContent).toContain('example.com')
    }
  })

  it('explains fallbacks and missing images', () => {
    showField(SocialPreview, ['seo', 'socialPreview'])
    expect(screen.getByText('Title: meta field · Description: meta field')).toBeTruthy()
    expect(screen.getByText(/shared without a picture/)).toBeTruthy()
  })
})

describe('SeoPreview', () => {
  it('switches to mobile and shows the full breadcrumb', () => {
    showField(SeoPreview, ['seo', 'preview'], {
      baseUrl: 'https://example.com',
      prefix: () => '/blog/hello',
    })
    expect(screen.getByText('https://example.com › blog › hello')).toBeTruthy()
    fireEvent.click(screen.getByText('Mobile'))
    expect(screen.getByText(/Title: \d+ \/ 640px/)).toBeTruthy()
  })

  it('reflects No Index and No Snippet', () => {
    ;(mockDocument.seo as Record<string, unknown>).robots = {noIndex: true, noSnippet: true}
    showField(SeoPreview, ['seo', 'preview'])
    expect(screen.getByText(/will not appear in search results/)).toBeTruthy()
    expect(screen.queryByText('Meta description')).toBeNull()
  })
})

describe('CopyFromMetaButton', () => {
  const button = (props: {value?: string; readOnly?: boolean; path?: string[]}) => {
    const onCopy = jest.fn()
    show(
      <CopyFromMetaButton
        field="title"
        path={props.path ?? ['seo', 'openGraph', 'title']}
        value={props.value}
        readOnly={props.readOnly}
        onCopy={onCopy}
      />,
    )
    return onCopy
  }

  it('copies the meta title into an empty field', () => {
    const onCopy = button({})
    fireEvent.click(screen.getByText('Copy from meta title'))
    expect(onCopy).toHaveBeenCalledWith('Meta title')
  })

  it('says "Replace" when the field already has other text', () => {
    button({value: 'Custom'})
    expect(screen.getByText('Replace with meta title')).toBeTruthy()
  })

  it.each([
    ['the text already matches', {value: 'Meta title'}],
    ['the field is read-only', {readOnly: true}],
    ['the field is not inside seoFields', {path: ['openGraph', 'title']}],
  ])('is hidden when %s', (_reason, props) => {
    button(props)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
