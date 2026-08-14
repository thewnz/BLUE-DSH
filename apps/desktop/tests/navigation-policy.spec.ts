import { describe, expect, it } from 'vitest'
import { classifyNavigation } from '../src/navigation-policy.ts'

const HOST_ORIGIN = 'http://127.0.0.1:43125'

describe('desktop navigation policy', () => {
  it('allows paths, queries, and fragments on the exact supervised Host origin', () => {
    expect(classifyNavigation(`${HOST_ORIGIN}/session?id=1#tool`, HOST_ORIGIN)).toBe('allow-host')
  })

  it('opens only credential-free HTTPS URLs externally', () => {
    expect(classifyNavigation('https://github.com/deepseek-ai/deepseek-harness', HOST_ORIGIN))
      .toBe('open-external')
  })

  it.each([
    'http://example.com/',
    'https://user:password@example.com/',
    'javascript:alert(1)',
    'file:///C:/Windows/System32/drivers/etc/hosts',
    'dsh-desktop://settings',
    'not a URL',
    'http://127.0.0.1:43126/',
    'http://127.0.0.1.example.com:43125/',
  ])('denies unsafe or non-origin navigation: %s', (url) => {
    expect(classifyNavigation(url, HOST_ORIGIN)).toBe('deny')
  })
})
