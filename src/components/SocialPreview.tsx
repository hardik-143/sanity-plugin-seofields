import {Card, Flex, Stack, Tab, TabList, TabPanel, Text, useRootTheme} from '@sanity/ui'
import {type CSSProperties, type ReactElement, useId, useMemo, useState} from 'react'
import {type StringInputProps, useClient, useFormValue} from 'sanity'

import {
  getSocialWarnings,
  resolveSocialPreview,
  type SocialCard,
  type SocialImage,
  type SocialPreviewSeo,
  type SocialSource,
} from '../utils/socialPreview'

const PLATFORMS = [
  {id: 'x', label: 'X'},
  {id: 'facebook', label: 'Facebook'},
  {id: 'linkedin', label: 'LinkedIn'},
  {id: 'whatsapp', label: 'WhatsApp'},
] as const
type Platform = (typeof PLATFORMS)[number]['id']

const SOURCE_LABEL: Record<SocialSource, string> = {
  x: 'X field',
  openGraph: 'Open Graph field',
  meta: 'meta field',
}

interface Palette {
  text: string
  muted: string
  border: string
  surface: string
  panel: string
  bubble: string
}

const PALETTES: Record<'light' | 'dark', Palette> = {
  light: {
    text: '#0f1419',
    muted: '#606770',
    border: '#cfd9de',
    surface: '#ffffff',
    panel: '#f0f2f5',
    bubble: '#d9fdd3',
  },
  dark: {
    text: '#e7e9ea',
    muted: '#a0a4a9',
    border: '#3a3f44',
    surface: '#15181c',
    panel: '#242628',
    bubble: '#144d37',
  },
}

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

const clamp = (lines: number): CSSProperties => ({
  display: '-webkit-box',
  WebkitLineClamp: lines,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  overflowWrap: 'anywhere',
})

interface CardProps {
  card: SocialCard
  domain: string
  colors: Palette
}

const SocialPreview = ({path, schemaType}: StringInputProps): ReactElement => {
  const {baseUrl} = (schemaType as {options?: {baseUrl?: string}}).options ?? {}
  const [platform, setPlatform] = useState<Platform>('x')
  const tabsId = useId()
  const {scheme} = useRootTheme()
  const colors = PALETTES[scheme === 'dark' ? 'dark' : 'light']

  const seo = useFormValue(path.slice(0, -1)) as SocialPreviewSeo | undefined
  const {projectId = '', dataset = ''} = useClient({apiVersion: '2024-01-01'}).config()

  const preview = useMemo(
    () => resolveSocialPreview(seo, {baseUrl, projectId, dataset}),
    [seo, baseUrl, projectId, dataset],
  )

  const card = platform === 'x' ? preview.x : preview.openGraph
  const warnings = getSocialWarnings(card)
  if (platform === 'x' && ['app', 'player'].includes(preview.x.cardType)) {
    warnings.unshift(
      `The "${preview.x.cardType}" card needs extra tags and cannot be previewed here. This shows the summary layout.`,
    )
  }

  const shared: CardProps = {card, domain: preview.domain, colors}

  return (
    <Card padding={3} radius={2} border data-testid="social-preview">
      <Stack space={4}>
        <TabList space={1}>
          {PLATFORMS.map(({id, label}) => (
            <Tab
              key={id}
              id={`${tabsId}-${id}-tab`}
              aria-controls={`${tabsId}-panel`}
              label={label}
              selected={platform === id}
              onClick={() => setPlatform(id)}
              fontSize={1}
              padding={2}
            />
          ))}
        </TabList>

        <TabPanel id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${platform}-tab`}>
          <div style={{maxWidth: 500, fontFamily: FONT, color: colors.text}}>
            {platform === 'x' && (
              <XCard {...shared} isLarge={preview.x.cardType === 'summary_large_image'} />
            )}
            {platform === 'facebook' && <FacebookCard {...shared} />}
            {platform === 'linkedin' && <LinkedInCard {...shared} />}
            {platform === 'whatsapp' && <WhatsAppCard {...shared} />}
          </div>
        </TabPanel>

        <Stack space={2}>
          <Text size={1} muted>
            {describeSources(card)}
          </Text>
          <Text size={1} muted>
            Approximate. Platforms change their layouts and cache old previews.
          </Text>
        </Stack>

        {warnings.map((warning) => (
          <Card key={warning} padding={3} radius={2} tone="caution">
            <Text size={1}>{warning}</Text>
          </Card>
        ))}
      </Stack>
    </Card>
  )
}

function describeSources({title, description, image}: SocialCard): string {
  const parts = [
    title && `Title: ${SOURCE_LABEL[title.source]}`,
    description && `Description: ${SOURCE_LABEL[description.source]}`,
    image && `Image: ${SOURCE_LABEL[image.source]}`,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : 'Nothing to show yet.'
}

function PreviewImage({
  image,
  colors,
  aspectRatio = '1.91 / 1',
}: {
  image: SocialImage | null
  colors: Palette
  aspectRatio?: string
}): ReactElement {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const isBroken = image !== null && failedUrl === image.url
  if (!image || isBroken) {
    return (
      <Flex
        align="center"
        justify="center"
        style={{aspectRatio, background: colors.panel, color: colors.muted, fontSize: 13}}
      >
        {isBroken ? 'Image could not be loaded' : 'No image'}
      </Flex>
    )
  }
  return (
    <img
      src={image.url}
      alt=""
      onError={() => setFailedUrl(image.url)}
      style={{
        display: 'block',
        width: '100%',
        aspectRatio,
        objectFit: 'cover',
        objectPosition: image.objectPosition,
      }}
    />
  )
}

const titleOf = (card: SocialCard): string => card.title?.value ?? 'No title yet'

function XCard({card, domain, colors, isLarge}: CardProps & {isLarge: boolean}): ReactElement {
  if (isLarge && card.image) {
    return (
      <div>
        <div
          style={{
            position: 'relative',
            borderRadius: 16,
            overflow: 'hidden',
            border: `1px solid ${colors.border}`,
          }}
        >
          <PreviewImage image={card.image} colors={colors} />
          <span
            style={{
              position: 'absolute',
              left: 12,
              bottom: 12,
              maxWidth: 'calc(100% - 24px)',
              padding: '2px 8px',
              borderRadius: 4,
              boxSizing: 'border-box',
              background: 'rgba(0, 0, 0, 0.77)',
              color: '#ffffff',
              fontSize: 13,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {titleOf(card)}
          </span>
        </div>
        <div style={{marginTop: 4, fontSize: 13, color: colors.muted}}>From {domain}</div>
      </div>
    )
  }
  return (
    <div
      style={{
        display: 'flex',
        borderRadius: 16,
        overflow: 'hidden',
        border: `1px solid ${colors.border}`,
        background: colors.surface,
      }}
    >
      <div style={{width: 130, flexShrink: 0}}>
        <PreviewImage image={card.image} colors={colors} aspectRatio="1 / 1" />
      </div>
      <div style={{padding: 12, minWidth: 0, alignSelf: 'center', fontSize: 15, lineHeight: 1.35}}>
        <div style={{color: colors.muted}}>{domain}</div>
        <div style={clamp(1)}>{titleOf(card)}</div>
        <div style={{...clamp(2), color: colors.muted}}>{card.description?.value}</div>
      </div>
    </div>
  )
}

function FacebookCard({card, domain, colors}: CardProps): ReactElement {
  return (
    <div style={{border: `1px solid ${colors.border}`, background: colors.panel}}>
      <PreviewImage image={card.image} colors={colors} />
      <div style={{padding: '10px 12px', borderTop: `1px solid ${colors.border}`}}>
        <div style={{fontSize: 12, color: colors.muted, textTransform: 'uppercase'}}>{domain}</div>
        <div style={{...clamp(2), marginTop: 4, fontSize: 16, fontWeight: 600, lineHeight: 1.25}}>
          {titleOf(card)}
        </div>
        <div style={{...clamp(1), marginTop: 4, fontSize: 14, color: colors.muted}}>
          {card.description?.value}
        </div>
      </div>
    </div>
  )
}

function LinkedInCard({card, domain, colors}: CardProps): ReactElement {
  return (
    <div
      style={{
        border: `1px solid ${colors.border}`,
        borderRadius: 8,
        overflow: 'hidden',
        background: colors.surface,
      }}
    >
      <PreviewImage image={card.image} colors={colors} />
      <div style={{padding: 12}}>
        <div style={{...clamp(2), fontSize: 14, fontWeight: 600, lineHeight: 1.4}}>
          {titleOf(card)}
        </div>
        <div style={{marginTop: 4, fontSize: 12, color: colors.muted}}>{domain}</div>
      </div>
    </div>
  )
}

function WhatsAppCard({card, domain, colors}: CardProps): ReactElement {
  return (
    <div style={{maxWidth: 340, padding: 4, borderRadius: 8, background: colors.bubble}}>
      <div style={{borderRadius: 6, overflow: 'hidden', background: 'rgba(0, 0, 0, 0.06)'}}>
        <PreviewImage image={card.image} colors={colors} />
        <div style={{padding: '8px 10px'}}>
          <div style={{...clamp(2), fontSize: 14, fontWeight: 600, lineHeight: 1.35}}>
            {titleOf(card)}
          </div>
          <div style={{...clamp(2), marginTop: 2, fontSize: 13, color: colors.muted}}>
            {card.description?.value}
          </div>
          <div style={{marginTop: 4, fontSize: 12, color: colors.muted}}>{domain}</div>
        </div>
      </div>
    </div>
  )
}

export default SocialPreview
