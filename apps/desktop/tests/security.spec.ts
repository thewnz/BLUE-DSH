import { describe, expect, it } from 'vitest'
import { redactDiagnosticText, sanitizeHostEnvironment } from '../src/security.ts'

describe('desktop Host environment', () => {
  it('removes credentials and runtime injection while preserving ordinary developer settings', () => {
    expect(sanitizeHostEnvironment({
      APPDATA: 'C:\\Users\\tester\\AppData\\Roaming',
      CUSTOM_BUILD_FLAG: 'enabled',
      DEEPSEEK_API_KEY: 'secret-value',
      ELECTRON_RUN_AS_NODE: '1',
      GITHUB_TOKEN: 'secret-value',
      NODE_OPTIONS: '--require hostile.cjs',
      PATH: 'C:\\Windows\\System32',
      UNDEFINED_VALUE: undefined,
    })).toEqual({
      APPDATA: 'C:\\Users\\tester\\AppData\\Roaming',
      CUSTOM_BUILD_FLAG: 'enabled',
      PATH: 'C:\\Windows\\System32',
    })
  })

  it('does not mutate the ambient environment object', () => {
    const source = { PATH: 'safe', OPENAI_API_KEY: 'secret' }

    sanitizeHostEnvironment(source)

    expect(source).toEqual({ PATH: 'safe', OPENAI_API_KEY: 'secret' })
  })
})

describe('desktop diagnostics', () => {
  it('redacts common authorization and API credential forms', () => {
    const diagnostic = [
      'Authorization: Bearer abcdefghijklmnop',
      'api_key=sk-abcdefghijklmnop',
      'password: hunter2',
      'safe status line',
    ].join('\n')

    expect(redactDiagnosticText(diagnostic)).toBe([
      'Authorization: Bearer [REDACTED]',
      'api_key=[REDACTED]',
      'password: [REDACTED]',
      'safe status line',
    ].join('\n'))
  })
})
