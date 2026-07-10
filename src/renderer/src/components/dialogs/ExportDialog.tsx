import { useMemo, useState } from 'react'
import { useUIStore } from '../../store/ui-store'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useTreeExport } from '../../hooks/useTreeExport'
import { computeVisiblePersonIds } from '../../lib/filter-eval'
import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { FilterState } from '@shared/types/filters'

type ExportFormat = 'png' | 'jpeg' | 'svg' | 'pdf' | 'gedcom' | 'csv'
type ExportScope = 'all' | 'view'

const FORMATS: { id: ExportFormat; label: string; description: string; icon: string; group: string }[] = [
  // Visual exports
  { id: 'png',    label: 'PNG Image',      description: 'High-resolution raster image — best for sharing online',     icon: '🖼️',  group: 'Diagram' },
  { id: 'jpeg',   label: 'JPEG Image',     description: 'Compressed image, smaller file size',                         icon: '📸',  group: 'Diagram' },
  { id: 'svg',    label: 'SVG Vector',     description: 'Infinitely scalable — perfect for large prints',               icon: '✏️',  group: 'Diagram' },
  { id: 'pdf',    label: 'PDF Document',   description: 'Printable paginated document',                                 icon: '📄',  group: 'Diagram' },
  // Data exports
  { id: 'csv',    label: 'CSV Spreadsheet', description: 'People + relationships in Excel/Google Sheets format',       icon: '📊',  group: 'Data' },
  { id: 'gedcom', label: 'GEDCOM File',    description: 'Standard genealogy format for Ancestry, MyHeritage, FamilySearch', icon: '🧬', group: 'Data' }
]

const GROUPS = ['Diagram', 'Data']

const DATA_FORMATS: ExportFormat[] = ['gedcom', 'csv']

/** A short, human label for the currently-filtered view (used on the scope card). */
function describeView(doc: FamilyTreeDocument, filters: FilterState): string {
  const name = (id: string | null): string => {
    if (!id) return 'this person'
    const p = doc.persons[id]
    return p ? [p.firstName, p.lastName].filter(Boolean).join(' ') || 'this person' : 'this person'
  }
  if (filters.ancestorBranchId) return `${name(filters.ancestorBranchId)}'s ancestors`
  if (filters.branchAncestorId) return `${name(filters.branchAncestorId)}'s descendants`
  if (filters.nuclearFamilyPersonId) return `${name(filters.nuclearFamilyPersonId)}'s immediate family`
  if (filters.surnames.length === 1) return `the ${filters.surnames[0]} line`
  if (filters.surnames.length > 1) return `${filters.surnames.length} surnames`
  return 'the current filtered view'
}

export function ExportDialog() {
  const { activeDialog, closeDialog } = useUIStore()
  const { document: doc, filters } = useFamilyTreeStore()
  const [selected, setSelected] = useState<ExportFormat>('png')
  const [scope, setScope] = useState<ExportScope>('view')
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { exportPng, exportJpeg, exportSvg, exportPdf, exportGedcom, exportCsv } = useTreeExport()

  // Which people the "current view" scope would export, and whether any filter
  // is actually narrowing the tree (if not, "view" and "all" are identical).
  const visibleIds = useMemo(
    () => (doc ? computeVisiblePersonIds(doc, filters) : new Set<string>()),
    [doc, filters]
  )
  const totalPeople = doc ? Object.keys(doc.persons).length : 0
  const isFiltered = doc ? visibleIds.size < totalPeople && visibleIds.size > 0 : false
  const viewLabel = doc ? describeView(doc, filters) : ''

  if (activeDialog !== 'export') return null

  // Effective scope: when nothing is filtered, always export everything.
  const effectiveScope: ExportScope = isFiltered ? scope : 'all'
  const isImage = !DATA_FORMATS.includes(selected)

  const handleExport = async () => {
    setExporting(true)
    setError(null)
    try {
      // Only data exports can slice by person set; image/PDF/SVG capture whatever
      // is currently drawn on the canvas (already the filtered view).
      const ids = effectiveScope === 'view' ? visibleIds : undefined
      switch (selected) {
        case 'png':    await exportPng();    break
        case 'jpeg':   await exportJpeg();   break
        case 'svg':    await exportSvg();    break
        case 'pdf':    await exportPdf();    break
        case 'gedcom': await exportGedcom(ids); break
        case 'csv':    await exportCsv(ids);    break
      }
      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  const selectedFmt = FORMATS.find((f) => f.id === selected)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Export Tree</h2>
          <button onClick={closeDialog} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>

        <div className="px-6 py-4 space-y-4 overflow-y-auto">
          {/* Scope — only meaningful when a filter is narrowing the tree */}
          {isFiltered && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Who to include</p>
              <div className="space-y-1.5">
                <ScopeCard
                  active={effectiveScope === 'view'}
                  onClick={() => setScope('view')}
                  title={`Just ${viewLabel}`}
                  sub={`${visibleIds.size} of ${totalPeople} people — great for sharing one side of the family`}
                  icon="🌿"
                />
                <ScopeCard
                  active={effectiveScope === 'all'}
                  onClick={() => setScope('all')}
                  title="The whole family tree"
                  sub={`All ${totalPeople} people`}
                  icon="🌳"
                />
              </div>
              {isImage && effectiveScope === 'all' && (
                <p className="text-[11px] text-amber-600 mt-2">
                  Note: image & PDF exports capture what's on the canvas. To picture the whole tree,
                  clear your filters first — or choose GEDCOM/CSV to export everyone as data.
                </p>
              )}
            </div>
          )}

          {GROUPS.map((group) => (
            <div key={group}>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{group}</p>
              <div className="space-y-1.5">
                {FORMATS.filter((f) => f.group === group).map((fmt) => (
                  <label
                    key={fmt.id}
                    className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                      selected === fmt.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      value={fmt.id}
                      checked={selected === fmt.id}
                      onChange={() => setSelected(fmt.id)}
                      className="mt-0.5"
                    />
                    <span className="text-xl leading-none mt-0.5">{fmt.icon}</span>
                    <div>
                      <div className="font-medium text-sm text-gray-900">{fmt.label}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{fmt.description}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          ))}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-600">
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
          <button onClick={closeDialog} className="btn-secondary">Cancel</button>
          <button onClick={handleExport} disabled={exporting} className="btn-primary flex items-center gap-2">
            {exporting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Exporting…
              </>
            ) : (
              `Export ${selectedFmt?.label}`
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

function ScopeCard({
  active,
  onClick,
  title,
  sub,
  icon
}: {
  active: boolean
  onClick: () => void
  title: string
  sub: string
  icon: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-start gap-3 p-3 rounded-lg border-2 text-left transition-all ${
        active ? 'border-emerald-500 bg-emerald-50' : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
      }`}
    >
      <span className="text-xl leading-none mt-0.5">{icon}</span>
      <div>
        <div className="font-medium text-sm text-gray-900">{title}</div>
        <div className="text-xs text-gray-500 mt-0.5">{sub}</div>
      </div>
    </button>
  )
}
