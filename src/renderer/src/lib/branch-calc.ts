import type { PersonId } from '@shared/types/person'
import type { Relationship, RelationshipId } from '@shared/types/relationship'

/**
 * Get all descendants of a person (including the person themselves).
 * Traverses parent→child relationships downward.
 */
export function getDescendants(
  ancestorId: PersonId,
  relationships: Record<RelationshipId, Relationship>
): Set<PersonId> {
  const result = new Set<PersonId>([ancestorId])
  const queue = [ancestorId]

  while (queue.length > 0) {
    const current = queue.shift()!
    for (const rel of Object.values(relationships)) {
      if (rel.type === 'parentChild' && rel.person1Id === current) {
        const childId = rel.person2Id
        if (!result.has(childId)) {
          result.add(childId)
          queue.push(childId)
        }
      }
    }
  }

  return result
}

/**
 * Get all ancestors of a person (including the person themselves).
 * Traverses child→parent relationships upward.
 */
export function getAncestors(
  descendantId: PersonId,
  relationships: Record<RelationshipId, Relationship>
): Set<PersonId> {
  const result = new Set<PersonId>([descendantId])
  const queue = [descendantId]

  while (queue.length > 0) {
    const current = queue.shift()!
    for (const rel of Object.values(relationships)) {
      if (rel.type === 'parentChild' && rel.person2Id === current) {
        const parentId = rel.person1Id
        if (!result.has(parentId)) {
          result.add(parentId)
          queue.push(parentId)
        }
      }
    }
  }

  return result
}

/**
 * Get direct parents of a person.
 */
export function getParents(
  personId: PersonId,
  relationships: Record<RelationshipId, Relationship>
): PersonId[] {
  return Object.values(relationships)
    .filter((r) => r.type === 'parentChild' && r.person2Id === personId)
    .map((r) => r.person1Id)
}

/**
 * Get direct children of a person.
 */
export function getChildren(
  personId: PersonId,
  relationships: Record<RelationshipId, Relationship>
): PersonId[] {
  return Object.values(relationships)
    .filter((r) => r.type === 'parentChild' && r.person1Id === personId)
    .map((r) => r.person2Id)
}

/**
 * Get spouses of a person.
 */
export function getSpouses(
  personId: PersonId,
  relationships: Record<RelationshipId, Relationship>
): PersonId[] {
  return Object.values(relationships)
    .filter((r) => r.type === 'spouse' && (r.person1Id === personId || r.person2Id === personId))
    .map((r) => (r.person1Id === personId ? r.person2Id : r.person1Id))
}

/**
 * Get siblings (people who share at least one parent).
 */
export function getSiblings(
  personId: PersonId,
  relationships: Record<RelationshipId, Relationship>
): PersonId[] {
  const parents = getParents(personId, relationships)
  const siblingSet = new Set<PersonId>()
  for (const parentId of parents) {
    const children = getChildren(parentId, relationships)
    children.forEach((c) => {
      if (c !== personId) siblingSet.add(c)
    })
  }
  return Array.from(siblingSet)
}
