import type { FamilyTreeDocument } from './family-tree'

// IPC channel name constants
export const IPC = {
  // File operations
  FILE_NEW: 'file:new',
  FILE_OPEN: 'file:open',
  FILE_OPEN_REQUEST: 'file:open-request', // main → renderer (double-click / argv)
  FILE_SAVE: 'file:save',
  FILE_SAVE_AS: 'file:save-as',
  FILE_GET_RECENT: 'file:get-recent',
  FILE_CLEAR_RECENT: 'file:clear-recent',
  // Export
  EXPORT_IMAGE: 'export:image', // PNG or JPEG
  EXPORT_SVG: 'export:svg',
  EXPORT_PDF: 'export:pdf',
  EXPORT_GEDCOM: 'export:gedcom',
  EXPORT_CSV: 'export:csv',
  // Import
  IMPORT_GEDCOM: 'import:gedcom',
  // App settings
  APP_GET_SETTINGS: 'app:get-settings',
  APP_SET_SETTINGS: 'app:set-settings',
  // Attachments (photos and other documents attached to a person)
  ATTACHMENT_ADD: 'attachment:add',
  ATTACHMENT_ADD_FROM_DATA: 'attachment:add-from-data', // paste
  ATTACHMENT_REMOVE: 'attachment:remove',
  ATTACHMENT_REMOVE_ALL: 'attachment:remove-all',
  ATTACHMENT_OPEN: 'attachment:open'
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]

// Payload types for each IPC channel
export interface ExportImagePayload {
  format: 'png' | 'jpeg'
  dataUrl: string
  defaultFileName?: string
}

export interface ExportSvgPayload {
  svgString: string
  defaultFileName?: string
}

export interface ExportPdfPayload {
  dataUrl: string // PNG at 2x pixel ratio
  width: number
  height: number
  defaultFileName?: string
}

export interface ExportGedcomPayload {
  content: string
  defaultFileName?: string
}

export interface ExportCsvPayload {
  content: string
  defaultFileName?: string
}

export interface SaveFilePayload {
  document: FamilyTreeDocument
  filePath: string
}

export interface AttachmentAddPayload {
  personId: string
}

export interface AttachmentAddFromDataPayload {
  personId: string
  dataUrl: string
  originalName: string
  mimeType: string
}

export interface AttachmentRemovePayload {
  personId: string
  filename: string
}

export interface AttachmentOpenPayload {
  personId: string
  filename: string
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  recentFiles: string[]
  windowBounds: { x: number; y: number; width: number; height: number } | null
  showMinimap: boolean
  autoSave: boolean
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'system',
  recentFiles: [],
  windowBounds: null,
  showMinimap: true,
  autoSave: true
}
