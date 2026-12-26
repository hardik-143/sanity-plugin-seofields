import {Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {type ReactElement, useEffect, useState} from 'react'
import {StringInputProps, useClient, useFormValue} from 'sanity'
import styled from 'styled-components'

import {
  getSerpUrlParts,
  measureText,
  SERP_FONTS,
  SERP_LIMITS,
  type SerpDevice,
  truncateToWidth,
} from '../utils/serpPreview'

const PreviewContainer = styled.div<{$device: SerpDevice}>`
  max-width: ${({$device}) => ($device === 'mobile' ? 392 : 632)}px;
  font-family: Arial, sans-serif;
  background: #ffffff;
  border: 1px solid #dadce0;
  border-radius: 8px;
  overflow: hidden;
`

const PreviewBody = styled.div`
  padding: 16px;
  container-type: inline-size;
`

const SiteRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 6px;
  min-width: 0;
`

const Favicon = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 1px solid #dadce0;
  background: #f1f3f4;
  color: #4d5156;
  font-size: 13px;
  text-transform: uppercase;
`

const SiteName = styled.div`
  color: #202124;
  font-size: 14px;
  line-height: 20px;
`

const SerpUrl = styled.div`
  color: #4d5156;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`

const SerpTitle = styled.h3<{$device: SerpDevice}>`
  margin: 0 0 4px;
  color: #1a0dab;
  /* Google shows one desktop line, so shrink it to fit a narrow Studio form. */
  font-size: ${({$device}) => ($device === 'desktop' ? 'min(20px, 3.3cqw)' : '20px')};
  font-weight: 400;
  line-height: 1.3;
  overflow-wrap: anywhere;
`

const SerpDescription = styled.p`
  margin: 0;
  color: #4d5156;
  font-size: 14px;
  line-height: 22px;
  overflow-wrap: anywhere;
`

const DEVICES: Array<{id: SerpDevice; label: string}> = [
  {id: 'desktop', label: 'Desktop'},
  {id: 'mobile', label: 'Mobile'},
]

interface SeoValue {
  title?: string
  description?: string
  canonicalUrl?: string
  openGraph?: {siteName?: string}
  robots?: {noIndex?: boolean; noSnippet?: boolean}
}

const SeoPreview = (props: StringInputProps): ReactElement => {
  const {path, schemaType} = props
  const {options} = schemaType as {
    options?: {
      baseUrl?: string
      apiVersion?: string
      prefix?: ((doc: {_type?: string} & Record<string, unknown>) => string) | string
      titleSuffix?: ((doc: {_type?: string} & Record<string, unknown>) => string) | string
      titleSuffixInheritColor?: boolean
      titleSuffixQuery?: string
    }
  }
  const baseUrl = options?.baseUrl || 'https://www.example.com'
  const prefixFunction = options?.prefix as
    | ((doc: {_type?: string} & Record<string, unknown>) => string)
    | undefined
  const titleSuffixOption = options?.titleSuffix
  const titleSuffixInheritColor = options?.titleSuffixInheritColor ?? false
  const titleSuffixQuery = options?.titleSuffixQuery

  const [device, setDevice] = useState<SerpDevice>('desktop')
  const client = useClient({apiVersion: options?.apiVersion ?? '2024-01-01'})
  const [groqTitleSuffix, setGroqTitleSuffix] = useState<string>('')

  useEffect(() => {
    if (!titleSuffixQuery) return
    client
      .fetch<string>(titleSuffixQuery)
      .then((result) => {
        setGroqTitleSuffix(result === null || result === undefined ? '' : String(result))
      })
      .catch(() => {
        setGroqTitleSuffix('')
      })
  }, [titleSuffixQuery, client])
  const seo = useFormValue(path.slice(0, -1)) as SeoValue | undefined
  const rootDoc = (useFormValue([]) ?? {}) as {
    _type?: string
    slug?: {current?: string}
  } & Record<string, unknown>

  const title = seo?.title?.trim() ?? ''
  const description = seo?.description?.trim() ?? ''

  const getTitleSuffix = (): string => {
    if (titleSuffixQuery) return groqTitleSuffix
    if (!titleSuffixOption) return ''
    if (typeof titleSuffixOption === 'function') {
      return titleSuffixOption(rootDoc)
    }
    return titleSuffixOption
  }
  const titleSuffix: string = getTitleSuffix()

  const {origin, hostname, segments} = getSerpUrlParts({
    canonicalUrl: seo?.canonicalUrl,
    baseUrl,
    prefix: prefixFunction ? String(prefixFunction(rootDoc) ?? '') : '',
    slug: rootDoc.slug?.current,
  })
  const siteName = seo?.openGraph?.siteName?.trim() || hostname.replace(/^www\./, '')

  const limits = SERP_LIMITS[device]
  const suffix = titleSuffix ? ` | ${titleSuffix}` : ''
  const suffixWidth = suffix ? measureText(suffix, SERP_FONTS.title) : 0
  const titleWidth = measureText(title, SERP_FONTS.title) + suffixWidth
  const descriptionWidth = measureText(description, SERP_FONTS.description)
  const visibleTitle = truncateToWidth(
    title,
    Math.max(0, limits.title - suffixWidth),
    SERP_FONTS.title,
  )

  return (
    <Stack space={3} paddingY={2} data-testid="seo-preview">
      <Flex gap={1} role="group" aria-label="Preview device">
        {DEVICES.map(({id, label}) => (
          <Button
            key={id}
            mode="bleed"
            padding={2}
            fontSize={1}
            text={label}
            selected={device === id}
            aria-pressed={device === id}
            onClick={() => setDevice(id)}
          />
        ))}
      </Flex>

      {seo?.robots?.noIndex && (
        <Card padding={3} radius={2} tone="caution">
          <Text size={1}>No Index is on, so this page will not appear in search results.</Text>
        </Card>
      )}

      <PreviewContainer $device={device}>
        <PreviewBody>
          <SiteRow>
            <Favicon aria-hidden>{siteName.charAt(0)}</Favicon>
            <div style={{minWidth: 0}}>
              <SiteName>{siteName}</SiteName>
              <SerpUrl>{[origin, ...segments].join(' › ')}</SerpUrl>
            </div>
          </SiteRow>
          <SerpTitle $device={device}>
            {title ? (
              <>
                {visibleTitle}
                {suffix && (
                  <span style={titleSuffixInheritColor ? undefined : {color: '#70757a'}}>
                    {suffix}
                  </span>
                )}
              </>
            ) : (
              'Your SEO title will appear here'
            )}
          </SerpTitle>
          {!seo?.robots?.noSnippet && (
            <SerpDescription>
              {description
                ? truncateToWidth(description, limits.description, SERP_FONTS.description)
                : 'Your meta description will show up here. Make it compelling!'}
            </SerpDescription>
          )}
        </PreviewBody>
      </PreviewContainer>

      <Stack space={2}>
        <WidthNote label="Title" width={title ? titleWidth : 0} limit={limits.title} />
        {seo?.robots?.noSnippet ? (
          <Text size={1} muted>
            No Snippet is on, so search engines will not show a description.
          </Text>
        ) : (
          <WidthNote label="Description" width={descriptionWidth} limit={limits.description} />
        )}
        <Text size={1} muted>
          Approximate. Google may rewrite titles and descriptions.
        </Text>
      </Stack>
    </Stack>
  )
}

function WidthNote({
  label,
  width,
  limit,
}: {
  label: string
  width: number
  limit: number
}): ReactElement {
  const isCut = width > limit
  return (
    <Text size={1} muted={!isCut}>
      {label}: {Math.round(width)} / {limit}px{isCut ? ' (too long, the end will be cut off)' : ''}
    </Text>
  )
}

export default SeoPreview
