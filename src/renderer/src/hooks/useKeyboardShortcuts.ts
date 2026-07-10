import { useEffect } from 'react'
import { useFamilyTreeStore } from '../store/family-tree-store'
import { useHistoryStore } from '../store/history-store'
import { useUIStore } from '../store/ui-store'
import { useWindowApi } from './useWindowApi'

export function useKeyboardShortcuts() {
  const api = useWindowApi()
  const { document: doc, isDirty, filePath, loadDocument, markSaved } = useFamilyTreeStore()
  const historyStore = useHistoryStore()
  const { openDialog, toggleSidebar } = useUIStore()

  useEffect(() => {
    const handler = async (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey

      if (ctrl && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        if (historyStore.canUndo) {
          const prev = historyStore.undo()
          if (prev) loadDocument(prev, filePath ?? '')
        }
      }

      if (ctrl && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault()
        if (historyStore.canRedo && doc) {
          const next = historyStore.redo(doc)
          if (next) loadDocument(next, filePath ?? '')
        }
      }

      if (ctrl && e.key === 's') {
        e.preventDefault()
        if (doc && isDirty) {
          if (filePath) {
            await api.saveFile(doc, filePath)
            markSaved(filePath)
          } else {
            const savedPath = await api.saveFileAs(doc)
            if (savedPath) markSaved(savedPath)
          }
        }
      }

      if (ctrl && e.key === 'n') {
        e.preventDefault()
        openDialog('newDocument')
      }

      if (ctrl && e.key === 'o') {
        e.preventDefault()
        const result = await api.openFile()
        if (result) loadDocument(result.document, result.filePath)
      }

      if (ctrl && e.key === 'f') {
        e.preventDefault()
        toggleSidebar()
      }

      if (ctrl && e.key === 'p') {
        e.preventDefault()
        openDialog('addPerson')
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [doc, isDirty, filePath, historyStore, api, loadDocument, markSaved, openDialog, toggleSidebar])
}
