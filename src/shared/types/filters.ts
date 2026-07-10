import type { PersonId, Gender, VitalStatus } from './person'

export interface GenerationRange {
  min: number
  max: number
}

export interface YearRange {
  start: number
  end: number
}

export interface FilterState {
  searchQuery: string
  generations: GenerationRange | null // null = no filter
  surnames: string[] // Empty = all surnames shown
  branchAncestorId: PersonId | null // Show only descendants of this person
  ancestorBranchId: PersonId | null // Show only ancestors of this person
  nuclearFamilyPersonId: PersonId | null // Show person + parents + spouses + children
  vitalStatus: VitalStatus | 'all'
  genders: Gender[] // Empty = all genders
  birthYearRange: YearRange | null
  showOnlyWithPhotos: boolean
  highlightMode: boolean // true = dim non-matches instead of hiding them
}

export const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  generations: null,
  surnames: [],
  branchAncestorId: null,
  ancestorBranchId: null,
  nuclearFamilyPersonId: null,
  vitalStatus: 'all',
  genders: [],
  birthYearRange: null,
  showOnlyWithPhotos: false,
  highlightMode: false
}
