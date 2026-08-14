/** Electron application shell for the loopback DeepSeek Harness Web Host. */

import { existsSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  app,
  BrowserWindow,
  dialog,
  Menu,
  nativeImage,
  session,
  shell,
  Tray,
  type Event,
  type MenuItemConstructorOptions,
} from 'electron'
import { createDiagnosticsLogger, type DiagnosticsLogger } from './diagnostics-log.ts'
import { createHostSupervisor, spawnDshWeb, type HostSupervisor } from './host-supervisor.ts'
import { classifyNavigation } from './navigation-policy.ts'
import { clearRecoveryArguments, nextRecoveryArguments } from './recovery.ts'
import { redactDiagnosticText, sanitizeHostEnvironment } from './security.ts'
import { startupPageDataUrl } from './startup-page.ts'
import { createDesktopLifecycle, type DesktopLifecycle } from './window-lifecycle.ts'

const APP_NAME = 'DSH Safe Desktop'
const WINDOW_WIDTH = 1440
const WINDOW_HEIGHT = 920
const MAX_AUTOMATIC_RECOVERY_ATTEMPTS = 3
const DESKTOP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REPOSITORY_ROOT = resolve(DESKTOP_DIR, '../..')

let mainWindow: BrowserWindow | undefined
let tray: Tray | undefined
let host: HostSupervisor | undefined
let lifecycle: DesktopLifecycle | undefined
let hostOrigin: string | undefined
let bootQuitPromise: Promise<void> | undefined
let quitReleased = false
let diagnostics: DiagnosticsLogger | undefined
let desktopStatus: 'connected' | 'recovering' | 'starting' | 'stopping' = 'starting'

/** Resolve artifacts from the checkout in development and resourcesPath when packaged. */
function hostPaths(): { nodeExecutable: string; cliEntry: string; cwd: string; electronRunAsNode: boolean } {
  if (!app.isPackaged) {
    return {
      nodeExecutable: process.env.DSH_DESKTOP_NODE_EXECUTABLE ?? 'node',
      cliEntry: join(REPOSITORY_ROOT, 'apps/cli/lib/bin.js'),
      cwd: process.cwd(),
      electronRunAsNode: false,
    }
  }
  return {
    nodeExecutable: process.execPath,
    cliEntry: join(process.resourcesPath, 'host/node_modules/@deepseek-ai/dsh/lib/bin.js'),
    cwd: app.getPath('home'),
    electronRunAsNode: true,
  }
}

function assertHostArtifacts(paths: ReturnType<typeof hostPaths>): void {
  if (isAbsolute(paths.nodeExecutable) && !existsSync(paths.nodeExecutable)) {
    throw new Error(`desktop Node runtime is missing: ${paths.nodeExecutable}`)
  }
  if (!existsSync(paths.cliEntry)) {
    throw new Error(`desktop Host entry is missing: ${paths.cliEntry}; run pnpm run build first`)
  }
}

/** Load the app-local tray template, with an empty fallback for incomplete staging. */
function trayImage(): Electron.NativeImage {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'desktop-resources/trayTemplate.png')]
    : [join(DESKTOP_DIR, 'resources/trayTemplate.png')]
  const path = candidates.find(candidate => existsSync(candidate))
  const image = path === undefined ? nativeImage.createEmpty() : nativeImage.createFromPath(path)
  if (process.platform === 'darwin') image.setTemplateImage(true)
  return image
}

/** Install navigation and permission policy before the first renderer loads. */
function hardenSession(): void {
  const desktopSession = session.defaultSession
  desktopSession.setPermissionCheckHandler(() => false)
  desktopSession.setPermissionRequestHandler((_webContents, _permission, callback) => { callback(false) })
}

async function createMainWindow(): Promise<BrowserWindow> {
  const window = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    frame: process.platform === 'win32',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    ...(process.platform === 'darwin' ? {} : {
      titleBarOverlay: {
        color: '#00000000',
        symbolColor: '#7f858f',
        height: 44,
      },
    }),
    ...(process.platform === 'darwin' ? {
      trafficLightPosition: { x: 16, y: 18 },
      vibrancy: 'sidebar' as const,
      visualEffectState: 'followWindow' as const,
    } : {}),
    ...(process.platform === 'win32' ? {
      backgroundMaterial: 'acrylic' as const,
      hasShadow: true,
      roundedCorners: true,
      thickFrame: true,
    } : {
      transparent: true,
      backgroundColor: '#00000000',
    }),
    title: APP_NAME,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      allowRunningInsecureContent: false,
      navigateOnDragDrop: false,
      spellcheck: false,
    },
  })
  mainWindow = window
  window.on('close', (event) => { lifecycle?.onWindowClose(event) })
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = undefined
  })
  window.on('page-title-updated', (event) => {
    event.preventDefault()
    window.setTitle(APP_NAME)
  })
  const handleNavigation = (event: Event, url: string): void => {
    const origin = hostOrigin
    const decision = origin === undefined ? 'deny' : classifyNavigation(url, origin)
    if (decision === 'allow-host') return
    event.preventDefault()
    if (decision === 'open-external') void shell.openExternal(url)
  }
  window.webContents.on('will-navigate', handleNavigation)
  window.webContents.on('will-redirect', handleNavigation)
  window.webContents.on('will-attach-webview', (event) => { event.preventDefault() })
  window.webContents.setWindowOpenHandler(({ url }) => {
    const origin = hostOrigin
    if (origin !== undefined && classifyNavigation(url, origin) === 'open-external') {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })
  if (hostOrigin === undefined) {
    await window.loadURL(startupPageDataUrl())
  } else {
    await loadHostRenderer(window)
  }
  if (!lifecycle?.isQuitting) window.show()
  return window
}

async function loadHostRenderer(window: BrowserWindow): Promise<void> {
  const origin = hostOrigin
  if (origin === undefined) throw new Error('desktop Host is not ready')
  const rendererUrl = new URL(origin)
  rendererUrl.searchParams.set('dsh-desktop-platform', process.platform)
  await window.loadURL(rendererUrl.href)
}

function updateTrayMenu(): void {
  if (tray === undefined) return
  const statusLabels = {
    connected: 'Status: Agent connected',
    recovering: 'Status: Recovering Agent',
    starting: 'Status: Starting Agent',
    stopping: 'Status: Stopping',
  } as const
  const template: MenuItemConstructorOptions[] = [
    { label: statusLabels[desktopStatus], enabled: false },
    { type: 'separator' },
    { label: 'Open main window', click: () => { void lifecycle?.showWindow() } },
    {
      label: 'Open diagnostics folder',
      enabled: diagnostics !== undefined,
      click: () => {
        if (diagnostics !== undefined) void shell.openPath(diagnostics.directory)
      },
    },
    { label: 'Restart Agent', click: restartApplication },
    { type: 'separator' },
    { label: 'Exit', click: () => { void requestAppQuit() } },
  ]
  tray.setToolTip(`${APP_NAME} — ${statusLabels[desktopStatus].slice(8)}`)
  tray.setContextMenu(Menu.buildFromTemplate(template))
}

function setDesktopStatus(status: typeof desktopStatus): void {
  desktopStatus = status
  updateTrayMenu()
}

function createTray(): void {
  tray = new Tray(trayImage())
  updateTrayMenu()
  tray.on('click', () => { void lifecycle?.showWindow() })
}

function restartApplication(): void {
  if (bootQuitPromise !== undefined) return
  diagnostics?.write('desktop', 'User requested an application restart')
  app.relaunch({ args: clearRecoveryArguments(process.argv.slice(1)) })
  void requestAppQuit()
}

function releaseAppQuit(): void {
  quitReleased = true
  diagnostics?.write('desktop', 'Application lifecycle reached quiescence')
  tray?.destroy()
  tray = undefined
  app.quit()
}

/** Join explicit quit requests even while the Host or window is still starting. */
function requestAppQuit(): Promise<void> {
  setDesktopStatus('stopping')
  if (lifecycle !== undefined) return lifecycle.requestQuit()
  bootQuitPromise ??= (host?.shutdown() ?? Promise.resolve()).catch((error: unknown) => {
    console.error('desktop shutdown failed:', error)
    diagnostics?.write('desktop', `Shutdown failed: ${String(error)}`)
  }).then(() => {
    releaseAppQuit()
  })
  return bootQuitPromise
}

async function handleUnexpectedHostExit(detail: { code: number | null; signal: NodeJS.Signals | null }): Promise<void> {
  if (bootQuitPromise !== undefined) return
  setDesktopStatus('recovering')
  const message = `Host exited unexpectedly (code ${String(detail.code)}, signal ${String(detail.signal)})`
  diagnostics?.write('host', message)
  const recoveryArguments = nextRecoveryArguments(
    process.argv.slice(1),
    MAX_AUTOMATIC_RECOVERY_ATTEMPTS,
  )
  if (recoveryArguments !== undefined) {
    app.relaunch({ args: recoveryArguments })
    await requestAppQuit()
    return
  }
  const result = await dialog.showMessageBox({
    type: 'error',
    title: `${APP_NAME} recovery paused`,
    message: 'The local Agent stopped repeatedly.',
    detail: 'Automatic recovery reached its limit. Review the diagnostics, then restart or exit.',
    buttons: ['Restart', 'Exit'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  })
  if (result.response === 0) {
    app.relaunch({ args: clearRecoveryArguments(process.argv.slice(1)) })
  }
  await requestAppQuit()
}

async function boot(): Promise<void> {
  if (bootQuitPromise !== undefined) return
  diagnostics ??= createDiagnosticsLogger(app.getPath('logs'))
  diagnostics.write('desktop', `Starting ${APP_NAME} ${app.getVersion()}`)
  setDesktopStatus('starting')
  const paths = hostPaths()
  assertHostArtifacts(paths)
  hardenSession()
  lifecycle = createDesktopLifecycle({
    getWindow: () => mainWindow,
    createWindow: createMainWindow,
    disposeHost: async () => { await host?.shutdown() },
    quit: releaseAppQuit,
    reportError: (error) => {
      console.error('desktop shutdown failed:', error)
      diagnostics?.write('desktop', `Shutdown failed: ${String(error)}`)
    },
  })
  createTray()
  await lifecycle.showWindow()
  host = createHostSupervisor({
    spawnHost: () => spawnDshWeb({
      ...paths,
      env: {
        ...sanitizeHostEnvironment(process.env),
        DSH_DESKTOP: '1',
      },
    }),
    log: (chunk) => {
      process.stderr.write(chunk)
      diagnostics?.write('host', chunk)
    },
    onUnexpectedExit: ({ code, signal }) => {
      void handleUnexpectedHostExit({ code, signal })
    },
  })
  hostOrigin = await host.start()
  diagnostics.write('host', `Ready at ${hostOrigin}`)
  setDesktopStatus('connected')
  if (mainWindow !== undefined && !mainWindow.isDestroyed()) {
    await loadHostRenderer(mainWindow)
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => { void lifecycle?.showWindow() })
  app.on('activate', () => { void lifecycle?.showWindow() })
  app.on('window-all-closed', () => {
    // Tray and Host own application lifetime on every platform.
  })
  app.on('before-quit', (event: Event) => {
    if (quitReleased) return
    event.preventDefault()
    void requestAppQuit()
  })
  app.whenReady().then(boot).catch(async (error: unknown) => {
    const message = redactDiagnosticText(error instanceof Error ? error.message : String(error))
    console.error('desktop startup failed:', message)
    diagnostics?.write('desktop', `Startup failed: ${message}`)
    if (bootQuitPromise === undefined) {
      const result = await dialog.showMessageBox({
        type: 'error',
        title: `${APP_NAME} failed to start`,
        message: 'The local Agent could not start.',
        detail: message,
        buttons: ['Retry', 'Exit'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      })
      if (result.response === 0) {
        app.relaunch({ args: clearRecoveryArguments(process.argv.slice(1)) })
      }
    }
    await requestAppQuit()
  })
}
