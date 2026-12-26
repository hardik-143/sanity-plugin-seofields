import {Badge, Box, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {type ReactElement, useMemo, useState} from 'react'
import {type StringInputProps, useFormValue} from 'sanity'

import type {ValidHiddenFieldKeys} from '../plugin'
import type {SeoHealthStatus} from '../types'
import {
  calculateHealthScore,
  getSeoScoreChecks,
  type SeoScoreCheck,
  type SeoScoreCheckId,
} from '../utils/scoring'

type Tone = 'positive' | 'caution' | 'critical'

const STATUS: Record<SeoHealthStatus, {label: string; tone: Tone; color: string}> = {
  excellent: {label: 'Excellent', tone: 'positive', color: '#16a34a'},
  good: {label: 'Good', tone: 'positive', color: '#65a30d'},
  fair: {label: 'Fair', tone: 'caution', color: '#ca8a04'},
  poor: {label: 'Poor', tone: 'critical', color: '#dc2626'},
  missing: {label: 'Not started', tone: 'critical', color: '#dc2626'},
}

/** Fields an editor must be able to see to earn a check's points. */
const CHECK_FIELDS: Record<SeoScoreCheckId, ValidHiddenFieldKeys[]> = {
  title: ['title'],
  description: ['description'],
  metaImage: ['metaImage'],
  keywords: ['keywords', 'focusKeyword'],
  robots: ['robots'],
  openGraph: ['openGraphTitle', 'openGraphDescription', 'openGraphImage', 'openGraphType'],
  twitter: ['twitterTitle', 'twitterDescription', 'twitterImage'],
  images: ['metaImage', 'openGraphImage', 'twitterImage'],
}

interface SeoScoreOptions {
  isFieldHidden?: (fieldName: ValidHiddenFieldKeys, documentType?: string) => boolean
}

const SeoScore = ({path, schemaType}: StringInputProps): ReactElement => {
  const {isFieldHidden} = (schemaType as {options?: SeoScoreOptions}).options ?? {}
  const [showPassed, setShowPassed] = useState(false)

  const seo = useFormValue(path.slice(0, -1)) as Record<string, unknown> | undefined
  const documentType = useFormValue(['_type']) as string | undefined

  const {score, status} = useMemo(() => calculateHealthScore({seo}), [seo])
  const checks = useMemo(() => getSeoScoreChecks(seo), [seo])

  // Biggest win first, so the top row is always the best next step.
  const open = checks
    .filter((check) => check.points < check.maxPoints)
    .sort((a, b) => b.maxPoints - b.points - (a.maxPoints - a.points))
  const passed = (seo ? checks : []).filter((check) => check.points === check.maxPoints)
  const {label, tone, color} = STATUS[status]

  const hasHiddenField = (check: SeoScoreCheck): boolean =>
    CHECK_FIELDS[check.id].some((field) => isFieldHidden?.(field, documentType))

  return (
    <Card padding={4} radius={2} border data-testid="seo-score">
      <Stack space={4}>
        <Flex align="center" justify="space-between" gap={3}>
          <Flex align="baseline" gap={2}>
            <Text size={4} weight="bold">
              {score}
            </Text>
            <Text size={1} muted>
              / 100
            </Text>
          </Flex>
          <Badge tone={tone} padding={2} fontSize={1}>
            {label}
          </Badge>
        </Flex>

        <div
          role="progressbar"
          aria-label="SEO score"
          aria-valuenow={score}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{
            height: 6,
            borderRadius: 3,
            background: 'rgba(128, 128, 128, 0.25)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${score}%`,
              height: '100%',
              background: color,
              transition: 'width 0.3s ease',
            }}
          />
        </div>

        {open.length > 0 ? (
          <Stack space={3}>
            <Text size={1} weight="semibold">
              What to fix next
            </Text>
            {open.map((check) => (
              <CheckRow key={check.id} check={check} hasHiddenField={hasHiddenField(check)} />
            ))}
          </Stack>
        ) : (
          <Text size={1}>Every check passes.</Text>
        )}

        {passed.length > 0 && open.length > 0 && (
          <Stack space={3}>
            <Flex>
              <Button
                mode="bleed"
                padding={2}
                fontSize={1}
                aria-expanded={showPassed}
                text={showPassed ? 'Hide passed checks' : `Show passed checks (${passed.length})`}
                onClick={() => setShowPassed((previous) => !previous)}
              />
            </Flex>
            {showPassed && passed.map((check) => <CheckRow key={check.id} check={check} />)}
          </Stack>
        )}
      </Stack>
    </Card>
  )
}

function CheckRow({
  check,
  hasHiddenField = false,
}: {
  check: SeoScoreCheck
  hasHiddenField?: boolean
}): ReactElement {
  const isPassed = check.points === check.maxPoints
  return (
    <Card padding={3} radius={2} tone={isPassed ? 'positive' : 'caution'}>
      <Flex gap={3} align="flex-start">
        <Box flex={1}>
          <Stack space={2}>
            <Text size={1} weight="medium">
              {isPassed ? '✓ ' : ''}
              {check.label}
            </Text>
            {check.issues.map((issue) => (
              <Text key={issue} size={1} muted>
                {issue}
              </Text>
            ))}
            {hasHiddenField && (
              <Text size={1} muted>
                Some of these fields are hidden for this document type.
              </Text>
            )}
          </Stack>
        </Box>
        <Text size={1} muted style={{whiteSpace: 'nowrap'}}>
          {check.points} / {check.maxPoints}
        </Text>
      </Flex>
    </Card>
  )
}

export default SeoScore
