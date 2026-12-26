import {Button, Flex} from '@sanity/ui'
import type {ReactElement} from 'react'
import {type Path, useFormValue} from 'sanity'

import {defineIcon} from '../utils/icon'

const CopyIcon = defineIcon('copy')

interface Props {
  /** The meta field to copy, which is also the name of the social field. */
  field: 'title' | 'description'
  /** Path of the social field, e.g. `['seo', 'openGraph', 'title']`. */
  path: Path
  value?: string
  readOnly?: boolean
  onCopy: (value: string) => void
}

/** Copies the meta title or description into the Open Graph or X field next to it. */
export default function CopyFromMetaButton({
  field,
  path,
  value,
  readOnly,
  onCopy,
}: Props): ReactElement | null {
  const seo = useFormValue(path.slice(0, -2)) as Record<string, unknown> | null | undefined
  const source = seo?._type === 'seoFields' ? seo[field] : undefined

  if (readOnly || typeof source !== 'string') return null
  const text = source.trim()
  if (!text || text === value?.trim()) return null

  return (
    <Flex>
      <Button
        mode="bleed"
        paddingX={2}
        paddingY={2}
        fontSize={1}
        icon={CopyIcon}
        text={value?.trim() ? `Replace with meta ${field}` : `Copy from meta ${field}`}
        onClick={() => onCopy(text)}
      />
    </Flex>
  )
}
