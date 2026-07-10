import { useState } from 'react'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'

export function NewDocumentDialog() {
  const { activeDialog, closeDialog } = useUIStore()
  const { newDocument } = useFamilyTreeStore()
  const [title, setTitle] = useState('My Family Tree')

  if (activeDialog !== 'newDocument') return null

  const handleCreate = () => {
    if (!title.trim()) return
    newDocument(title.trim())
    closeDialog()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">New Family Tree</h2>
        </div>
        <div className="px-6 py-4 space-y-3">
          <div>
            <label className="block text-sm text-gray-700 mb-1">Tree Name</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              className="input w-full"
              placeholder="e.g. Hogan Family Tree"
              autoFocus
            />
          </div>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
          <button onClick={closeDialog} className="btn-secondary">Cancel</button>
          <button onClick={handleCreate} className="btn-primary" disabled={!title.trim()}>
            Create Tree
          </button>
        </div>
      </div>
    </div>
  )
}
