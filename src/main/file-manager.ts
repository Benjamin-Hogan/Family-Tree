import { dialog, app, shell } from 'electron'
import { readFile, writeFile, rename, mkdir, copyFile, stat, unlink, rm } from 'fs/promises'
import { existsSync } from 'fs'
import { join, extname, basename } from 'path'
import { randomUUID } from 'crypto'
import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { Attachment } from '@shared/types/person'
import { FILE_EXTENSION, FILE_FILTER, MAX_RECENT_FILES } from '@shared/constants'
import { mainStore } from './store-main'

const MIME_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.heic': 'image/heic',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.txt': 'text/plain',
  '.rtf': 'application/rtf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4'
}

function mimeTypeForExt(ext: string): string {
  return MIME_TYPES[ext.toLowerCase()] ?? 'application/octet-stream'
}

const EXT_FOR_MIME: Record<string, string> = Object.fromEntries(
  Object.entries(MIME_TYPES).map(([ext, mime]) => [mime, ext])
)

function extForMimeType(mimeType: string): string {
  return EXT_FOR_MIME[mimeType] ?? ''
}

function attachmentsDir(personId: string): string {
  return join(app.getPath('userData'), 'attachments', personId)
}

export async function openFile(): Promise<{ document: FamilyTreeDocument; filePath: string } | null> {
  const result = await dialog.showOpenDialog({
    title: 'Open Family Tree',
    filters: FILE_FILTER,
    properties: ['openFile']
  })

  if (result.canceled || result.filePaths.length === 0) return null

  const filePath = result.filePaths[0]
  const raw = await readFile(filePath, 'utf-8')
  const document = JSON.parse(raw) as FamilyTreeDocument

  addToRecentFiles(filePath)
  return { document, filePath }
}

export async function saveFile(document: FamilyTreeDocument, filePath: string): Promise<string> {
  const tempPath = filePath + '.tmp'
  const content = JSON.stringify(document, null, 2)
  await writeFile(tempPath, content, 'utf-8')
  await rename(tempPath, filePath) // Atomic write
  addToRecentFiles(filePath)
  return filePath
}

export async function saveFileAs(document: FamilyTreeDocument): Promise<string | null> {
  const result = await dialog.showSaveDialog({
    title: 'Save Family Tree',
    defaultPath: `${document.meta.title}${FILE_EXTENSION}`,
    filters: FILE_FILTER
  })

  if (result.canceled || !result.filePath) return null

  await saveFile(document, result.filePath)
  return result.filePath
}

export async function exportToFile(
  content: string | Buffer,
  defaultName: string,
  filters: Electron.FileFilter[]
): Promise<string | null> {
  const result = await dialog.showSaveDialog({
    title: 'Export',
    defaultPath: defaultName,
    filters
  })

  if (result.canceled || !result.filePath) return null

  if (typeof content === 'string') {
    await writeFile(result.filePath, content, 'utf-8')
  } else {
    await writeFile(result.filePath, content)
  }

  return result.filePath
}

export async function addAttachments(personId: string): Promise<Attachment[]> {
  const result = await dialog.showOpenDialog({
    title: 'Add Attachment',
    properties: ['openFile', 'multiSelections']
  })

  if (result.canceled || result.filePaths.length === 0) return []

  const dir = attachmentsDir(personId)
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true })
  }

  const added: Attachment[] = []
  for (const srcPath of result.filePaths) {
    const id = randomUUID()
    const ext = extname(srcPath)
    const filename = `${id}${ext}`
    const destPath = join(dir, filename)
    await copyFile(srcPath, destPath)
    const stats = await stat(destPath)
    added.push({
      id,
      filename,
      originalName: basename(srcPath),
      mimeType: mimeTypeForExt(ext),
      size: stats.size,
      addedAt: new Date().toISOString()
    })
  }

  return added
}

/** Adds an attachment from raw clipboard data (paste), rather than a picked file on disk. */
export async function addAttachmentFromData(
  personId: string,
  dataUrl: string,
  originalName: string,
  mimeType: string
): Promise<Attachment> {
  const dir = attachmentsDir(personId)
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true })
  }

  const id = randomUUID()
  const ext = extname(originalName) || extForMimeType(mimeType)
  const filename = `${id}${ext}`
  const destPath = join(dir, filename)

  const base64 = dataUrl.replace(/^data:[^,]*,/, '')
  await writeFile(destPath, Buffer.from(base64, 'base64'))
  const stats = await stat(destPath)

  return {
    id,
    filename,
    originalName,
    mimeType,
    size: stats.size,
    addedAt: new Date().toISOString()
  }
}

export async function removeAttachment(personId: string, filename: string): Promise<void> {
  const filePath = join(attachmentsDir(personId), filename)
  if (existsSync(filePath)) {
    await unlink(filePath)
  }
}

export async function removeAllAttachments(personId: string): Promise<void> {
  const dir = attachmentsDir(personId)
  if (existsSync(dir)) {
    await rm(dir, { recursive: true, force: true })
  }
}

export async function openAttachment(personId: string, filename: string): Promise<void> {
  await shell.openPath(getAttachmentAbsPath(personId, filename))
}

export function getAttachmentAbsPath(personId: string, filename: string): string {
  return join(attachmentsDir(personId), filename)
}

function addToRecentFiles(filePath: string): void {
  const current = mainStore.get('recentFiles') as string[]
  const filtered = current.filter((f) => f !== filePath)
  filtered.unshift(filePath)
  mainStore.set('recentFiles', filtered.slice(0, MAX_RECENT_FILES))
}

export async function importGedcomFile(): Promise<string | null> {
  const result = await dialog.showOpenDialog({
    title: 'Import GEDCOM File',
    filters: [{ name: 'GEDCOM Files', extensions: ['ged', 'gedcom'] }],
    properties: ['openFile']
  })

  if (result.canceled || result.filePaths.length === 0) return null

  return await readFile(result.filePaths[0], 'utf-8')
}
