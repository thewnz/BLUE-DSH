import { describe, expect, it } from 'vitest'
import { startupPageDataUrl } from '../src/startup-page.ts'

describe('desktop startup page', () => {
  it('is a script-free status surface with a restrictive content policy', () => {
    const dataUrl = startupPageDataUrl()
    const html = decodeURIComponent(dataUrl.slice(dataUrl.indexOf(',') + 1))

    expect(dataUrl).toMatch(/^data:text\/html;charset=utf-8,/u)
    expect(html).toContain('default-src \'none\'')
    expect(html).toContain('role="status"')
    expect(html).toContain('<title>DeepSeek Harness</title>')
    expect(html).toContain('DeepSeek Harness</div>')
    expect(html).not.toContain('DSH Safe Desktop')
    expect(html).toContain('Loopback only')
    expect(html).toContain('no Node.js setup')
    expect(html).not.toContain('<script')
  })
})
