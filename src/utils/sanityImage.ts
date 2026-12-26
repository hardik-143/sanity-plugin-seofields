/** Studio-side helpers that read an image straight from its asset reference, without a fetch. */

export interface SanityImageValue {
  asset?: {_ref?: string} | null
  hotspot?: {x?: number; y?: number} | null
  crop?: {top?: number; bottom?: number; left?: number; right?: number} | null
}

export interface ResolvedSanityImage {
  url: string
  /** Pixel size after the editor's crop. */
  width: number
  height: number
  format: string
  /** CSS `object-position` that keeps the hotspot in view. */
  objectPosition: string
}

const ASSET_REF = /^image-([A-Za-z0-9]+)-(\d+)x(\d+)-([a-z0-9]+)$/

export function resolveSanityImage(
  image: SanityImageValue | null | undefined,
  projectId: string,
  dataset: string,
): ResolvedSanityImage | null {
  const match = ASSET_REF.exec(image?.asset?._ref ?? '')
  if (!match || !projectId || !dataset) return null
  const [, id, w, h, format] = match
  const fullWidth = Number(w)
  const fullHeight = Number(h)

  const {top = 0, bottom = 0, left = 0, right = 0} = image?.crop ?? {}
  const visibleX = 1 - left - right
  const visibleY = 1 - top - bottom
  const isCropped = visibleX > 0 && visibleY > 0 && (visibleX < 1 || visibleY < 1)

  const width = isCropped ? Math.round(fullWidth * visibleX) : fullWidth
  const height = isCropped ? Math.round(fullHeight * visibleY) : fullHeight

  let url = `https://cdn.sanity.io/images/${projectId}/${dataset}/${id}-${w}x${h}.${format}`
  if (isCropped) {
    url += `?rect=${Math.round(fullWidth * left)},${Math.round(fullHeight * top)},${width},${height}`
  }

  // The hotspot is relative to the full image, so move it into the cropped area.
  const toPercent = (point: number, start: number, visible: number): number =>
    Math.round(Math.min(1, Math.max(0, (point - start) / visible)) * 100)
  const {x = 0.5, y = 0.5} = image?.hotspot ?? {}
  const objectPosition = isCropped
    ? `${toPercent(x, left, visibleX)}% ${toPercent(y, top, visibleY)}%`
    : `${toPercent(x, 0, 1)}% ${toPercent(y, 0, 1)}%`

  return {url, width, height, format, objectPosition}
}
