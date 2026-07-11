import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/types/ipc'
import type {
  ExportImagePayload,
  ExportSvgPayload,
  ExportPdfPayload,
  ExportGedcomPayload,
  ExportCsvPayload,
  AttachmentAddPayload,
  AttachmentAddFromDataPayload,
  AttachmentRemovePayload,
  AttachmentOpenPayload,
  AppSettings
} from '@shared/types/ipc'
import type { Attachment } from '@shared/types/person'
import type { FamilyTreeDocument } from '@shared/types/family-tree'

const api = {
  // File operations
  openFile: () => ipcRenderer.invoke(IPC.FILE_OPEN),
  // Called by main when a .ftree file is opened via double-click or argv
  onFileOpenRequest: (cb: (payload: { document: FamilyTreeDocument; filePath: string }) => void): void => {
    ipcRenderer.on(IPC.FILE_OPEN_REQUEST, (_event, payload) => cb(payload))
    // explicit void return — contextBridge cannot serialize IpcRenderer objects
  },
  saveFile: (document: FamilyTreeDocument, filePath: string) =>
    ipcRenderer.invoke(IPC.FILE_SAVE, { document, filePath }),
  saveFileAs: (document: FamilyTreeDocument) => ipcRenderer.invoke(IPC.FILE_SAVE_AS, document),
  getRecentFiles: () => ipcRenderer.invoke(IPC.FILE_GET_RECENT),
  clearRecentFiles: () => ipcRenderer.invoke(IPC.FILE_CLEAR_RECENT),

  // Export
  exportImage: (payload: ExportImagePayload) => ipcRenderer.invoke(IPC.EXPORT_IMAGE, payload),
  exportSvg: (payload: ExportSvgPayload) => ipcRenderer.invoke(IPC.EXPORT_SVG, payload),
  exportPdf: (payload: ExportPdfPayload) => ipcRenderer.invoke(IPC.EXPORT_PDF, payload),
  exportGedcom: (payload: ExportGedcomPayload) => ipcRenderer.invoke(IPC.EXPORT_GEDCOM, payload),
  exportCsv: (payload: ExportCsvPayload) => ipcRenderer.invoke(IPC.EXPORT_CSV, payload),

  // Import
  importGedcom: () => ipcRenderer.invoke(IPC.IMPORT_GEDCOM),

  // App settings
  getSettings: () => ipcRenderer.invoke(IPC.APP_GET_SETTINGS),
  setSettings: (patch: Partial<AppSettings>) => ipcRenderer.invoke(IPC.APP_SET_SETTINGS, patch),

  // Attachments
  addAttachments: (personId: string): Promise<Attachment[]> =>
    ipcRenderer.invoke(IPC.ATTACHMENT_ADD, { personId } satisfies AttachmentAddPayload),
  addAttachmentFromData: (personId: string, dataUrl: string, originalName: string, mimeType: string): Promise<Attachment> =>
    ipcRenderer.invoke(IPC.ATTACHMENT_ADD_FROM_DATA, {
      personId, dataUrl, originalName, mimeType
    } satisfies AttachmentAddFromDataPayload),
  removeAttachment: (personId: string, filename: string) =>
    ipcRenderer.invoke(IPC.ATTACHMENT_REMOVE, { personId, filename } satisfies AttachmentRemovePayload),
  removeAllAttachments: (personId: string) => ipcRenderer.invoke(IPC.ATTACHMENT_REMOVE_ALL, personId),
  openAttachment: (personId: string, filename: string) =>
    ipcRenderer.invoke(IPC.ATTACHMENT_OPEN, { personId, filename } satisfies AttachmentOpenPayload)
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronApi = typeof api
