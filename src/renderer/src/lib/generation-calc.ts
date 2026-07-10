import type { Person, PersonId } from '@shared/types/person'
import type { Relationship, RelationshipId } from '@shared/types/relationship'

/**
 * Compute generation numbers for all persons using BFS.
 * Generation 0 = root person (or the person with no parents if no root set).
 * Generation increases going DOWN (children are +1 from parents).
 * Ancestors of root get negative generation numbers.
 */
export function computeGenerations(
  persons: Record<PersonId, Person>,
  relationships: Record<RelationshipId, Relationship>,
  rootPersonId?: PersonId
): Record<PersonId, number> {
  const generations: Record<PersonId, number> = {}
  const ids = Object.keys(persons)

  if (ids.length === 0) return {}

  // Find starting person
  let startId = rootPersonId
  if (!startId || !persons[startId]) {
    // Pick the person with no parents as root
    startId = findPersonWithNoParents(ids, relationships) ?? ids[0]
  }

  // BFS outward from startId
  const queue: Array<{ id: PersonId; gen: number }> = [{ id: startId, gen: 0 }]
  const visited = new Set<PersonId>()

  while (queue.length > 0) {
    const { id, gen } = queue.shift()!
    if (visited.has(id)) continue
    visited.add(id)
    generations[id] = gen

    for (const rel of Object.values(relationships)) {
      if (rel.type === 'parentChild') {
        if (rel.person1Id === id && !visited.has(rel.person2Id)) {
          // id is parent → child gets gen+1
          queue.push({ id: rel.person2Id, gen: gen + 1 })
        } else if (rel.person2Id === id && !visited.has(rel.person1Id)) {
          // id is child → parent gets gen-1
          queue.push({ id: rel.person1Id, gen: gen - 1 })
        }
      } else if (rel.type === 'spouse') {
        if (rel.person1Id === id && !visited.has(rel.person2Id)) {
          queue.push({ id: rel.person2Id, gen })
        } else if (rel.person2Id === id && !visited.has(rel.person1Id)) {
          queue.push({ id: rel.person1Id, gen })
        }
      }
    }
  }

  // Handle disconnected persons (not reached via BFS)
  for (const id of ids) {
    if (!visited.has(id)) {
      generations[id] = 0
    }
  }

  return generations
}

function findPersonWithNoParents(
  ids: PersonId[],
  relationships: Record<RelationshipId, Relationship>
): PersonId | undefined {
  const hasParent = new Set<PersonId>()
  for (const rel of Object.values(relationships)) {
    if (rel.type === 'parentChild') {
      hasParent.add(rel.person2Id)
    }
  }
  return ids.find((id) => !hasParent.has(id))
}
