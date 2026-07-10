import { useState } from 'react'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import {
  isImageAttachment,
  attachmentUrl,
  formatFileSize,
  attachmentIcon,
  getProfilePhotoAttachment
} from '../../lib/attachments'
import type { Attachment, Person } from '@shared/types/person'

export function AttachmentsSection({ person }: { person: Person }) {
  const { updatePerson } = useFamilyTreeStore()
  const [busy, setBusy] = useState(false)
  const attachments = person.attachments ?? []

  const handleAdd = async () => {
    setBusy(true)
    try {
      const added = await window.api.addAttachments(person.id)
      if (added.length === 0) return
      const next = [...attachments, ...added]
      const patch: Partial<Person> = { attachments: next }
      // First photo ever added becomes the profile photo automatically
      if (!person.profilePhotoId) {
        const firstPhoto = added.find(isImageAttachment)
        if (firstPhoto) patch.profilePhotoId = firstPhoto.id
      }
      updatePerson(person.id, patch)
    } finally {
      setBusy(false)
    }
  }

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
        >
          {busy ? 'Adding…' : '+ Add'}
        </button>
      </div>

      {attachments.length === 0 ? (
        <p className="text-xs text-gray-400">No photos or documents attached.</p>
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
