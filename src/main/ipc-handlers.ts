import { ipcMain } from 'electron'
import { IPC } from '@shared/types/ipc'
import {
  openFile,
  saveFile,
  saveFileAs,
  addAttachments,
  addAttachmentFromData,
  removeAttachment,
  removeAllAttachments,
  openAttachment,
  importGedcomFile
} from './file-manager'
import {
  handleExportImage,
  handleExportSvg,
  handleExportPdf,
  handleExportGedcom,
  handleExportCsv
} from './export-handlers'
import { mainStore } from './store-main'
import type {
  ExportImagePayload,
  ExportSvgPayload,
  ExportPdfPayload,
  ExportGedcomPayload,
  ExportCsvPayload,
  SaveFilePayload,
  AttachmentAddPayload,
  AttachmentAddFromDataPayload,
  AttachmentRemovePayload,
  AttachmentOpenPayload,
  AppSettings
} from '@shared/types/ipc'
import type { FamilyTreeDocument } from '@shared/types/family-tree'

/**
 * Register (or re-register) every IPC handler.
 * removeHandler is called first so this function is safe to call multiple
 * times — electron-vite hot-reloads the main process in dev mode, and
 * ipcMain.handle throws "Attempted to register a second handler" if the
 * channel is already taken.
 */
export function registerIpcHandlers(): void {
  // Helper: remove any existing handler then register the new one
  const handle = <T>(channel: string, fn: (event: Electron.IpcMainInvokeEvent, ...args: T[]) => unknown) => {
    ipcMain.removeHandler(channel)
    ipcMain.handle(channel, fn)
  }

  // ── File operations ────────────────────────────────────────────────────────
  handle(IPC.FILE_OPEN, async () => openFile())

  handle(IPC.FILE_SAVE, async (_, payload: SaveFilePayload) =>
    saveFile(payload.document, payload.filePath)
  )

  handle(IPC.FILE_SAVE_AS, async (_, document: FamilyTreeDocument) =>
    saveFileAs(document)
  )

  handle(IPC.FILE_GET_RECENT, () => mainStore.get('recentFiles') ?? [])

  handle(IPC.FILE_CLEAR_RECENT, () => { mainStore.set('recentFiles', []) })

  // ── Export ─────────────────────────────────────────────────────────────────
  handle(IPC.EXPORT_IMAGE,  async (_, payload: ExportImagePayload)  => handleExportImage(payload))
  handle(IPC.EXPORT_SVG,    async (_, payload: ExportSvgPayload)    => handleExportSvg(payload))
  handle(IPC.EXPORT_PDF,    async (_, payload: ExportPdfPayload)    => handleExportPdf(payload))
  handle(IPC.EXPORT_GEDCOM, async (_, payload: ExportGedcomPayload) => handleExportGedcom(payload))
  handle(IPC.EXPORT_CSV,    async (_, payload: ExportCsvPayload)    => handleExportCsv(payload))

  // ── Import ─────────────────────────────────────────────────────────────────
  handle(IPC.IMPORT_GEDCOM, async () => importGedcomFile())

  // ── App settings ───────────────────────────────────────────────────────────
  handle(IPC.APP_GET_SETTINGS, () => mainStore.store)

  handle(IPC.APP_SET_SETTINGS, (_, patch: Partial<AppSettings>) => {
    Object.entries(patch).forEach(([key, value]) => {
      mainStore.set(key as keyof AppSettings, value)
    })
  })

  // ── Attachments ────────────────────────────────────────────────────────────
  handle(IPC.ATTACHMENT_ADD, async (_, payload: AttachmentAddPayload) =>
    addAttachments(payload.personId)
  )

  handle(IPC.ATTACHMENT_ADD_FROM_DATA, async (_, payload: AttachmentAddFromDataPayload) =>
    addAttachmentFromData(payload.personId, payload.dataUrl, payload.originalName, payload.mimeType)
  )

  handle(IPC.ATTACHMENT_REMOVE, async (_, payload: AttachmentRemovePayload) =>
    removeAttachment(payload.personId, payload.filename)
  )

  handle(IPC.ATTACHMENT_REMOVE_ALL, async (_, personId: string) =>
    removeAllAttachments(personId)
  )

  handle(IPC.ATTACHMENT_OPEN, async (_, payload: AttachmentOpenPayload) =>
    openAttachment(payload.personId, payload.filename)
  )
}
