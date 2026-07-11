import { useEffect, useState } from 'react'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import {
  isImageAttachment,
  attachmentUrl,
  formatFileSize,
  attachmentIcon,
  getProfilePhotoAttachment,
  readFileAsDataUrl,
  filesFromClipboard,
  nameForPastedFile
} from '../../lib/attachments'
import type { Attachment, Person } from '@shared/types/person'

export function AttachmentsSection({ person }: { person: Person }) {
  const { updatePerson } = useFamilyTreeStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const attachments = person.attachments ?? []

  const applyNewAttachments = (added: Attachment[]) => {
    if (added.length === 0) return
    const next = [...attachments, ...added]
    const patch: Partial<Person> = { attachments: next }
    // First photo ever added becomes the profile photo automatically
    if (!person.profilePhotoId) {
      const firstPhoto = added.find(isImageAttachment)
      if (firstPhoto) patch.profilePhotoId = firstPhoto.id
    }
    updatePerson(person.id, patch)
  }

  const handleAdd = async () => {
    setBusy(true)
    setError(null)
    try {
      applyNewAttachments(await window.api.addAttachments(person.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add attachment')
    } finally {
      setBusy(false)
    }
  }

  // Paste (Ctrl+V) a copied image or file straight onto this person — e.g.
  // right-click "Copy Image" on a photo in a browser, then paste here.
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const files = filesFromClipboard(e.clipboardData)
      if (files.length === 0) return // no file data — leave normal text paste alone
      e.preventDefault()

      setBusy(true)
      setError(null)
      Promise.all(
        files.map(async (file, i) => {
          const dataUrl = await readFileAsDataUrl(file)
          return window.api.addAttachmentFromData(
            person.id,
            dataUrl,
            nameForPastedFile(file, i),
            file.type || 'application/octet-stream'
          )
        })
      )
        .then(applyNewAttachments)
        .catch((err) => setError(err instanceof Error ? err.message : 'Could not paste attachment'))
        .finally(() => setBusy(false))
    }

    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [person, updatePerson])

  const handleRemove = async (a: Attachment) => {
    if (!confirm(`Remove "${a.originalName}"?`)) return
    await window.api.removeAttachment(person.id, a.filename)
    const next = attachments.filter((x) => x.id !== a.id)
    const patch: Partial<Person> = { attachments: next }
    if (person.profilePhotoId === a.id) {
      patch.profilePhotoId = next.find(isImageAttachment)?.id
    }
    updatePerson(person.id, patch)
  }

  const handleSetProfile = (a: Attachment) => {
    updatePerson(person.id, { profilePhotoId: a.id })
  }

  const handleOpen = (a: Attachment) => {
    window.api.openAttachment(person.id, a.filename)
  }

  return (
    <div className="px-4 pb-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Attachments</div>
        <button
          className="text-xs text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50"
          onClick={handleAdd}
          disabled={busy}
          title="Or copy an image/file elsewhere and paste it (Ctrl+V) here"
        >
          {busy ? 'Working…' : '+ Add'}
        </button>
      </div>

      {error && <p className="text-xs text-red-500 mb-2">{error}</p>}

      {attachments.length === 0 ? (
        <p className="text-xs text-gray-400">No photos or documents attached. Click + Add, or copy an image and paste it (Ctrl+V) here.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {attachments.map((a) => {
            const isPhoto = isImageAttachment(a)
            const isProfile = getProfilePhotoAttachment(person)?.id === a.id

            return (
              <div
                key={a.id}
                className="group relative border border-gray-200 rounded-lg overflow-hidden bg-gray-50 aspect-square flex flex-col items-center justify-center gap-1 cursor-pointer"
                onClick={() => handleOpen(a)}
                title={`${a.originalName} (${formatFileSize(a.size)})`}
              >
                {isPhoto ? (
                  <img src={attachmentUrl(person.id, a.filename)} className="w-full h-full object-cover" />
                ) : (
                  <>
                    <span className="text-2xl leading-none">{attachmentIcon(a.mimeType)}</span>
                    <span className="text-[9px] text-gray-500 px-1 truncate w-full text-center">
                      {a.originalName}
                    </span>
                  </>
                )}

                {isProfile && (
                  <span
                    className="absolute top-1 left-1 bg-yellow-400 text-yellow-900 text-[9px] leading-none px-1 py-0.5 rounded-full font-bold shadow"
                    title="Profile photo"
                  >
                    ★
                  </span>
                )}

                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center gap-1.5 p-1.5">
                  {isPhoto && !isProfile && (
                    <button
                      className="text-[10px] bg-white/90 hover:bg-white rounded px-1.5 py-0.5"
                      onClick={(e) => { e.stopPropagation(); handleSetProfile(a) }}
                      title="Set as profile photo"
                    >
                      ★
                    </button>
                  )}
                  <button
                    className="text-[10px] bg-white/90 hover:bg-white rounded px-1.5 py-0.5"
                    onClick={(e) => { e.stopPropagation(); handleRemove(a) }}
                    title="Remove"
                  >
                    🗑
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
