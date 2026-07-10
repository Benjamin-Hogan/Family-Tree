/**
 * useElkLayout — now powered by our custom family-tree layout engine
 * (family-layout.ts) instead of ELK.
 *
 * ELK's layered algorithm treats every node independently and has no concept
 * of a "couple", causing spouses to end up far apart in large families.
 * The custom engine guarantees:
 *   • Spouses adjacent (positioned as a unit)
 *   • Parents centred above their children
 *   • Zero overlap in the output
 */

import { useEffect, useState, useCallback, useRef } from 'react'
import type { Node, Edge } from '@xyflow/react'
import { DEFAULT_NODE_WIDTH, DEFAULT_NODE_HEIGHT } from '@shared/constants'
import { computeFamilyLayout } from '../lib/family-layout'

const H_GAP       = 40   // gap between sibling family units
const COUPLE_GAP  = 24   // gap between two spouses
const V_GAP       = 120  // gap between generation layers

export interface LayoutOptions {
  nodeSpacingX?: number
  nodeSpacingY?: number
  rootPersonId?: string
}

export function useElkLayout(
  nodes: Node[],
  edges: Edge[],
  options: LayoutOptions = {}
): {
  layoutedNodes: Node[]
  layoutedEdges: Edge[]
  isLayouting: boolean
} {
  const [layoutedNodes, setLayoutedNodes] = useState<Node[]>(nodes)
  const [layoutedEdges, setLayoutedEdges] = useState<Edge[]>(edges)
  const [isLayouting, setIsLayouting]     = useState(false)

  const prevStructureKey = useRef('')

  const runLayout = useCallback(() => {
    if (nodes.length === 0) {
      setLayoutedNodes([])
      setLayoutedEdges([])
      return
    }

    setIsLayouting(true)

    // Run in a microtask so the spinner renders before the (sync) work starts
    setTimeout(() => {
      try {
        const positions = computeFamilyLayout(
          nodes,
          edges,
          {
            nodeWidth:  DEFAULT_NODE_WIDTH,
            nodeHeight: DEFAULT_NODE_HEIGHT,
            hGap:       options.nodeSpacingX ?? H_GAP,
            coupleGap:  COUPLE_GAP,
            vGap:       options.nodeSpacingY ?? V_GAP
          },
          options.rootPersonId
        )

        setLayoutedNodes(
          nodes.map(n => {
            const pos = positions.get(n.id)
            return pos ? { ...n, position: pos } : n
          })
        )
        setLayoutedEdges(edges)
      } catch (err) {
        console.error('Family layout error:', err)
        setLayoutedNodes(nodes)
        setLayoutedEdges(edges)
      } finally {
        setIsLayouting(false)
      }
    }, 0)
  }, [nodes, edges, options.nodeSpacingX, options.nodeSpacingY, options.rootPersonId])

  useEffect(() => {
    // Re-run layout when the VISIBLE graph structure changes (which nodes/edges
    // are shown, their IDs) or the root person changes. Filtering toggles the
    // `hidden` flag rather than adding/removing nodes, so the key must track
    // visibility — otherwise the tree keeps stale positions and leaves gaps
    // instead of re-centering and re-ordering around the filtered set.
    const structureKey = [
      nodes.filter(n => !n.hidden).map(n => n.id).sort().join(','),
      edges.filter(e => !e.hidden).map(e => e.id).sort().join(','),
      options.rootPersonId ?? ''
    ].join('|')

    if (structureKey !== prevStructureKey.current) {
      prevStructureKey.current = structureKey
      runLayout()
    } else {
      // Data-only change (name, dates edited): update node data but keep positions
      setLayoutedNodes(prev =>
        prev.map(layouted => {
          const updated = nodes.find(n => n.id === layouted.id)
          return updated ? { ...updated, position: layouted.position } : layouted
        })
      )
    }
  }, [nodes, edges, runLayout, options.rootPersonId])

  return { layoutedNodes, layoutedEdges, isLayouting }
}
