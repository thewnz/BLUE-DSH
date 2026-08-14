import { describe, expect, it } from 'vitest'
import { packageManagerCommand } from '../scripts/package-manager-command.ts'

describe('desktop build package-manager command', () => {
  it('runs the pnpm JavaScript entry through Node on Windows', () => {
    expect(packageManagerCommand(
      'win32',
      'C:\\Program Files\\nodejs\\node.exe',
      'C:\\corepack\\pnpm.cjs',
      ['deploy', '--prod'],
    )).toEqual({
      command: 'C:\\Program Files\\nodejs\\node.exe',
      args: ['C:\\corepack\\pnpm.cjs', 'deploy', '--prod'],
    })
  })

  it('uses the native pnpm executable outside Windows', () => {
    expect(packageManagerCommand('linux', '/usr/bin/node', undefined, ['deploy']))
      .toEqual({ command: 'pnpm', args: ['deploy'] })
  })

  it('fails loudly when Windows packaging bypasses pnpm', () => {
    expect(() => packageManagerCommand('win32', 'node.exe', undefined, ['deploy']))
      .toThrow('must run through pnpm')
  })
})
