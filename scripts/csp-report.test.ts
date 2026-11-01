import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { NextRequest } from 'next/server'
import { POST } from '../src/app/api/csp-report/route'

const post = (body: string) =>
  POST(
    new Request('https://sportystocks.com/api/csp-report', {
      method: 'POST',
      body,
    }) as unknown as NextRequest
  )

test('CSP reports in both formats log one line each, without query strings', async () => {
  const lines: string[] = []
  const warn = console.warn
  console.warn = (...args: unknown[]) => void lines.push(args.join(' '))
  try {
    const legacy = await post(
      JSON.stringify({
        'csp-report': {
          'document-uri': 'https://sportystocks.com/odds/hockey?token=secret',
          'violated-directive': 'script-src',
          'blocked-uri': 'https://evil.example/x.js?k=v',
        },
      })
    )
    const batch = await post(
      JSON.stringify([
        {
          type: 'csp-violation',
          body: {
            documentURL: 'https://sportystocks.com/draft',
            effectiveDirective: 'connect-src',
            blockedURL: 'https://other.example/api',
          },
        },
      ])
    )
    assert.equal(legacy.status, 204)
    assert.equal(batch.status, 204)
  } finally {
    console.warn = warn
  }
  assert.deepEqual(lines, [
    '[CSP] script-src https://evil.example/x.js on https://sportystocks.com/odds/hockey',
    '[CSP] connect-src https://other.example/api on https://sportystocks.com/draft',
  ])
  assert.ok(!lines.join().includes('secret'))
})

test('junk and oversized bodies are refused', async () => {
  assert.equal((await post('not json')).status, 400)
  assert.equal((await post('x'.repeat(20_000))).status, 413)
})
