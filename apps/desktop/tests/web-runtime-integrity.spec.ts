import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { verifyWebRuntime } from '../scripts/web-runtime-integrity.ts'

const temporaryRoots: string[] = []

async function fixture(): Promise<{ packaged: string; source: string }> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-web-runtime-'))
  temporaryRoots.push(root)
  const source = join(root, 'source')
  const packaged = join(root, 'packaged')
  await mkdir(join(source, 'assets'), { recursive: true })
  await mkdir(join(packaged, 'assets'), { recursive: true })
  await writeFile(join(source, 'index.html'), '<main>DeepSeek Harness</main>')
  await writeFile(join(packaged, 'index.html'), '<main>DeepSeek Harness</main>')
  await writeFile(join(source, 'assets/app.js'), 'export const ready = true')
  await writeFile(join(packaged, 'assets/app.js'), 'export const ready = true')
  return { packaged, source }
}

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map(path => rm(path, { force: true, recursive: true })))
})

describe('desktop Web runtime integrity', () => {
  it('accepts an exact production mirror and ignores debug source maps', async () => {
    const { packaged, source } = await fixture()
    await writeFile(join(source, 'assets/app.js.map'), '{}')

    await expect(verifyWebRuntime(source, packaged)).resolves.toBe(2)
  })

  it('rejects a missing production asset', async () => {
    const { packaged, source } = await fixture()
    await writeFile(join(source, 'assets/theme.css'), 'body {}')

    await expect(verifyWebRuntime(source, packaged)).rejects.toThrow('theme.css')
  })

  it('rejects a production asset changed during packaging', async () => {
    const { packaged, source } = await fixture()
    await writeFile(join(packaged, 'assets/app.js'), 'export const ready = false')

    await expect(verifyWebRuntime(source, packaged)).rejects.toThrow('app.js')
  })
})
