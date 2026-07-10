import type { Attachment, Person } from '@shared/types/person'

export function isImageAttachment(a: Attachment): boolean {
  return a.mimeType.startsWith('image/')
}

/** URL the `app-file` protocol (registered in the main process) resolves to the file on disk. */
export function attachmentUrl(personId: string, filename: string): string {
  return `app-file://${personId}/${encodeURIComponent(filename)}`
}

/** The attachment used as this person's tree/detail photo — the explicitly marked one,
 *  falling back to the first image attachment if none is marked (or the mark is stale). */
export function getProfilePhotoAttachment(person: Person): Attachment | undefined {
  const photos = (person.attachments ?? []).filter(isImageAttachment)
  if (photos.length === 0) return undefined
  if (person.profilePhotoId) {
    const match = photos.find((p) => p.id === person.profilePhotoId)
    if (match) return match
  }
  return photos[0]
}

export function getProfilePhotoUrl(person: Person): string | undefined {
  const photo = getProfilePhotoAttachment(person)
  return photo ? attachmentUrl(person.id, photo.filename) : undefined
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function attachmentIcon(mimeType: string): string {
  if (mimeType.startsWith('image/')) return '🖼️'
  if (mimeType === 'application/pdf') return '📄'
  if (mimeType.includes('word')) return '📝'
  if (mimeType.includes('sheet') || mimeType.includes('excel')) return '📊'
  if (mimeType.startsWith('audio/')) return '🎵'
  if (mimeType.startsWith('video/')) return '🎞️'
  if (mimeType.startsWith('text/')) return '📃'
  return '📎'
}
