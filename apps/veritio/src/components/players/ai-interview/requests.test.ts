import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InterviewView } from '@/lib/ai-interview/types'
import { participantRequests, registrationProblem, testRequests, type InterviewRequests } from './requests'

const participant = participantRequests('code', 'token', {
  demographicData: null,
  preventionData: { cookieId: null, fingerprintHash: null, fingerprintConfidence: null },
})
const test = testRequests('study')

function serverSays(status: number, body: unknown) {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status }))
}

const problemWith = (requests: InterviewRequests) => requests.open().then(() => null, (error) => error.problem)

afterEach(() => vi.unstubAllGlobals())

describe('interview requests', () => {
  it('returns the interview', async () => {
    const view = { interviewId: 'one' } as InterviewView
    serverSays(201, { data: view })
    expect(await participant.open()).toEqual(view)
  })

  it('tells an interview that is gone from a server that is just restarting', async () => {
    serverSays(404, { error: 'Interview not found', code: 'not_found' })
    expect(await problemWith(participant)).toBe('gone')
    serverSays(404, { error: { code: 'NOT_FOUND', message: 'Not Found' } })
    expect(await problemWith(participant)).toBe('unreachable')
    expect(await problemWith(test)).toBe('unreachable')
  })

  it.each([
    [401, 'no_session', 'gone'],
    [403, 'not_available', 'closed'],
    [409, 'not_ready', 'closed'],
    [429, 'too_many', 'too_many'],
    [503, 'not_saved', 'unreachable'],
  ])('tells participants what %i %s means', async (status, code, problem) => {
    serverSays(status, { error: 'x', code })
    expect(await problemWith(participant)).toBe(problem)
  })

  it.each([
    [401, undefined, 'signed_out'],
    [403, undefined, 'no_access'],
    [403, 'not_available', 'not_allowed'],
    [404, 'not_found', 'no_access'],
    [409, 'not_ready', 'unfinished_guide'],
    [429, 'too_many', 'too_many'],
  ])('tells the team what %i %s means', async (status, code, problem) => {
    serverSays(status, { error: 'x', code })
    expect(await problemWith(test)).toBe(problem)
  })

  it('knows a missing connection from a server that takes too long', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    expect(await problemWith(participant)).toBe('unreachable')
    vi.stubGlobal('fetch', () => Promise.reject(new DOMException('', 'TimeoutError')))
    expect(await problemWith(participant)).toBe('slow')
    vi.stubGlobal('navigator', { onLine: false })
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    expect(await problemWith(participant)).toBe('offline')
  })
})

describe('registering a participant', () => {
  it('only calls the study closed when the server says so', () => {
    expect([401, 403, 404, 429, 500, 0].map(registrationProblem)).toEqual(['gone', 'closed', 'unreachable', 'too_many', 'unreachable', 'unreachable'])
  })
})
