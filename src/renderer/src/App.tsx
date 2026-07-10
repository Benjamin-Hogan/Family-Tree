import { useEffect } from 'react'
import { Toolbar } from './components/toolbar/Toolbar'
import { Sidebar } from './components/sidebar/Sidebar'
import { FamilyTreeCanvas } from './components/canvas/FamilyTreeCanvas'
import { PersonDetail } from './components/detail/PersonDetail'
import { ListView } from './components/ListView'
import { TimelineView } from './components/TimelineView'
import { CommandPalette } from './components/CommandPalette'
import { AddPersonDialog } from './components/dialogs/AddPersonDialog'
import { AddRelationshipDialog } from './components/dialogs/AddRelationshipDialog'
import { NewDocumentDialog } from './components/dialogs/NewDocumentDialog'
import { ImportGedcomDialog } from './components/dialogs/ImportGedcomDialog'
import { PasteImportDialog } from './components/dialogs/PasteImportDialog'
import { EditRelationshipDialog } from './components/dialogs/EditRelationshipDialog'
import { QuickAddDialog } from './components/dialogs/QuickAddDialog'
// ExportDialog is mounted inside FamilyTreeCanvas (needs ReactFlowProvider context)
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useFamilyTreeStore } from './store/family-tree-store'
import { useUIStore } from './store/ui-store'
import { AUTOSAVE_DEBOUNCE_MS } from '@shared/constants'

let autoSaveTimer: ReturnType<typeof setTimeout> | null = null

export default function App() {
  useKeyboardShortcuts()

  const { document: doc, isDirty, filePath, markSaved } = useFamilyTreeStore()
  const { viewMode } = useUIStore()

  // Handle files pushed from main (double-click / argv)
  useEffect(() => {
    if (typeof window.api?.onFileOpenRequest !== 'function') return
    window.api.onFileOpenRequest(({ document, filePath }) => {
      useFamilyTreeStore.getState().loadDocument(document, filePath)
    })
  }, [])

  // Auto-save
  useEffect(() => {
    if (!isDirty || !filePath || !doc) return
    if (autoSaveTimer) clearTimeout(autoSaveTimer)
    autoSaveTimer = setTimeout(async () => {
      try {
        await window.api.saveFile(doc, filePath)
        markSaved(filePath)
      } catch (err) {
        console.warn('Auto-save failed:', err)
      }
    }, AUTOSAVE_DEBOUNCE_MS)
    return () => { if (autoSaveTimer) clearTimeout(autoSaveTimer) }
  }, [isDirty, filePath, doc, markSaved])

  // Window title
  useEffect(() => {
    document.title = doc
      ? `${doc.meta.title}${isDirty ? ' •' : ''} — Family Tree`
      : 'Family Tree'
  }, [doc?.meta.title, isDirty])

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-white">
      <Toolbar />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar />

        {/* Main content — swaps between views */}
        {viewMode === 'list' ? <ListView /> : viewMode === 'timeline' ? <TimelineView /> : <FamilyTreeCanvas />}

        <PersonDetail />
      </div>

      {/* Global overlays */}
      <CommandPalette />
      <AddPersonDialog />
      <AddRelationshipDialog />
      <NewDocumentDialog />
      <ImportGedcomDialog />
      <PasteImportDialog />
      <EditRelationshipDialog />
      <QuickAddDialog />
    </div>
  )
}
