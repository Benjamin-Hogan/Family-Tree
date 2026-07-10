import { create } from 'zustand'
import type { PersonId } from '@shared/types/person'

export type ActiveDialog =
  | 'addPerson'
  | 'quickAdd'
  | 'addRelationship'
  | 'editRelationship'
  | 'export'
  | 'importGedcom'
  | 'pasteImport'
  | 'settings'
  | 'newDocument'
  | null

export type Theme = 'light' | 'dark' | 'system'
export type ViewMode = 'tree' | 'list' | 'timeline'

export interface AddPersonContext {
  relatedPersonId: PersonId
  relationType: 'child' | 'parent' | 'spouse'
}

interface UIStore {
  sidebarOpen: boolean
  detailPanelOpen: boolean
  theme: Theme
  minimapVisible: boolean
  activeDialog: ActiveDialog
  editingPersonId: string | null
  editingRelationshipId: string | null
  cutMode: boolean
  viewMode: ViewMode
  commandPaletteOpen: boolean

  // Context for "Add Child / Spouse / Parent" from a node — pre-fills the form
  addPersonContext: AddPersonContext | null

  // Navigation history (back/forward through selected persons)
  navHistory: PersonId[]
  navIndex: number

  setSidebarOpen: (v: boolean) => void
  setDetailPanelOpen: (v: boolean) => void
  setTheme: (t: Theme) => void
  setMinimapVisible: (v: boolean) => void
  openDialog: (d: ActiveDialog, options?: { editingPersonId?: string; editingRelationshipId?: string }) => void
  closeDialog: () => void
  toggleSidebar: () => void
  toggleCutMode: () => void
  setViewMode: (m: ViewMode) => void
  setCommandPaletteOpen: (v: boolean) => void
  setAddPersonContext: (ctx: AddPersonContext | null) => void

  // Navigation
  pushNav: (id: PersonId) => void
  navBack: () => PersonId | null
  navForward: () => PersonId | null
  canNavBack: () => boolean
  canNavForward: () => boolean
}

export const useUIStore = create<UIStore>((set, get) => ({
  sidebarOpen: true,
  detailPanelOpen: false,
  theme: 'system',
  minimapVisible: true,
  activeDialog: null,
  editingPersonId: null,
  editingRelationshipId: null,
  cutMode: false,
  viewMode: 'tree',
  commandPaletteOpen: false,
  addPersonContext: null,
  navHistory: [],
  navIndex: -1,

  setSidebarOpen: (v) => set({ sidebarOpen: v }),
  setDetailPanelOpen: (v) => set({ detailPanelOpen: v }),
  setTheme: (t) => set({ theme: t }),
  setMinimapVisible: (v) => set({ minimapVisible: v }),
  openDialog: (d, options) =>
    set({
      activeDialog: d,
      editingPersonId: options?.editingPersonId ?? null,
      editingRelationshipId: options?.editingRelationshipId ?? null
    }),
  closeDialog: () => set({ activeDialog: null, editingPersonId: null, editingRelationshipId: null }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleCutMode: () => set((s) => ({ cutMode: !s.cutMode })),
  setViewMode: (m) => set({ viewMode: m }),
  setCommandPaletteOpen: (v) => set({ commandPaletteOpen: v }),
  setAddPersonContext: (ctx) => set({ addPersonContext: ctx }),

  pushNav: (id) =>
    set((s) => {
      // If we're not at the end, truncate forward history
      const base = s.navHistory.slice(0, s.navIndex + 1)
      // Don't push duplicate of current
      if (base[base.length - 1] === id) return {}
      const next = [...base, id].slice(-50) // cap at 50
      return { navHistory: next, navIndex: next.length - 1 }
    }),

  navBack: () => {
    const { navHistory, navIndex } = get()
    if (navIndex <= 0) return null
    const newIndex = navIndex - 1
    set({ navIndex: newIndex })
    return navHistory[newIndex]
  },

  navForward: () => {
    const { navHistory, navIndex } = get()
    if (navIndex >= navHistory.length - 1) return null
    const newIndex = navIndex + 1
    set({ navIndex: newIndex })
    return navHistory[newIndex]
  },

  canNavBack: () => get().navIndex > 0,
  canNavForward: () => get().navIndex < get().navHistory.length - 1
}))
