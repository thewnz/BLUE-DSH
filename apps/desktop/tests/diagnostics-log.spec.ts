import { existsSync, readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createDiagnosticsLogger } from '../src/diagnostics-log.ts'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map(async (directory) => {
    await rm(directory, { recursive: true, force: true })
  }))
})

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-desktop-log-'))
  temporaryDirectories.push(directory)
  return directory
}

describe('desktop diagnostics log', () => {
  it('writes redacted UTF-8 diagnostics under the selected directory', async () => {
    const directory = await temporaryDirectory()
    const logger = createDiagnosticsLogger(directory)

    logger.write('host', 'api_key=sk-abcdefghijklmnop\nready')

    expect(logger.directory).toBe(directory)
    expect(readFileSync(logger.path, 'utf8')).toMatch(/\[host\] api_key=\[REDACTED\]\n  ready\n$/u)
  })

  it('retains one previous file when the active log exceeds its bound', async () => {
    const directory = await temporaryDirectory()
    const logger = createDiagnosticsLogger(directory, 80)
    logger.write('host', 'first record that fills the deliberately small test log')
    logger.write('desktop', 'second record starts a fresh active log')

    expect(existsSync(join(directory, 'desktop.previous.log'))).toBe(true)
    expect(readFileSync(logger.path, 'utf8')).toContain('second record')
  })

  it('rejects an invalid rotation bound', async () => {
    const directory = await temporaryDirectory()

    expect(() => createDiagnosticsLogger(directory, 0)).toThrow('positive safe integer')
  })
})
