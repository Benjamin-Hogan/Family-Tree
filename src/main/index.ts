import { app, shell, BrowserWindow, protocol, net } from 'electron'
import { join } from 'path'
import { readFile } from 'fs/promises'
import { pathToFileURL } from 'url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { registerIpcHandlers } from './ipc-handlers'
import { mainStore } from './store-main'
import { IPC } from '@shared/types/ipc'
import { startApiServer, configureApiServer, API_PORT } from './api-server'
import { getAttachmentAbsPath } from './file-manager'

let mainWindow: BrowserWindow | null = null
let pendingFilePath: string | null = null

// Serves person attachments (photos/documents) to the renderer as
// app-file://<personId>/<filename> — must be registered before app is ready.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app-file', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
])

// Resolve a .ftree path from argv (skip the electron/app binary args)
function ftreeFromArgv(argv: string[]): string | null {
  const start = app.isPackaged ? 1 : 2
  return argv.slice(start).find((a) => a.endsWith('.ftree')) ?? null
}

async function pushFileToRenderer(filePath: string): Promise<void> {
  if (!mainWindow) return
  try {
    const raw = await readFile(filePath, 'utf-8')
    const document = JSON.parse(raw)
    const recent = (mainStore.get('recentFiles') as string[]) ?? []
    const filtered = recent.filter((f) => f !== filePath)
    mainStore.set('recentFiles', [filePath, ...filtered].slice(0, 10))
    mainWindow.webContents.send(IPC.FILE_OPEN_REQUEST, { document, filePath })
  } catch (err) {
    console.error('Failed to push file to renderer:', err)
  }
}

// macOS: file opened from Finder before app is ready
app.on('open-file', (event, path) => {
  event.preventDefault()
  if (!path.endsWith('.ftree')) return
  if (mainWindow && !mainWindow.webContents.isLoading()) {
    pushFileToRenderer(path)
  } else {
    pendingFilePath = path
  }
})

function createWindow(): void {
  const savedBounds = mainStore.get('windowBounds') as
    | { x: number; y: number; width: number; height: number }
    | undefined

  mainWindow = new BrowserWindow({
    width: savedBounds?.width ?? 1400,
    height: savedBounds?.height ?? 900,
    x: savedBounds?.x,
    y: savedBounds?.y,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: false,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow!.show()
  })

  // Once the renderer is fully loaded, push any pending file (argv or open-file)
  mainWindow.webContents.once('did-finish-load', () => {
    const fileToOpen = pendingFilePath ?? ftreeFromArgv(process.argv)
    pendingFilePath = null
    if (fileToOpen) pushFileToRenderer(fileToOpen)
  })

  // Save window bounds on resize/move
  const saveBounds = (): void => {
    if (mainWindow && !mainWindow.isMaximized() && !mainWindow.isMinimized()) {
      const bounds = mainWindow.getBounds()
      mainStore.set('windowBounds', bounds)
    }
  }
  mainWindow.on('resized', saveBounds)
  mainWindow.on('moved', saveBounds)

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.family-tree.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerIpcHandlers()

  protocol.handle('app-file', async (request) => {
    try {
      const url = new URL(request.url)
      const personId = url.hostname
      const filename = decodeURIComponent(url.pathname.slice(1))
      const absPath = getAttachmentAbsPath(personId, filename)
      return await net.fetch(pathToFileURL(absPath).toString())
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })

  // Wire up and start the local REST API
  configureApiServer({
    pushFn: async (_doc, path) => pushFileToRenderer(path),
    getFilePath: () => (mainStore.get('recentFiles') as string[])?.[0] ?? null,
  })
  startApiServer()
  console.log(`[main] REST API → http://127.0.0.1:${API_PORT}/api`)

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

export { mainWindow }
