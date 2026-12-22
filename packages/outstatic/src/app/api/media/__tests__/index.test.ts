/** @jest-environment node */
import type { Request } from '@/app/api/index'

const mockGetLoginSession = jest.fn()
const mockConfig: { OUTSTATIC_API_KEY?: string; OUTSTATIC_API_URL: string } = {
  OUTSTATIC_API_URL: 'https://api.outstatic.test'
}

jest.mock('@/utils/auth/auth', () => ({
  getLoginSession: mockGetLoginSession
}))
jest.mock('@/utils/constants', () => mockConfig)

const originalEnv = process.env
const originalFetch = global.fetch
const mockFetch = jest.fn()

const getMedia = async (path: string) => {
  const { default: GET } = await import('../index')
  const nextUrl = new URL(`https://blog.test/api/outstatic/media/${path}`)
  return GET({ nextUrl, headers: new Headers() } as unknown as Request)
}

const logInWith = (provider: 'github' | 'magic-link') =>
  mockGetLoginSession.mockResolvedValue({ provider, access_token: 'token' })

describe('/api/outstatic/media', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = mockFetch
    mockFetch.mockImplementation(async () => new Response('file body'))
    mockConfig.OUTSTATIC_API_KEY = undefined
    process.env = {
      ...originalEnv,
      OST_REPO_OWNER: 'acme',
      OST_REPO_SLUG: 'blog',
      VERCEL_GIT_REPO_OWNER: undefined,
      VERCEL_GIT_REPO_SLUG: undefined
    }
    logInWith('github')
  })

  afterAll(() => {
    process.env = originalEnv
    global.fetch = originalFetch
  })

  describe.each(['github', 'magic-link'] as const)('%s session', (provider) => {
    beforeEach(() => logInWith(provider))

    it.each([
      ['photo.PNG', 'image/png'],
      ['logo.svg', 'image/svg+xml'],
      ['clip.mp4', 'video/mp4']
    ])('serves %s inline as %s in a sandbox', async (file, type) => {
      const response = await getMedia(`acme/blog/main/images/${file}`)

      expect(response.status).toBe(200)
      expect(await response.text()).toBe('file body')
      expect(response.headers.get('Content-Type')).toBe(type)
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
      expect(response.headers.get('Content-Security-Policy')).toBe(
        "default-src 'none'; style-src 'unsafe-inline'; sandbox"
      )
      expect(response.headers.has('Content-Disposition')).toBe(false)
    })

    it.each(['page.html', 'page.xhtml', 'feed.xml', 'page', 'x.png.html'])(
      'downloads %s even when upstream labels it as HTML',
      async (file) => {
        mockFetch.mockResolvedValue(
          new Response('<script>1</script>', {
            headers: { 'Content-Type': 'text/html' }
          })
        )

        const response = await getMedia(`acme/blog/main/${file}`)

        expect(response.headers.get('Content-Type')).toBe(
          'application/octet-stream'
        )
        expect(response.headers.get('Content-Disposition')).toBe('attachment')
        expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
      }
    )

    it.each([
      '',
      'acme/blog/..%2f..%2fevil/repo/main/x.png',
      'acme/blog/main/..%5cx.png',
      'acme//blog/x.png',
      'acme/blog/main/%zz.png'
    ])('rejects the invalid path "%s"', async (path) => {
      const response = await getMedia(path)

      expect(response.status).toBe(400)
      expect(mockFetch).not.toHaveBeenCalled()
    })
  })

  it('serves files from a media source at the repository root', async () => {
    const response = await getMedia('acme/blog/main//logo.svg')

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('image/svg+xml')
  })

  it('rejects other repositories without sending the token', async () => {
    const response = await getMedia('evil/repo/main/logo.svg')

    expect(response.status).toBe(403)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('matches the configured repository regardless of case', async () => {
    expect((await getMedia('Acme/Blog/main/logo.svg')).status).toBe(200)
  })

  it('rejects every repository when no owner is configured', async () => {
    delete process.env.OST_REPO_OWNER

    expect((await getMedia('someone/blog/main/logo.svg')).status).toBe(403)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it("falls back to Vercel's repository owner", async () => {
    delete process.env.OST_REPO_OWNER
    process.env.VERCEL_GIT_REPO_OWNER = 'acme'

    expect((await getMedia('acme/blog/main/logo.svg')).status).toBe(200)
    expect((await getMedia('someone/blog/main/logo.svg')).status).toBe(403)
  })

  it('does not check env vars when an API key selects the project', async () => {
    mockConfig.OUTSTATIC_API_KEY = 'key'

    expect((await getMedia('other/project/main/logo.svg')).status).toBe(200)
  })

  it('rejects requests without a session', async () => {
    mockGetLoginSession.mockResolvedValue(null)

    expect((await getMedia('acme/blog/main/logo.svg')).status).toBe(401)
    expect(mockFetch).not.toHaveBeenCalled()
  })
})
