import { getFileExtension } from '@/utils/media-config'

const INLINE_CONTENT_TYPES = new Map([
  ['avif', 'image/avif'],
  ['bmp', 'image/bmp'],
  ['gif', 'image/gif'],
  ['heic', 'image/heic'],
  ['heif', 'image/heif'],
  ['ico', 'image/x-icon'],
  ['jpeg', 'image/jpeg'],
  ['jpg', 'image/jpeg'],
  ['png', 'image/png'],
  ['svg', 'image/svg+xml'],
  ['tif', 'image/tiff'],
  ['tiff', 'image/tiff'],
  ['webp', 'image/webp'],
  ['avi', 'video/x-msvideo'],
  ['m4v', 'video/x-m4v'],
  ['mov', 'video/quicktime'],
  ['mp4', 'video/mp4'],
  ['webm', 'video/webm'],
  ['flac', 'audio/flac'],
  ['m4a', 'audio/mp4'],
  ['mp3', 'audio/mpeg'],
  ['ogg', 'audio/ogg'],
  ['wav', 'audio/wav']
])

/**
 * Returns the media path split into segments, or null when a segment could
 * resolve to a different repository or file once the path is decoded.
 */
export function parseMediaPath(pathname: string): string[] | null {
  const pathParts = pathname.split('/')
  const mediaIndex = pathParts.indexOf('media')
  if (mediaIndex === -1) return null

  const segments = pathParts.slice(mediaIndex + 1)
  const [owner, repo] = segments
  const isSafe = segments.every((segment) => {
    try {
      const decoded = decodeURIComponent(segment)
      return decoded !== '.' && decoded !== '..' && !/[\\/]/.test(decoded)
    } catch {
      return false
    }
  })

  return owner && repo && isSafe ? segments : null
}

/**
 * Repository files are untrusted and share an origin with the dashboard. The
 * content type comes from the file extension instead of being sniffed, and the
 * sandbox stops SVGs from running scripts when opened directly.
 */
export function getMediaHeaders(segments: string[]): Record<string, string> {
  const filename = decodeURIComponent(segments.at(-1) ?? '')
  const inlineType = INLINE_CONTENT_TYPES.get(getFileExtension(filename))

  return {
    'Cache-Control': 'max-age=300',
    'Content-Type': inlineType ?? 'application/octet-stream',
    'Content-Security-Policy':
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    ...(inlineType ? {} : { 'Content-Disposition': 'attachment' })
  }
}
