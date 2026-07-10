import { useState } from 'react'
import { useUIStore } from '../../store/ui-store'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { parseGedcom } from '../../lib/gedcom-parser'

export function ImportGedcomDialog() {
  const { activeDialog, closeDialog } = useUIStore()
  const { loadDocument } = useFamilyTreeStore()
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (activeDialog !== 'importGedcom') return null

  const handleImport = async () => {
    setImporting(true)
    setError(null)
    try {
      const content = await window.api.importGedcom()
      if (!content) {
        setImporting(false)
        return
      }
      const doc = parseGedcom(content)
      loadDocument(doc, '')
      closeDialog()
    } catch (err) {
      setError(`Failed to parse GEDCOM file: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Import GEDCOM</h2>
          <button onClick={closeDialog} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
        </div>
        <div className="px-6 py-4">
          <p className="text-sm text-gray-600 mb-4">
            Import a GEDCOM file exported from Ancestry, MyHeritage, FamilySearch, or any other genealogy software.
          </p>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
            <strong>Note:</strong> Importing will replace your current tree. Make sure to save first if you have unsaved changes.
          </div>
          {error && (
            <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700">
              {error}
            </div>
          )}
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
          <button onClick={closeDialog} className="btn-secondary">Cancel</button>
          <button onClick={handleImport} disabled={importing} className="btn-primary flex items-center gap-2">
            {importing ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Importing…
              </>
            ) : (
              'Choose GEDCOM File…'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
