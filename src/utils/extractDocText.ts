type PortableTextSpan = {_type?: string; text?: string}
type AnyBlock = {_type?: string; children?: PortableTextSpan[]; [key: string]: unknown}

function extractBlockText(block: AnyBlock): string {
  // Standard Portable Text block
  if (block._type === 'block' && Array.isArray(block.children)) {
    return (block.children as PortableTextSpan[]).map((s) => s.text ?? '').join('')
  }
  // Wrapper object — recurse into any string or array fields
  const parts: string[] = []
  for (const key of Object.keys(block)) {
    if (key === '_type' || key === '_key') continue
    const val = block[key]
    if (typeof val === 'string' && val.trim()) parts.push(val.trim())
    else if (Array.isArray(val)) parts.push(extractArrayText(val as AnyBlock[]))
  }
  return parts.filter(Boolean).join(' ')
}

function extractArrayText(arr: AnyBlock[]): string {
  return arr
    .map((b) => extractBlockText(b))
    .filter(Boolean)
    .join('\n')
}

export function extractFieldText(value: unknown): string {
  if (typeof value === 'string') return value
  if (!Array.isArray(value)) return ''
  return extractArrayText(value as AnyBlock[])
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Read the value(s) at a content path.
 *
 * Supports dots for nested objects, `[]` for every array item and `[0]` for one item:
 * `hero.text`, `sections[].content`, `sections[].columns[].body`, `sections[0].content`.
 */
export function resolvePathValues(source: unknown, path: string): unknown[] {
  // A plain field name wins, so existing configs keep their exact behaviour.
  if (isRecord(source) && path in source) return [source[path]]

  const steps = path.match(/[^.[\]]+|\[\d*\]/g) ?? []
  let current: unknown[] = [source]
  for (const step of steps) {
    current = current.flatMap((value) => {
      if (step === '[]') return Array.isArray(value) ? value : []
      if (step.startsWith('['))
        return Array.isArray(value) ? [value[Number(step.slice(1, -1))]] : []
      return isRecord(value) ? [value[step]] : []
    })
  }
  return current.filter((value) => value !== undefined && value !== null)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function extractDocText(doc: Record<string, unknown>, bodyField: string | string[]): string {
  const fields = [bodyField].flat()
  const text = fields
    .flatMap((f) => resolvePathValues(doc, f).map(extractFieldText))
    .filter(Boolean)
    .join('\n\n')
  return text.slice(0, 4000)
}

export function resolveContentFields(
  content: string | string[] | Record<string, string | string[]> | undefined,
  docType: string | undefined,
): string | string[] {
  if (!content || typeof content === 'string' || Array.isArray(content)) return content ?? 'body'
  const key = docType && docType in content ? docType : 'default'
  return content[key] ?? 'body'
}
