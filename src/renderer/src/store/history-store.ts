import { create } from 'zustand'
import type { FamilyTreeDocument } from '@shared/types/family-tree'
import { MAX_UNDO_STEPS } from '@shared/constants'

interface HistoryStore {
  past: FamilyTreeDocument[]
  future: FamilyTreeDocument[]
  canUndo: boolean
  canRedo: boolean
  push: (doc: FamilyTreeDocument) => void
  undo: () => FamilyTreeDocument | undefined
  redo: (current: FamilyTreeDocument) => FamilyTreeDocument | undefined
  clear: () => void
}

// Deep clone to prevent mutation of stored snapshots
function cloneDoc(doc: FamilyTreeDocument): FamilyTreeDocument {
  return JSON.parse(JSON.stringify(doc))
}

export const useHistoryStore = create<HistoryStore>((set, get) => ({
  past: [],
  future: [],
  canUndo: false,
  canRedo: false,

  push: (doc) => {
    set((state) => {
      const past = [...state.past, cloneDoc(doc)].slice(-MAX_UNDO_STEPS)
      return { past, future: [], canUndo: past.length > 0, canRedo: false }
    })
  },

  undo: () => {
    const { past, future } = get()
    if (past.length === 0) return undefined
    const previous = past[past.length - 1]
    const newPast = past.slice(0, -1)
    set({
      past: newPast,
      future: [...future],
      canUndo: newPast.length > 0,
      canRedo: true
    })
    return cloneDoc(previous)
  },

  redo: (current) => {
    const { past, future } = get()
    if (future.length === 0) return undefined
    const next = future[future.length - 1]
    const newFuture = future.slice(0, -1)
    set({
      past: [...past, cloneDoc(current)],
      future: newFuture,
      canUndo: true,
      canRedo: newFuture.length > 0
    })
    return cloneDoc(next)
  },

  clear: () => set({ past: [], future: [], canUndo: false, canRedo: false })
}))
