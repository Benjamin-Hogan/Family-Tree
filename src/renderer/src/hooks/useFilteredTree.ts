import { useMemo } from 'react'
import type { Node, Edge } from '@xyflow/react'
import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { FilterState } from '@shared/types/filters'
import type { Person, PersonId } from '@shared/types/person'
import type { Relationship } from '@shared/types/relationship'
import { getDescendants, getAncestors, getParents, getSpouses, getChildren, getSiblings } from '../lib/branch-calc'
import { personMatchesFilters } from '../lib/filter-eval'
import { DEFAULT_NODE_WIDTH, DEFAULT_NODE_HEIGHT } from '@shared/constants'

export interface PersonNodeData extends Record<string, unknown> {
  person: Person
  isSelected: boolean
  dimmed: boolean
  generationColor: string
}

export interface RelationshipEdgeData extends Record<string, unknown> {
  relationship: Relationship
  isSelected: boolean
}

function getGenerationColor(gen: number, colors: string[]): string {
  const idx = Math.abs(gen ?? 0) % colors.length
  return colors[idx] ?? '#94a3b8'
}

/**
 * Derives ReactFlow nodes and edges from the document and active filters.
 * Returns arrays ready to pass directly to <ReactFlow>.
 */
export function useFilteredTree(
  document: FamilyTreeDocument | null,
  filters: FilterState,
  selectedPersonId: string | null,
  selectedRelationshipId: string | null
): { nodes: Node<PersonNodeData>[]; edges: Edge<RelationshipEdgeData>[] } {
  const branchSet = useMemo(() => {
    if (!filters.branchAncestorId || !document) return null
    return getDescendants(filters.branchAncestorId, document.relationships)
  }, [filters.branchAncestorId, document?.relationships])

  const ancestorSet = useMemo(() => {
    if (!filters.ancestorBranchId || !document) return null
    return getAncestors(filters.ancestorBranchId, document.relationships)
  }, [filters.ancestorBranchId, document?.relationships])

  const nuclearSet = useMemo(() => {
    if (!filters.nuclearFamilyPersonId || !document) return null
    const id = filters.nuclearFamilyPersonId
    const rels = document.relationships
    const members = new Set<PersonId>([id])
    getParents(id, rels).forEach((p) => members.add(p))
    getSpouses(id, rels).forEach((s) => members.add(s))
    getChildren(id, rels).forEach((c) => members.add(c))
    getSiblings(id, rels).forEach((s) => members.add(s))
    return members
  }, [filters.nuclearFamilyPersonId, document?.relationships])

  return useMemo(() => {
    if (!document) return { nodes: [], edges: [] }

    const { persons, relationships, settings } = document
    const colors = settings.generationColors

    // Determine which persons pass filters
    const visiblePersonIds = new Set<PersonId>()
    const dimmedPersonIds = new Set<PersonId>()

    for (const person of Object.values(persons)) {
      const passes = personMatchesFilters(person, filters, branchSet, ancestorSet, nuclearSet)
      if (passes) {
        visiblePersonIds.add(person.id)
      } else if (filters.highlightMode) {
        dimmedPersonIds.add(person.id)
      }
    }

    // Build nodes
    const nodes: Node<PersonNodeData>[] = Object.values(persons).map((person) => {
      const isHidden = !visiblePersonIds.has(person.id) && !dimmedPersonIds.has(person.id)
      const isDimmed = dimmedPersonIds.has(person.id)

      return {
        id: person.id,
        type: 'personNode',
        position: { x: 0, y: 0 }, // ELK will override these
        width: DEFAULT_NODE_WIDTH,
        height: DEFAULT_NODE_HEIGHT,
        data: {
          person,
          isSelected: person.id === selectedPersonId,
          dimmed: isDimmed,
          generationColor: settings.colorByGeneration
            ? getGenerationColor(person.generation ?? 0, colors)
            : '#94a3b8'
        },
        hidden: isHidden,
        className: isDimmed ? 'dimmed' : undefined
      }
    })

    // Build edges
    const edges: Edge<RelationshipEdgeData>[] = Object.values(relationships).map((rel) => {
      const sourceHidden =
        !visiblePersonIds.has(rel.person1Id) && !dimmedPersonIds.has(rel.person1Id)
      const targetHidden =
        !visiblePersonIds.has(rel.person2Id) && !dimmedPersonIds.has(rel.person2Id)

      return {
        id: rel.id,
        source: rel.person1Id,
        target: rel.person2Id,
        type: rel.type === 'spouse' ? 'spouseEdge' : 'parentChildEdge',
        data: {
          relationship: rel,
          isSelected: rel.id === selectedRelationshipId
        },
        hidden: sourceHidden || targetHidden,
        animated: rel.type === 'spouse' ? false : undefined
      }
    })

    return { nodes, edges }
  }, [document, filters, branchSet, ancestorSet, nuclearSet, selectedPersonId, selectedRelationshipId])
}
