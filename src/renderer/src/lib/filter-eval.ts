/**
 * Shared filter evaluation.
 *
 * The canvas (useFilteredTree) and the exporter both need to answer the same
 * question — "which people match the current filters?" — so the predicate lives
 * here once instead of being duplicated. `computeVisiblePersonIds` is what the
 * "export current view" scope uses to slice one side of the family out of the
 * full document.
 */

import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { FilterState } from '@shared/types/filters'
import type { Person, PersonId } from '@shared/types/person'
import { getDescendants, getAncestors, getParents, getSpouses, getChildren, getSiblings } from './branch-calc'
import { getProfilePhotoAttachment } from './attachments'

export function personMatchesFilters(
  person: Person,
  filters: FilterState,
  branchSet: Set<PersonId> | null,
  ancestorSet: Set<PersonId> | null,
  nuclearSet: Set<PersonId> | null
): boolean {
  // Search query
  if (filters.searchQuery) {
    const q = filters.searchQuery.toLowerCase()
    const searchable = [
      person.firstName,
      person.middleName,
      person.lastName,
      person.maidenName,
      person.nickname,
      person.occupation,
      person.birthPlace,
      person.deathPlace,
      person.notes
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    if (!searchable.includes(q)) return false
  }

  // Generation filter
  if (filters.generations && person.generation !== undefined) {
    if (person.generation < filters.generations.min || person.generation > filters.generations.max) {
      return false
    }
  }

  // Surname filter
  if (filters.surnames.length > 0) {
    const surnames = [person.lastName, person.maidenName].filter(Boolean)
    if (!surnames.some((s) => filters.surnames.includes(s!))) return false
  }

  // Branch filter (descendants)
  if (branchSet !== null && !branchSet.has(person.id)) return false

  // Ancestor filter
  if (ancestorSet !== null && !ancestorSet.has(person.id)) return false

  // Nuclear family filter
  if (nuclearSet !== null && !nuclearSet.has(person.id)) return false

  // Vital status
  if (filters.vitalStatus !== 'all' && person.vitalStatus !== filters.vitalStatus) return false

  // Gender
  if (filters.genders.length > 0 && !filters.genders.includes(person.gender)) return false

  // Birth year range
  if (filters.birthYearRange && person.birthDate?.year !== undefined) {
    const year = person.birthDate.year
    if (year < filters.birthYearRange.start || year > filters.birthYearRange.end) return false
  }

  // Photos only
  if (filters.showOnlyWithPhotos && !getProfilePhotoAttachment(person)) return false

  return true
}

/** Build the branch/ancestor/nuclear membership sets implied by the grouping filters. */
export function buildGroupingSets(
  document: FamilyTreeDocument,
  filters: FilterState
): {
  branchSet: Set<PersonId> | null
  ancestorSet: Set<PersonId> | null
  nuclearSet: Set<PersonId> | null
} {
  const rels = document.relationships

  const branchSet = filters.branchAncestorId
    ? getDescendants(filters.branchAncestorId, rels)
    : null

  const ancestorSet = filters.ancestorBranchId
    ? getAncestors(filters.ancestorBranchId, rels)
    : null

  let nuclearSet: Set<PersonId> | null = null
  if (filters.nuclearFamilyPersonId) {
    const id = filters.nuclearFamilyPersonId
    nuclearSet = new Set<PersonId>([id])
    getParents(id, rels).forEach((p) => nuclearSet!.add(p))
    getSpouses(id, rels).forEach((s) => nuclearSet!.add(s))
    getChildren(id, rels).forEach((c) => nuclearSet!.add(c))
    getSiblings(id, rels).forEach((s) => nuclearSet!.add(s))
  }

  return { branchSet, ancestorSet, nuclearSet }
}

/**
 * The set of person IDs that PASS the current filters — i.e. the people the user
 * is actually looking at. Used both to render the canvas and to export just one
 * side of the family. (Highlight mode is ignored here: a dimmed non-match is not
 * part of "the current view" for export purposes.)
 */
export function computeVisiblePersonIds(
  document: FamilyTreeDocument,
  filters: FilterState
): Set<PersonId> {
  const { branchSet, ancestorSet, nuclearSet } = buildGroupingSets(document, filters)
  const ids = new Set<PersonId>()
  for (const person of Object.values(document.persons)) {
    if (personMatchesFilters(person, filters, branchSet, ancestorSet, nuclearSet)) {
      ids.add(person.id)
    }
  }
  return ids
}
