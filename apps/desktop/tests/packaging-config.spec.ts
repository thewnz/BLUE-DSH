import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

interface DesktopPackage {
  readonly description: string
  readonly scripts: Readonly<Record<string, string>>
  readonly build: {
    readonly appId: string
    readonly artifactName: string
    readonly afterPack: string
    readonly electronDist: string
    readonly extraResources: readonly {
      readonly from: string
      readonly to: string
    }[]
    readonly mac: {
      readonly hardenedRuntime: boolean
      readonly icon: string
      readonly notarize: boolean
    }
    readonly win: {
      readonly icon: string
      readonly requestedExecutionLevel: string
      readonly target: readonly {
        readonly target: string
        readonly arch: readonly string[]
      }[]
    }
    readonly nsis: {
      readonly allowToChangeInstallationDirectory: boolean
      readonly createDesktopShortcut: string
      readonly createStartMenuShortcut: boolean
      readonly deleteAppDataOnUninstall: boolean
      readonly oneClick: boolean
      readonly perMachine: boolean
      readonly shortcutName: string
      readonly uninstallDisplayName: string
      readonly useZip: boolean
    }
    readonly productName: string
  }
}

interface RootPackage {
  readonly scripts: Readonly<Record<string, string>>
}

const desktopRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repositoryRoot = resolve(desktopRoot, '../..')
const workspaceConfiguration = readFileSync(resolve(repositoryRoot, 'pnpm-workspace.yaml'), 'utf8')
const builderPatch = readFileSync(resolve(repositoryRoot, 'patches/app-builder-lib@26.15.3.patch'), 'utf8')
const stageRuntime = readFileSync(resolve(desktopRoot, 'scripts/stage-runtime.ts'), 'utf8')
const desktopPackage = JSON.parse(
  readFileSync(resolve(desktopRoot, 'package.json'), 'utf8'),
) as DesktopPackage
const rootPackage = JSON.parse(
  readFileSync(resolve(repositoryRoot, 'package.json'), 'utf8'),
) as RootPackage

describe('desktop packaging configuration', () => {
  it('keeps the visible product identity as DeepSeek Harness while disclosing community status', () => {
    expect(desktopPackage.description).toContain('Unofficial community')
    expect(desktopPackage.build).toMatchObject({
      appId: 'community.deepseek.harness.desktop',
      productName: 'DeepSeek Harness',
      artifactName: 'DeepSeek-Harness-${version}-${arch}.${ext}',
    })
    expect(desktopPackage.build.nsis).toMatchObject({
      shortcutName: 'DeepSeek Harness',
      uninstallDisplayName: 'DeepSeek Harness',
    })
  })

  it('packages the installed Electron distribution', () => {
    expect(desktopPackage.build.electronDist).toBe('node_modules/electron/dist')
    expect(workspaceConfiguration).toContain("'app-builder-lib@26.15.3>@electron/get': '3.1.0'")
  })

  it('maps the staged Host node_modules directory as the copy root', () => {
    expect(desktopPackage.build.extraResources).toEqual(expect.arrayContaining([
      { from: 'runtime-host/package.json', to: 'host/package.json' },
      { from: 'runtime-host/node_modules', to: 'host/node_modules' },
    ]))
    expect(desktopPackage.build.afterPack).toBe('./scripts/verify-packaged-runtime.ts')
    expect(stageRuntime).toContain("'--config.allow-unused-patches=true'")
  })

  it('unlocks the temporary signing Keychain with its own password', () => {
    expect(workspaceConfiguration).toContain(
      'app-builder-lib@26.15.3: patches/app-builder-lib@26.15.3.patch',
    )
    expect(builderPatch).toContain('cscPasswords, keychainPassword')
    expect(builderPatch).toContain('"-k", keychainPassword, keychainFile')
  })

  it('keeps the supplied image byte-for-byte and shares it across macOS and Windows', () => {
    const icon = readFileSync(resolve(desktopRoot, 'build/icon.png'))

    expect(createHash('sha256').update(icon).digest('hex'))
      .toBe('e9fa2ac692491c051536fb5d322e7eefe874d3977892e82852295d137bf27d91')
    expect(desktopPackage.build.mac.icon).toBe('build/icon.png')
    expect(desktopPackage.build.win.icon).toBe('build/icon.png')
  })

  it('builds and stages the complete workspace before local packaging', () => {
    for (const name of ['package', 'dist']) {
      expect(desktopPackage.scripts[name]).toContain('pnpm --workspace-root run build')
      expect(desktopPackage.scripts[name]).toContain('scripts/stage-runtime.ts')
    }
    expect(desktopPackage.scripts.package).toContain('electron-builder --dir')
    expect(desktopPackage.scripts.package).not.toContain('release-preflight.ts')
  })

  it('makes the macOS DMG path signed, hardened, and notarized', () => {
    const command = desktopPackage.scripts['dist:mac']

    expect(command).toBe('node --import tsx scripts/release-mac.ts')
    expect(desktopPackage.build.mac.hardenedRuntime).toBe(true)
    expect(desktopPackage.build.mac.notarize).toBe(true)
  })

  it('builds a per-user Windows x64 NSIS installer with normal shortcuts', () => {
    expect(desktopPackage.scripts['dist:win']).toContain('electron-builder --win nsis --x64')
    expect(desktopPackage.build.win).toMatchObject({
      requestedExecutionLevel: 'asInvoker',
      target: [{ target: 'nsis', arch: ['x64'] }],
    })
    expect(desktopPackage.build.nsis).toMatchObject({
      oneClick: false,
      perMachine: false,
      allowToChangeInstallationDirectory: true,
      createDesktopShortcut: 'always',
      createStartMenuShortcut: true,
      shortcutName: 'DeepSeek Harness',
      useZip: true,
      deleteAppDataOnUninstall: false,
    })
  })

  it('exposes generic and platform release commands at the repository root', () => {
    expect(rootPackage.scripts['dist:desktop'])
      .toBe('pnpm --filter @deepseek-ai/dsh-desktop run dist')
    expect(rootPackage.scripts['dist:mac:desktop'])
      .toBe('pnpm --filter @deepseek-ai/dsh-desktop run dist:mac')
    expect(rootPackage.scripts['dist:win:desktop'])
      .toBe('pnpm --filter @deepseek-ai/dsh-desktop run dist:win')
  })
})
