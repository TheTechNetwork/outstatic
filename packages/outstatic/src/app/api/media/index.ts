import { getLoginSession } from '@/utils/auth/auth'
import { getConfiguredRepository } from '@/utils/auth/github'
import type { Request } from '@/app/api/index'
import { OUTSTATIC_API_KEY, OUTSTATIC_API_URL } from '@/utils/constants'
import { getMediaHeaders, parseMediaPath } from './media-response'

/**
 * Without an API key the media route serves only the configured repository. With
 * one the repository comes from the project, and the proxy checks it.
 */
function isConfiguredRepository([owner, slug]: string[]): boolean {
  if (OUTSTATIC_API_KEY) return true

  const repository = getConfiguredRepository()

  return (
    !!repository.owner &&
    !!repository.slug &&
    owner?.toLowerCase() === repository.owner.toLowerCase() &&
    slug?.toLowerCase() === repository.slug.toLowerCase()
  )
}

export default async function GET(req: Request): Promise<Response> {
  const session = await getLoginSession()
  const segments = parseMediaPath(req.nextUrl.pathname)

  if (!segments) {
    return new Response('Invalid media path', { status: 400 })
  }

  const mediaPath = segments.join('/')

  if (session?.provider !== 'github') {
    // Proxy mode: forward request to the main app's API with authentication
    if (!session?.access_token) {
      return new Response('Unauthorized', { status: 401 })
    }

    // Just pass the media path - the API will lookup the project from repo owner/slug
    const proxyUrl = `${OUTSTATIC_API_URL}/outstatic/media/${mediaPath}`

    try {
      const response = await fetch(proxyUrl, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          Referer: req.headers.get('referer') || req.nextUrl.href
        }
      })

      if (response.status === 200 && response.body) {
        return new Response(await response.arrayBuffer(), {
          status: 200,
          headers: getMediaHeaders(segments)
        })
      }

      return new Response(response.statusText, {
        status: response.status
      })
    } catch (error) {
      console.error('Error proxying media request:', error)
      return new Response('Failed to fetch media', { status: 500 })
    }
  }

  // Legacy mode: fetch directly from GitHub using user's access token
  if (session?.access_token) {
    if (!isConfiguredRepository(segments)) {
      return new Response('Forbidden', { status: 403 })
    }

    const mediaUrl = `https://raw.githubusercontent.com/${mediaPath}`

    const response = await fetch(mediaUrl, {
      headers: {
        authorization: `token ${session.access_token}`
      }
    })
    if (response.status === 200 && response.body) {
      return new Response(await response.arrayBuffer(), {
        status: 200,
        headers: getMediaHeaders(segments)
      })
    }
    return new Response(response.statusText, {
      status: response.status
    })
  } else {
    return new Response('Unauthorized', {
      status: 401
    })
  }
}
