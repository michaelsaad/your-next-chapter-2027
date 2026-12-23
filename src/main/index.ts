import { app, BrowserWindow, Menu, net, protocol, screen, session } from 'electron'
import { existsSync } from 'node:fs'
import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Db } from './db/database'
import { createRepositories } from './db/repositories'
import { registerIpc } from './ipc'
import { AppService } from './services/appService'
import { Cutout } from './services/cutout'
import { WhisperSpeech } from './services/speech'
import { importPhotoFolder } from './services/photoImport'

let speech: WhisperSpeech | null = null
let cutout: Cutout | null = null
const isDev = !app.isPackaged && Boolean(process.env.ELECTRON_RENDERER_URL)
const rendererDir = join(__dirname, '../renderer')
const ICON = join(__dirname, '../../resources/icon.ico')
const APP_ID = 'app.yournextchapter.desktop'

/** The taskbar takes its icon from the program file, which is plain Electron here, unless each window says otherwise. */
function brandWindow(win: BrowserWindow): void {
  if (process.platform !== 'win32') return
  win.setAppDetails({
    appId: APP_ID,
    appIconPath: ICON,
    appIconIndex: 0,
    relaunchCommand: app.isPackaged ? `"${process.execPath}"` : `"${process.execPath}" "${app.getAppPath()}"`,
    relaunchDisplayName: 'Your Next Chapter 2027'
  })
}

// Production renderer is served from app://bundle so fetch() works for fonts/images (needed by PNG export).
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
])

// Run from source, the data can live next to the app in the git-ignored private/data. Windows gives programs started
// from inside some other apps their own copy of AppData, and the names would seem to vanish.
const localData = join(__dirname, '../../private/data')
if (!app.isPackaged && !app.commandLine.hasSwitch('user-data-dir') && existsSync(localData)) app.setPath('userData', localData)

let mainWindow: BrowserWindow | null = null
let wallWindow: BrowserWindow | null = null
/** An organiser closed the big screen on purpose: it stays away until they open it again. */
let wallPutAway = false
let quitting = false
let db: Db | null = null

const rendererUrl = (query = ''): string =>
  isDev ? `${process.env.ELECTRON_RENDERER_URL}${query}` : `app://bundle/index.html${query}`

/** The projector: the screen that is not built in, even when Windows made it the main one. */
const externalDisplay = (): Electron.Display | undefined => {
  const all = screen.getAllDisplays()
  if (all.length < 2) return undefined
  const primary = screen.getPrimaryDisplay()
  return (all.some((d) => d.internal) ? all.find((d) => !d.internal) : undefined) ?? all.find((d) => d.id !== primary.id)
}

/** With a projector connected, the participant's view fills the laptop's own screen. */
function useLaptopScreen(win: BrowserWindow): void {
  const projector = externalDisplay()
  const laptop = screen.getAllDisplays().find((d) => d.id !== projector?.id)
  if (!projector || !laptop) return
  if (screen.getDisplayMatching(win.getBounds()).id !== laptop.id) {
    win.unmaximize()
    win.setBounds(laptop.workArea)
  }
  win.maximize()
}

/** Covers the projector edge to edge, also after its resolution or scaling changed. */
function coverProjector(): void {
  const b = externalDisplay()?.bounds
  if (!b || !wallWindow || wallWindow.isDestroyed()) return
  const at = wallWindow.getBounds()
  if (wallWindow.isFullScreen() && at.x === b.x && at.y === b.y && at.width === b.width && at.height === b.height) return
  wallWindow.setFullScreen(false)
  wallWindow.setBounds(b)
  wallWindow.setFullScreen(true)
}

/** Small windows show the whole page scaled down. Zoom is shared by both windows, so the focused one decides. */
let savingCard = false
const refit = new Map<BrowserWindow, () => void>()
function fitZoom(win: BrowserWindow): void {
  const fit = (): void => {
    if (!win.isDestroyed() && !savingCard) win.webContents.setZoomFactor(Math.min(1, Math.max(0.4, win.getContentBounds().width / 1360)))
  }
  win.on('resize', fit)
  win.on('focus', fit)
  win.webContents.on('did-finish-load', fit)
  refit.set(win, fit)
  win.on('closed', () => refit.delete(win))
}
/** Real size while a card is saved as a picture, then back to what fits the window. */
function fullSize(on: boolean): void {
  savingCard = on
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (on) mainWindow.webContents.setZoomFactor(1)
  else refit.get(mainWindow)?.()
}

/** One screen only: half of it each, laptop view on the right and big screen on the left. */
function sideBySide(side: 'left' | 'right'): Electron.Rectangle {
  const a = screen.getPrimaryDisplay().workArea
  const width = Math.floor(a.width / 2)
  const height = Math.min(a.height, Math.round((width * 9) / 16) + 32)
  return { x: side === 'left' ? a.x : a.x + width, y: a.y + Math.round((a.height - height) / 2), width, height }
}

/** The big screen when it shares the laptop with the main window; null while a projector has it. */
const besideWall = (): BrowserWindow | null => (wallWindow && !wallWindow.isDestroyed() && !externalDisplay() ? wallWindow : null)

/** On one screen the two windows act as one: a single taskbar button minimises, restores and raises both. */
function keepTogether(win: BrowserWindow): void {
  win.on('minimize', () => besideWall()?.hide())
  // Windows does not report every way back from the taskbar as "restore", so each of them checks.
  const bringBack = (): void => {
    if (win.isDestroyed() || win.isMinimized() || wallPutAway) return
    const wall = besideWall()
    if (wall && !wall.isVisible()) wall.showInactive()
  }
  win.on('restore', () => {
    if (!wallPutAway && (!wallWindow || wallWindow.isDestroyed())) openWall()
    bringBack()
    win.focus()
  })
  win.on('show', bringBack)
  win.on('maximize', bringBack)
  win.on('focus', () => {
    bringBack()
    const wall = besideWall()
    if (!wall?.isVisible() || wall.isFullScreen() || win.isMaximized() || win.isFullScreen()) return
    wall.moveTop()
    win.moveTop()
  })
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 640,
    minHeight: 420,
    backgroundColor: '#0B1220',
    title: 'Your Next Chapter 2027',
    icon: ICON,
    show: false,
    autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false, contextIsolation: true }
  })
  brandWindow(win)
  fitZoom(win)
  keepTogether(win)
  win.once('ready-to-show', () => {
    useLaptopScreen(win)
    win.show()
    openWall()
    win.focus()
  })
  // Closing the laptop view closes the big screen with it.
  win.on('closed', () => app.quit())
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen())
  })
  void win.loadURL(rendererUrl())
  return win
}

/**
 * The public wall. With a projector connected it covers that screen edge to edge: no title bar, no taskbar, no cursor.
 * With one screen only the two views sit side by side, so it never hides the participant's laptop view.
 */
function openWall(): void {
  wallPutAway = false
  const primary = screen.getPrimaryDisplay()
  const external = externalDisplay()
  if (!external && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setFullScreen(false)
    mainWindow.unmaximize()
    mainWindow.setBounds(sideBySide('right'))
  }
  if (wallWindow && !wallWindow.isDestroyed()) {
    // Reopen if the projector was plugged in or out since.
    if (screen.getDisplayMatching(wallWindow.getBounds()).id === (external ?? primary).id) {
      if (external) coverProjector()
      else {
        wallWindow.setFullScreen(false)
        wallWindow.setBounds(sideBySide('left'))
      }
      wallWindow.show()
      return wallWindow.moveTop()
    }
    wallWindow.destroy()
  }
  const b = (external ?? primary).bounds
  const win = new BrowserWindow({
    ...(external ? b : sideBySide('left')),
    backgroundColor: '#0B1220',
    title: 'Your Next Chapter 2027 · شاشة العرض',
    icon: ICON,
    autoHideMenuBar: true,
    frame: false,
    skipTaskbar: true,
    fullscreen: Boolean(external),
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false, contextIsolation: true }
  })
  wallWindow = win
  brandWindow(win)
  win.on('page-title-updated', (e) => e.preventDefault())
  win.on('focus', () => {
    if (besideWall() !== win || win.isFullScreen() || !mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return
    mainWindow.moveTop()
    win.moveTop()
  })
  // The whole window is its own title bar: drag it anywhere. A double click, or dropping it at the top edge, fills that screen.
  if (!external)
    win.on('maximize', () => {
      win.unmaximize()
      // The page's own full screen, so its button and double click also lead out of it.
      void win.webContents.executeJavaScript('document.documentElement.requestFullscreen()', true).catch(() => undefined)
    })
  if (!external) fitZoom(win)
  else win.once('ready-to-show', coverProjector)
  if (external) {
    win.setMenuBarVisibility(false)
    win.webContents.on('did-finish-load', () => win.webContents.insertCSS('*{cursor:none!important}'))
  }
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type !== 'keyDown') return
    if (input.key === 'F11' && !external) win.setFullScreen(!win.isFullScreen())
    // Esc only leaves full screen: closing the big screen by accident in the middle of the night is worse.
    if (input.key === 'Escape' && !external && win.isFullScreen()) win.setFullScreen(false)
  })
  // Alt+F4 must not take the big screen away in the middle of the night; it closes with the app or from its button.
  win.on('close', (e) => {
    if (!quitting) e.preventDefault()
  })
  win.webContents.on('render-process-gone', () => {
    if (!win.isDestroyed()) win.webContents.reload()
  })
  win.on('closed', () => {
    if (wallWindow === win) wallWindow = null
  })
  void win.loadURL(rendererUrl('?view=wall'))
}

function closeWall(): void {
  wallPutAway = true
  wallWindow?.destroy()
}

const broadcast = (): void => {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('data:changed')
}

// Windows then shows this app's own name and icon in the taskbar.
app.setAppUserModelId(APP_ID)

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null)

  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url)
    const file = normalize(join(rendererDir, decodeURIComponent(pathname)))
    if (!file.startsWith(normalize(rendererDir) + sep)) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  })

  // Microphone for the survey; nothing else is granted.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'media' || permission === 'fullscreen'))
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media')

  const dataDir = app.getPath('userData')
  db = await Db.open(join(dataDir, 'next-chapter.sqlite'))
  const svc = new AppService(createRepositories(db), { audioDir: join(dataDir, 'audio'), photoDir: join(dataDir, 'photos') }, broadcast)
  void svc.warmModel()
  svc.activeSession() // makes sure a default session exists
  // Speech-to-text lives next to the app: <app>/whisper/ (whisper-server.exe + ggml-*.bin)
  const tools = app.isPackaged ? process.resourcesPath : app.getAppPath()
  speech = new WhisperSpeech(join(tools, 'whisper'))
  cutout = new Cutout(join(tools, 'cutout'))
  speech.start()
  registerIpc(svc, { open: openWall, close: closeWall, isOpen: () => Boolean(wallWindow && !wallWindow.isDestroyed() && wallWindow.isVisible()) }, speech, cutout, fullSize)

  // One-off import without the folder dialog: electron . --import-photos="C:\\path\\to\\photos"
  const importArg = process.argv.find((a) => a.startsWith('--import-photos='))
  if (importArg) console.log('[import]', await importPhotoFolder(svc, importArg.slice('--import-photos='.length)))

  mainWindow = createMainWindow()
  // Projector plugged in later: the big screen moves there and the laptop view takes its own screen again.
  screen.on('display-added', () => {
    openWall()
    if (mainWindow && !mainWindow.isDestroyed()) {
      useLaptopScreen(mainWindow)
      mainWindow.focus()
    }
  })
  let settle: NodeJS.Timeout | undefined
  screen.on('display-metrics-changed', () => {
    clearTimeout(settle)
    settle = setTimeout(coverProjector, 600)
  })
  // Cable pulled out: leave the person on the laptop undisturbed; the big screen returns when it is plugged back.
  screen.on('display-removed', () => {
    if (!externalDisplay()) wallWindow?.destroy()
  })
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow = createMainWindow()
  })
})

app.on('before-quit', () => {
  quitting = true
  db?.flush()
})
app.on('will-quit', () => {
  speech?.stop()
  cutout?.stop()
})
app.on('window-all-closed', () => {
  db?.close()
  db = null
  if (process.platform !== 'darwin') app.quit()
})

if (!app.requestSingleInstanceLock()) app.quit()
else
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      if (!wallPutAway && (!wallWindow || wallWindow.isDestroyed())) openWall()
      mainWindow.focus()
    }
  })

if (isDev) console.log('[dev] renderer at', process.env.ELECTRON_RENDERER_URL)
