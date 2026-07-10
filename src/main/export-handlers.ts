import { exportToFile } from './file-manager'
import type {
  ExportImagePayload,
  ExportSvgPayload,
  ExportPdfPayload,
  ExportGedcomPayload,
  ExportCsvPayload
} from '@shared/types/ipc'

export async function handleExportImage(payload: ExportImagePayload): Promise<string | null> {
  const { format, dataUrl, defaultFileName = `family-tree.${format}` } = payload
  const filters = [
    { name: format === 'png' ? 'PNG Image' : 'JPEG Image', extensions: [format === 'jpeg' ? 'jpg' : format] }
  ]
  const base64 = dataUrl.replace(/^data:image\/\w+;base64,/, '')
  const buffer = Buffer.from(base64, 'base64')
  return exportToFile(buffer, defaultFileName, filters)
}

export async function handleExportSvg(payload: ExportSvgPayload): Promise<string | null> {
  const { svgString, defaultFileName = 'family-tree.svg' } = payload
  return exportToFile(svgString, defaultFileName, [{ name: 'SVG Image', extensions: ['svg'] }])
}

export async function handleExportPdf(payload: ExportPdfPayload): Promise<string | null> {
  const { dataUrl, defaultFileName = 'family-tree.pdf' } = payload
  // jsPDF's datauristring output includes extra MIME params (e.g.
  // `;filename=generated.pdf`) before `;base64,` — strip up to the first
  // comma generically rather than matching one exact prefix.
  const base64 = dataUrl.replace(/^data:[^,]*,/, '')
  const buffer = Buffer.from(base64, 'base64')
  return exportToFile(buffer, defaultFileName, [{ name: 'PDF Document', extensions: ['pdf'] }])
}

export async function handleExportGedcom(payload: ExportGedcomPayload): Promise<string | null> {
  const { content, defaultFileName = 'family-tree.ged' } = payload
  return exportToFile(content, defaultFileName, [
    { name: 'GEDCOM Files', extensions: ['ged'] }
  ])
}

export async function handleExportCsv(payload: ExportCsvPayload): Promise<string | null> {
  const { content, defaultFileName = 'family-tree.csv' } = payload
  // Prepend UTF-8 BOM (﻿) so Excel on Windows opens it correctly without
  // showing garbled characters.  The BOM is stripped automatically by most other apps.
  const withBom = '﻿' + content
  return exportToFile(withBom, defaultFileName, [
    { name: 'CSV Spreadsheet', extensions: ['csv'] }
  ])
}
