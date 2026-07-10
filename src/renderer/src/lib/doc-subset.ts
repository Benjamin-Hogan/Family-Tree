/**
 * Slice a family tree down to a chosen set of people.
 *
 * This is what powers "export only this person's side of the family": pick the
 * people (usually the current filtered view), and produce a self-contained
 * document containing just them plus the relationships that connect them. The
 * result imports cleanly into Ancestry/GEDCOM tools as its own small tree.
 */

import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { PersonId } from '@shared/types/person'
import type { Person } from '@shared/types/person'
import type { Relationship, RelationshipId } from '@shared/types/relationship'

/**
 * Return a new document containing only `personIds`, and only the relationships
 * whose BOTH endpoints are in that set (dangling half-relationships are dropped
 * so the export never references a missing person).
 *
 * The root person is preserved when still present; otherwise it falls back to
 * any surviving person so the recipient's tree still has a sensible anchor.
 * Generation numbers are left as-is on each Person — the loader recomputes them.
 */
export function subsetDocument(
  document: FamilyTreeDocument,
  personIds: Set<PersonId>
): FamilyTreeDocument {
  const persons: Record<PersonId, Person> = {}
  for (const id of personIds) {
    const p = document.persons[id]
    if (p) persons[id] = { ...p }
  }

  const relationships: Record<RelationshipId, Relationship> = {}
  for (const [relId, rel] of Object.entries(document.relationships)) {
    if (personIds.has(rel.person1Id) && personIds.has(rel.person2Id)) {
      relationships[relId] = { ...rel }
    }
  }

  const keptRoot =
    document.meta.rootPersonId && persons[document.meta.rootPersonId]
      ? document.meta.rootPersonId
      : Object.keys(persons)[0]

  return {
    ...document,
    meta: {
      ...document.meta,
      rootPersonId: keptRoot,
      updatedAt: new Date().toISOString()
    },
    persons,
    relationships,
    settings: { ...document.settings }
  }
}
