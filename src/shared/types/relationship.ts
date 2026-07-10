import type { PersonId, PartialDate } from './person'

export type RelationshipId = string // "r_xyz789"

// How a child is related to their parents
export type ParentChildType = 'biological' | 'adoptive' | 'step' | 'foster' | 'legal'

export interface Relationship {
  id: RelationshipId
  type: 'parentChild' | 'spouse'
  // parentChild: person1Id = parent, person2Id = child
  // spouse: person1Id ↔ person2Id (bidirectional)
  person1Id: PersonId
  person2Id: PersonId
  // parentChild-specific
  parentChildType?: ParentChildType
  // spouse-specific
  marriageDate?: PartialDate
  marriagePlace?: string
  divorced?: boolean
  divorceDate?: PartialDate
  // Common
  notes?: string
}
