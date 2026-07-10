import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { produce } from 'immer'
import type { FamilyTreeDocument } from '@shared/types/family-tree'
import { createNewDocument } from '@shared/types/family-tree'
import type { Person, PersonId } from '@shared/types/person'
import type { Relationship, RelationshipId } from '@shared/types/relationship'
import type { FilterState } from '@shared/types/filters'
import { DEFAULT_FILTERS } from '@shared/types/filters'
import { generatePersonId, generateRelationshipId } from '../lib/id-gen'
import { computeGenerations } from '../lib/generation-calc'
import { useHistoryStore } from './history-store'

interface FamilyTreeStore {
  // Core data
  document: FamilyTreeDocument | null
  isDirty: boolean
  filePath: string | null

  // Selection
  selectedPersonId: PersonId | null
  selectedRelationshipId: RelationshipId | null

  // Filters
  filters: FilterState

  // Document lifecycle
  newDocument: (title: string) => void
  loadDocument: (doc: FamilyTreeDocument, filePath: string) => void
  markSaved: (filePath: string) => void

  // Person CRUD
  addPerson: (person: Omit<Person, 'id' | 'generation'>) => PersonId
  updatePerson: (id: PersonId, patch: Partial<Omit<Person, 'id'>>) => void
  deletePerson: (id: PersonId) => void

  // Relationship CRUD
  addRelationship: (rel: Omit<Relationship, 'id'>) => RelationshipId
  updateRelationship: (id: RelationshipId, patch: Partial<Omit<Relationship, 'id'>>) => void
  deleteRelationship: (id: RelationshipId) => void

  // Selection
  selectPerson: (id: PersonId | null) => void
  selectRelationship: (id: RelationshipId | null) => void

  // Filters
  setFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void
  resetFilters: () => void

  // Settings
  updateSettings: (patch: Partial<FamilyTreeDocument['settings']>) => void
  updateMeta: (patch: Partial<FamilyTreeDocument['meta']>) => void
  setRootPerson: (id: PersonId) => void
}

// Helper: re-compute generation numbers after structural changes
function recomputeGenerations(doc: FamilyTreeDocument): void {
  const generations = computeGenerations(
    doc.persons,
    doc.relationships,
    doc.meta.rootPersonId
  )
  Object.entries(generations).forEach(([id, gen]) => {
    if (doc.persons[id]) {
      doc.persons[id].generation = gen
    }
  })
}

export const useFamilyTreeStore = create<FamilyTreeStore>()(
  subscribeWithSelector((set, get) => ({
    document: null,
    isDirty: false,
    filePath: null,
    selectedPersonId: null,
    selectedRelationshipId: null,
    filters: { ...DEFAULT_FILTERS },

    newDocument: (title) => {
      const doc = createNewDocument(title)
      set({ document: doc, isDirty: false, filePath: null, selectedPersonId: null })
    },

    loadDocument: (doc, filePath) => {
      // Recompute generation numbers on load
      recomputeGenerations(doc)
      set({ document: doc, filePath, isDirty: false, selectedPersonId: null, filters: { ...DEFAULT_FILTERS } })
    },

    markSaved: (filePath) => {
      set({ isDirty: false, filePath })
    },

    addPerson: (personData) => {
      const id = generatePersonId()
      const { document } = get()
      if (!document) throw new Error('No document open')

      // Push to history before mutating
      useHistoryStore.getState().push(document)

      set((state) =>
        produce(state, (draft) => {
          if (!draft.document) return
          draft.document.persons[id] = { ...personData, id }
          // If this is the first person, set as root
          if (Object.keys(draft.document.persons).length === 1) {
            draft.document.meta.rootPersonId = id
          }
          recomputeGenerations(draft.document)
          draft.document.meta.updatedAt = new Date().toISOString()
          draft.isDirty = true
        })
      )
      return id
    },

    updatePerson: (id, patch) => {
      const { document } = get()
      if (!document) return
      useHistoryStore.getState().push(document)

      set((state) =>
        produce(state, (draft) => {
          if (!draft.document?.persons[id]) return
          Object.assign(draft.document.persons[id], patch)
          draft.document.meta.updatedAt = new Date().toISOString()
          draft.isDirty = true
        })
      )
    },

    deletePerson: (id) => {
      const { document } = get()
      if (!document) return
      useHistoryStore.getState().push(document)

      set((state) =>
        produce(state, (draft) => {
          if (!draft.document) return
          delete draft.document.persons[id]
          // Remove all relationships involving this person
          Object.keys(draft.document.relationships).forEach((relId) => {
            const rel = draft.document!.relationships[relId]
            if (rel.person1Id === id || rel.person2Id === id) {
              delete draft.document!.relationships[relId]
            }
          })
          // Clear root if deleted
          if (draft.document.meta.rootPersonId === id) {
            const ids = Object.keys(draft.document.persons)
            draft.document.meta.rootPersonId = ids[0] ?? undefined
          }
          recomputeGenerations(draft.document)
          draft.document.meta.updatedAt = new Date().toISOString()
          draft.isDirty = true
        })
      )

      // Deselect if deleted person was selected
      if (get().selectedPersonId === id) {
        set({ selectedPersonId: null })
      }
    },

    addRelationship: (relData) => {
      const id = generateRelationshipId()
      const { document } = get()
      if (!document) throw new Error('No document open')
      useHistoryStore.getState().push(document)

      set((state) =>
        produce(state, (draft) => {
          if (!draft.document) return
          draft.document.relationships[id] = { ...relData, id }
          recomputeGenerations(draft.document)
          draft.document.meta.updatedAt = new Date().toISOString()
          draft.isDirty = true
        })
      )
      return id
    },

    updateRelationship: (id, patch) => {
      const { document } = get()
      if (!document) return
      useHistoryStore.getState().push(document)

      set((state) =>
        produce(state, (draft) => {
          if (!draft.document?.relationships[id]) return
          Object.assign(draft.document.relationships[id], patch)
          draft.document.meta.updatedAt = new Date().toISOString()
          draft.isDirty = true
        })
      )
    },

    deleteRelationship: (id) => {
      const { document } = get()
      if (!document) return
      useHistoryStore.getState().push(document)

      set((state) =>
        produce(state, (draft) => {
          if (!draft.document) return
          delete draft.document.relationships[id]
          recomputeGenerations(draft.document)
          draft.document.meta.updatedAt = new Date().toISOString()
          draft.isDirty = true
        })
      )
    },

    selectPerson: (id) => set({ selectedPersonId: id, selectedRelationshipId: null }),
    selectRelationship: (id) => set({ selectedRelationshipId: id, selectedPersonId: null }),

    setFilter: (key, value) =>
      set((state) =>
        produce(state, (draft) => {
          ;(draft.filters as FilterState)[key] = value as FilterState[typeof key]
        })
      ),

    resetFilters: () => set({ filters: { ...DEFAULT_FILTERS } }),

    updateSettings: (patch) =>
      set((state) =>
        produce(state, (draft) => {
          if (!draft.document) return
          Object.assign(draft.document.settings, patch)
          draft.isDirty = true
        })
      ),

    updateMeta: (patch) =>
      set((state) =>
        produce(state, (draft) => {
          if (!draft.document) return
          Object.assign(draft.document.meta, patch)
          draft.isDirty = true
        })
      ),

    setRootPerson: (id) => {
      set((state) =>
        produce(state, (draft) => {
          if (!draft.document || !draft.document.persons[id]) return
          draft.document.meta.rootPersonId = id
          recomputeGenerations(draft.document)
          draft.document.meta.updatedAt = new Date().toISOString()
          draft.isDirty = true
        })
      )
    }
  }))
)
