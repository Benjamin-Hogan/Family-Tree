import type { Person, PersonId } from './person'
import type { Relationship, RelationshipId } from './relationship'

export interface TreeSettings {
  showPhotos: boolean
  showDates: boolean
  colorByGeneration: boolean
  generationColors: string[] // Hex values, index = generation number
  defaultLayout: 'topDown' | 'leftRight'
  nodeSpacingX: number // Horizontal spacing between nodes (ELK param)
  nodeSpacingY: number // Vertical spacing between generations
}

export interface FamilyTreeDocument {
  version: '1.0'
  meta: {
    title: string // "Hogan Family Tree"
    createdAt: string // ISO 8601
    updatedAt: string
    rootPersonId?: PersonId // "Home" person for layout centering
    description?: string
    defaultSurname?: string // Pre-fill surname in Add Person form
  }
  persons: Record<PersonId, Person>
  relationships: Record<RelationshipId, Relationship>
  settings: TreeSettings
}

export const DEFAULT_SETTINGS: TreeSettings = {
  showPhotos: true,
  showDates: true,
  colorByGeneration: true,
  generationColors: [
    '#3b82f6', // generation 0 (root) - blue
    '#8b5cf6', // generation 1 - purple
    '#ec4899', // generation 2 - pink
    '#f97316', // generation 3 - orange
    '#10b981', // generation 4 - emerald
    '#06b6d4', // generation 5 - cyan
    '#84cc16', // generation 6 - lime
    '#f59e0b', // generation 7 - amber
  ],
  defaultLayout: 'topDown',
  nodeSpacingX: 50,
  nodeSpacingY: 80
}

export function createNewDocument(title: string): FamilyTreeDocument {
  const now = new Date().toISOString()
  return {
    version: '1.0',
    meta: {
      title,
      createdAt: now,
      updatedAt: now
    },
    persons: {},
    relationships: {},
    settings: { ...DEFAULT_SETTINGS }
  }
}
