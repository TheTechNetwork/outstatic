/** @jest-environment node */
import { checkCollaborator, getConfiguredRepository } from '../github'

const originalEnv = process.env
const originalFetch = global.fetch
const mockFetch = jest.fn()

describe('checkCollaborator', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = mockFetch
  })

  afterAll(() => {
    global.fetch = originalFetch
  })

  it.each([
    ['owner', '', 'blog', 'gh-user'],
    ['slug', 'acme', '', 'gh-user'],
    ['user name', 'acme', 'blog', '']
  ])(
    'refuses without calling GitHub when the %s is missing',
    async (_, owner, slug, user) => {
      expect(await checkCollaborator('token', user, owner, slug)).toBe(false)
      expect(mockFetch).not.toHaveBeenCalled()
    }
  )

  it.each([
    [204, true],
    [404, false],
    [403, false]
  ])('treats a %s from GitHub as collaborator: %s', async (status, result) => {
    mockFetch.mockResolvedValue(new Response(null, { status }))

    expect(await checkCollaborator('token', 'gh-user', 'acme', 'blog')).toBe(
      result
    )
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.github.com/repos/acme/blog/collaborators/gh-user',
      { headers: { Authorization: 'token token' } }
    )
  })

  it('encodes each part of the GitHub URL', async () => {
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }))

    await checkCollaborator('token', 'a/../b', 'acme', 'blog?x')

    expect(mockFetch.mock.calls[0][0]).toBe(
      'https://api.github.com/repos/acme/blog%3Fx/collaborators/a%2F..%2Fb'
    )
  })
})

describe('getConfiguredRepository', () => {
  afterEach(() => {
    process.env = originalEnv
  })

  it('prefers the Outstatic variables', () => {
    process.env = {
      ...originalEnv,
      OST_REPO_OWNER: 'acme',
      OST_REPO_SLUG: 'blog',
      VERCEL_GIT_REPO_OWNER: 'vercel-owner',
      VERCEL_GIT_REPO_SLUG: 'vercel-slug'
    }

    expect(getConfiguredRepository()).toEqual({ owner: 'acme', slug: 'blog' })
  })

  it("falls back to Vercel's git variables", () => {
    process.env = {
      ...originalEnv,
      OST_REPO_OWNER: undefined,
      OST_REPO_SLUG: undefined,
      VERCEL_GIT_REPO_OWNER: 'vercel-owner',
      VERCEL_GIT_REPO_SLUG: 'vercel-slug'
    }

    expect(getConfiguredRepository()).toEqual({
      owner: 'vercel-owner',
      slug: 'vercel-slug'
    })
  })

  it('returns empty values when nothing is set', () => {
    process.env = {
      ...originalEnv,
      OST_REPO_OWNER: undefined,
      OST_REPO_SLUG: undefined,
      VERCEL_GIT_REPO_OWNER: undefined,
      VERCEL_GIT_REPO_SLUG: undefined
    }

    expect(getConfiguredRepository()).toEqual({ owner: '', slug: '' })
  })
})
