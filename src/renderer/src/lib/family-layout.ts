/**
 * Custom family-tree layout engine.
 *
 * Guarantees:
 *   • Spouses always placed adjacent, as a unit
 *   • Each family unit centred above its children
 *   • Zero node overlap in the output
 *   • Tree is anchored on the root person (branches spread left AND right)
 *
 * Algorithm (bottom-up, root-anchored, two-sided):
 *   1. Build adjacency from edges
 *   2. Assign / infer generation numbers
 *   2b. Assign a lineage SIDE to every node relative to the root: the root's
 *       parents seed left (paternal) / right (maternal); that side propagates up
 *       through their ancestors and outward to collaterals (siblings of
 *       ancestors and their descendants). The root itself is never assigned, so
 *       the two lineages can never bleed across it — this is what makes ancestry
 *       branch instead of collapsing into one chain.
 *   3. For each generation, youngest → oldest:
 *      a. Group into FamilyUnits (couple or single), tagged with their side
 *      b. Compute desired centre-X from already-placed children
 *      c. Place the centre column (no-side units incl. the root); pin the root
 *         to x = 0 in its own row
 *      d. Fan the left wing out at x ≤ 0 and the right wing at x ≥ 0, each
 *         starting at the edge of the centre column, units centred above their
 *         children where possible (the left wing is laid out mirrored)
 *   4. Sweep each layer left→right to eliminate any remaining overlap
 *   5. Anchor the tree: shift all positions so the root person is at x = 0
 */

import type { Node, Edge } from '@xyflow/react'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Dims {
  nodeWidth: number
  nodeHeight: number
  hGap: number
  coupleGap: number
  vGap: number
}

interface FamilyUnit {
  members: string[]
  unitWidth: number
  children: Set<string>
  desiredCenterX: number | null
  side: BranchSide | null
}

type Pos = { x: number; y: number }
type BranchSide = -1 | 1
type MutableNode = Node & { position: Pos }

// ─── Helpers ─────────────────────────────────────────────────────────────────

function nodeW(n: Node, def: number) {
  return n.measured?.width ?? (n.width as number | undefined) ?? def
}

function personSortLabel(n: Node): string {
  const person = (n.data as { person?: { firstName?: string; lastName?: string } })?.person
  return `${person?.lastName ?? ''} ${person?.firstName ?? ''} ${n.id}`.trim().toLowerCase()
}

function rootParentSortScore(n: Node): number {
  const gender = (n.data as { person?: { gender?: string } })?.person?.gender
  if (gender === 'male') return 0
  if (gender === 'female') return 1
  return 2
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function computeFamilyLayout(
  nodes: Node[],
  edges: Edge[],
  dims: Dims,
  rootPersonId?: string
): Map<string, Pos> {
  const { nodeWidth, nodeHeight, hGap, coupleGap, vGap } = dims
  const visible = nodes.filter(n => !n.hidden)
  if (visible.length === 0) return new Map()

  // ── 1. Build adjacency ───────────────────────────────────────────────────
  const nodeById   = new Map(visible.map(n => [n.id, n]))
  const childrenOf = new Map<string, Set<string>>()
  const parentsOf  = new Map<string, Set<string>>()
  const spousesOf  = new Map<string, Set<string>>()

  for (const n of visible) {
    childrenOf.set(n.id, new Set())
    parentsOf.set(n.id, new Set())
    spousesOf.set(n.id, new Set())
  }

  for (const e of edges) {
    if (e.hidden) continue
    const hasSource = nodeById.has(e.source)
    const hasTarget = nodeById.has(e.target)
    if (e.type === 'parentChildEdge' && hasSource && hasTarget) {
      childrenOf.get(e.source)!.add(e.target)
      parentsOf.get(e.target)!.add(e.source)
    } else if (e.type === 'spouseEdge' && hasSource && hasTarget) {
      spousesOf.get(e.source)!.add(e.target)
      spousesOf.get(e.target)!.add(e.source)
    }
  }

  // ── 2. Assign / infer generation numbers ────────────────────────────────
  const genOf = new Map<string, number>()

  for (const n of visible) {
    const g = (n.data as Record<string, unknown> & { person?: { generation?: number } })
      ?.person?.generation
    if (typeof g === 'number') genOf.set(n.id, g)
  }

  let changed = true
  let guard = 0
  while (changed && guard++ < 100) {
    changed = false
    for (const n of visible) {
      if (genOf.has(n.id)) continue
      for (const parentId of parentsOf.get(n.id) ?? []) {
        const pg = genOf.get(parentId)
        if (typeof pg === 'number') { genOf.set(n.id, pg + 1); changed = true; break }
      }
      if (genOf.has(n.id)) continue
      for (const childId of childrenOf.get(n.id) ?? []) {
        const cg = genOf.get(childId)
        if (typeof cg === 'number') { genOf.set(n.id, cg - 1); changed = true; break }
      }
      if (genOf.has(n.id)) continue
      for (const spouseId of spousesOf.get(n.id) ?? []) {
        const sg = genOf.get(spouseId)
        if (typeof sg === 'number') { genOf.set(n.id, sg); changed = true; break }
      }
    }
  }

  for (const n of visible) {
    if (!genOf.has(n.id)) genOf.set(n.id, 0)
  }

  // Tag the two visible root-parent branches as left/right, then propagate
  // that side upward through each parent's ancestors. This prevents older
  // ancestor rows from collapsing into a single right-heavy chain.
  const ancestorSide = new Map<string, BranchSide>()
  if (rootPersonId && nodeById.has(rootPersonId)) {
    const directParents = [...(parentsOf.get(rootPersonId) ?? [])]
      .filter(id => nodeById.has(id))
      .sort((a, b) => {
        const aNode = nodeById.get(a)!
        const bNode = nodeById.get(b)!
        const byGender = rootParentSortScore(aNode) - rootParentSortScore(bNode)
        return byGender || personSortLabel(aNode).localeCompare(personSortLabel(bNode))
      })

    directParents.forEach((id, idx) => {
      ancestorSide.set(id, idx % 2 === 0 ? -1 : 1)
    })

    const queue = [...directParents]
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]
      const side = ancestorSide.get(id)
      if (!side) continue

      for (const parentId of parentsOf.get(id) ?? []) {
        if (!ancestorSide.has(parentId)) {
          ancestorSide.set(parentId, side)
          queue.push(parentId)
        }
      }

      for (const spouseId of spousesOf.get(id) ?? []) {
        if (nodeById.has(spouseId) && !ancestorSide.has(spouseId)) {
          ancestorSide.set(spouseId, side)
          queue.push(spouseId)
        }
      }
    }

    // Flood the side outward to collaterals (siblings of ancestors and their
    // descendants, spouses married in, etc.). A node inherits a side only when
    // its parents agree on one, else from a spouse, else from its children when
    // they agree. The root itself is never assigned, so the left and right
    // branches can never bleed across it — that boundary is what guarantees the
    // two lineages fan out to opposite sides instead of collapsing together.
    const sidesAmong = (ids: Iterable<string>): Set<BranchSide> => {
      const s = new Set<BranchSide>()
      for (const id of ids) {
        const v = ancestorSide.get(id)
        if (v) s.add(v)
      }
      return s
    }
    let grew = true
    let floodGuard = 0
    while (grew && floodGuard++ < 200) {
      grew = false
      for (const n of visible) {
        if (n.id === rootPersonId || ancestorSide.has(n.id)) continue
        const fromParents = sidesAmong(parentsOf.get(n.id) ?? [])
        if (fromParents.size === 1) {
          ancestorSide.set(n.id, [...fromParents][0]!)
          grew = true
          continue
        }
        const fromSpouses = sidesAmong(spousesOf.get(n.id) ?? [])
        if (fromSpouses.size === 1) {
          ancestorSide.set(n.id, [...fromSpouses][0]!)
          grew = true
          continue
        }
        const fromChildren = sidesAmong(childrenOf.get(n.id) ?? [])
        if (fromChildren.size === 1) {
          ancestorSide.set(n.id, [...fromChildren][0]!)
          grew = true
        }
      }
    }
  }

  const unitSideOf = (members: string[]): BranchSide | null => {
    const sides = new Set(
      members
        .map(id => ancestorSide.get(id))
        .filter((side): side is BranchSide => side !== undefined)
    )
    return sides.size === 1 ? [...sides][0]! : null
  }

  // ── 3. Group by generation ───────────────────────────────────────────────
  const genGroups = new Map<number, string[]>()
  for (const [id, g] of genOf) {
    if (!genGroups.has(g)) genGroups.set(g, [])
    genGroups.get(g)!.push(id)
  }

  const gens   = [...genGroups.keys()].sort((a, b) => a - b)
  const minGen = gens[0]
  const yOfGen = (g: number) => (g - minGen) * (nodeHeight + vGap)

  // ── 4. Place each generation, youngest → oldest ──────────────────────────
  const positions = new Map<string, Pos>()

  const applyUnit = (members: string[], leftX: number, y: number) => {
    let x = leftX
    for (const memberId of members) {
      const w = nodeW(nodeById.get(memberId)!, nodeWidth)
      positions.set(memberId, { x, y })
      x += w + coupleGap
    }
  }

  // Place the neutral column (root, the root's parent couple, root siblings and
  // anything with no lineage side): units with placed children are centred above
  // them, childless units are appended to the right, then the whole row is
  // shifted so the mean actual centre matches the mean ideal centre.
  const placeNeutral = (neutral: FamilyUnit[], y: number) => {
    if (neutral.length === 0) return
    const withChildren = neutral
      .filter(u => u.desiredCenterX !== null)
      .sort((a, b) =>
        a.desiredCenterX! - b.desiredCenterX! ||
        personSortLabel(nodeById.get(a.members[0])!).localeCompare(personSortLabel(nodeById.get(b.members[0])!))
      )
    const withoutChildren = neutral.filter(u => u.desiredCenterX === null)
    const ordered = [...withChildren, ...withoutChildren]

    let cursor: number
    if (withChildren.length > 0) {
      cursor = withChildren[0].desiredCenterX! - withChildren[0].unitWidth / 2
    } else {
      const totalW = ordered.reduce((s, u) => s + u.unitWidth, 0)
        + Math.max(0, ordered.length - 1) * hGap
      cursor = -totalW / 2
    }

    const lefts: number[] = []
    for (const unit of ordered) {
      const desiredLeft = unit.desiredCenterX !== null
        ? unit.desiredCenterX - unit.unitWidth / 2
        : cursor
      const leftX = Math.max(desiredLeft, cursor)
      lefts.push(leftX)
      cursor = leftX + unit.unitWidth + hGap
    }

    for (let i = ordered.length - 2; i >= 0; i--) {
      const unit = ordered[i]
      if (unit.desiredCenterX === null) continue
      const idealLeft = unit.desiredCenterX - unit.unitWidth / 2
      if (idealLeft >= lefts[i]) continue
      const prevRight = i > 0 ? lefts[i - 1] + ordered[i - 1].unitWidth + hGap : -Infinity
      const newLeft = Math.max(idealLeft, prevRight)
      if (newLeft < lefts[i]) {
        lefts[i] = newLeft
        let cur = newLeft + unit.unitWidth + hGap
        for (let j = i + 1; j < ordered.length; j++) {
          const u2 = ordered[j]
          const ideal2 = u2.desiredCenterX !== null ? u2.desiredCenterX - u2.unitWidth / 2 : cur
          lefts[j] = Math.max(ideal2, cur)
          cur = lefts[j] + u2.unitWidth + hGap
        }
      }
    }

    if (withChildren.length >= 1) {
      let idealSum = 0
      let actualSum = 0
      for (let i = 0; i < withChildren.length; i++) {
        idealSum += withChildren[i].desiredCenterX!
        actualSum += lefts[i] + withChildren[i].unitWidth / 2
      }
      const correction = idealSum / withChildren.length - actualSum / withChildren.length
      if (Math.abs(correction) > 0.5) {
        for (let i = 0; i < lefts.length; i++) lefts[i] += correction
      }
    }

    for (let i = 0; i < ordered.length; i++) applyUnit(ordered[i].members, lefts[i], y)
  }

  // Place one ancestral wing entirely on its own side of the root: dir = +1 keeps
  // the row at x ≥ 0, dir = -1 mirrors it to x ≤ 0. Units stay centred above their
  // children where possible but never cross x = 0, so the paternal and maternal
  // lines fan out cleanly instead of drifting into one another.
  const placeWing = (wing: FamilyUnit[], dir: BranchSide, y: number, base: number) => {
    if (wing.length === 0) return
    // Work in a coordinate space where the wing grows rightward from `base`; for
    // the left wing we negate the desired centres up front and mirror the boxes
    // back at the end. `base` is the inner boundary (the edge of the neutral
    // column) so the two wings never overlap the root/centre group.
    const items = wing.map(u => ({
      u,
      d: u.desiredCenterX === null ? null : dir * u.desiredCenterX
    }))
    items.sort((a, b) =>
      (a.d ?? Infinity) - (b.d ?? Infinity) ||
      personSortLabel(nodeById.get(a.u.members[0])!).localeCompare(personSortLabel(nodeById.get(b.u.members[0])!))
    )

    const lefts: number[] = []
    let cursor = base
    for (const it of items) {
      const desiredLeft = it.d !== null ? it.d - it.u.unitWidth / 2 : cursor
      const leftX = Math.max(desiredLeft, cursor)
      lefts.push(leftX)
      cursor = leftX + it.u.unitWidth + hGap
    }

    for (let i = items.length - 2; i >= 0; i--) {
      const it = items[i]
      if (it.d === null) continue
      const idealLeft = it.d - it.u.unitWidth / 2
      if (idealLeft >= lefts[i]) continue
      const prevRight = i > 0 ? lefts[i - 1] + items[i - 1].u.unitWidth + hGap : base
      const newLeft = Math.max(idealLeft, prevRight, base)
      if (newLeft < lefts[i]) {
        lefts[i] = newLeft
        let cur = newLeft + it.u.unitWidth + hGap
        for (let j = i + 1; j < items.length; j++) {
          const u2 = items[j]
          const ideal2 = u2.d !== null ? u2.d - u2.u.unitWidth / 2 : cur
          lefts[j] = Math.max(ideal2, cur, base)
          cur = lefts[j] + u2.u.unitWidth + hGap
        }
      }
    }

    for (let i = 0; i < items.length; i++) {
      const { u } = items[i]
      const tLeft = Math.max(lefts[i], base)
      // Mirror the box for the left wing (position is the top-left corner).
      const boxLeft = dir > 0 ? tLeft : -(tLeft + u.unitWidth)
      applyUnit(u.members, boxLeft, y)
    }
  }

  const sortedGens = [...gens].sort((a, b) => b - a) // highest gen first

  for (const gen of sortedGens) {
    const people = genGroups.get(gen)!
    const y = yOfGen(gen)

    // ── Build family units ──────────────────────────────────────────────
    const processed = new Set<string>()
    const units: FamilyUnit[] = []

    for (const personId of people) {
      if (processed.has(personId)) continue
      processed.add(personId)

      const members: string[] = [personId]

      for (const spouseId of spousesOf.get(personId) ?? []) {
        if (
          nodeById.has(spouseId) &&
          genOf.get(spouseId) === gen &&
          !processed.has(spouseId)
        ) {
          members.push(spouseId)
          processed.add(spouseId)
          break
        }
      }

      members.sort((a, b) => {
        const aSide = ancestorSide.get(a) ?? 0
        const bSide = ancestorSide.get(b) ?? 0
        return aSide - bSide || personSortLabel(nodeById.get(a)!).localeCompare(personSortLabel(nodeById.get(b)!))
      })

      const totalW = members.reduce((s, m) => s + nodeW(nodeById.get(m)!, nodeWidth), 0)
        + (members.length - 1) * coupleGap
      const unitSide = unitSideOf(members)

      const unitChildren = new Set<string>()
      for (const m of members) {
        for (const childId of childrenOf.get(m) ?? []) {
          if (positions.has(childId)) unitChildren.add(childId)
        }
      }

      let desiredCenterX: number | null = null
      if (unitChildren.size > 0) {
        // If this unit is the DIRECT parent of the root person, center it above
        // the root person only (not above all siblings). This ensures the couple
        // straddles the root, so one parent goes LEFT and the other goes RIGHT,
        // allowing their respective ancestry lines to branch symmetrically.
        const isRootDirectParent =
          rootPersonId !== undefined &&
          unitChildren.has(rootPersonId) &&
          positions.has(rootPersonId)
        if (isRootDirectParent) {
          const rPos  = positions.get(rootPersonId!)!
          const rNode = nodeById.get(rootPersonId!)!
          desiredCenterX = rPos.x + nodeW(rNode, nodeWidth) / 2
        } else {
          const xs = [...unitChildren].map(c => positions.get(c)!.x + nodeW(nodeById.get(c)!, nodeWidth) / 2)
          const childCenterX = xs.reduce((a, b) => a + b, 0) / xs.length
          desiredCenterX = childCenterX
        }
      }

      units.push({ members, unitWidth: totalW, children: unitChildren, desiredCenterX, side: unitSide })
    }

    // ── Place by lineage side ────────────────────────────────────────────
    // The centre column (root, root siblings, anything with no lineage side) is
    // placed first; then the left wing (paternal) fans out at x ≤ 0 and the
    // right wing (maternal) at x ≥ 0, each starting at the edge of the centre
    // column so the lineages never overlap it. Keeping each lineage on its own
    // side of the root is what makes ancestry branch correctly instead of
    // collapsing into a single chain.
    const neutralUnits = units.filter(u => u.side === null)
    placeNeutral(neutralUnits, y)

    // Pin the root to x = 0 in its own row so the wings (which straddle x = 0)
    // stay centred on it. Without this the centre block is merely centred on its
    // own midpoint, which is rarely the root, and the final anchor shift would
    // then drag the whole tree sideways and unbalance the two wings.
    if (rootPersonId && people.includes(rootPersonId) && positions.has(rootPersonId)) {
      const rPos = positions.get(rootPersonId)!
      const rootCenter = rPos.x + nodeW(nodeById.get(rootPersonId)!, nodeWidth) / 2
      if (Math.abs(rootCenter) > 0.5) {
        for (const u of neutralUnits) {
          for (const m of u.members) {
            const p = positions.get(m)
            if (p) positions.set(m, { x: p.x - rootCenter, y: p.y })
          }
        }
      }
    }

    // Inner boundaries of the centre column → where each wing begins.
    let nL = 0
    let nR = 0
    for (const u of neutralUnits) {
      for (const m of u.members) {
        const p = positions.get(m)
        if (!p) continue
        nL = Math.min(nL, p.x)
        nR = Math.max(nR, p.x + nodeW(nodeById.get(m)!, nodeWidth))
      }
    }

    placeWing(units.filter(u => u.side === 1) as FamilyUnit[], 1, y, Math.max(nR, 0))
    placeWing(units.filter(u => u.side === -1) as FamilyUnit[], -1, y, Math.max(-nL, 0))
  }

  // ── 5. Final sweep: eliminate any remaining overlaps in each layer ────────
  const layers = new Map<number, MutableNode[]>()
  for (const n of visible) {
    const pos = positions.get(n.id)
    if (!pos) continue
    const yKey = Math.round(pos.y)
    if (!layers.has(yKey)) layers.set(yKey, [])
    ;(n as MutableNode).position = { ...pos }
    layers.get(yKey)!.push(n as MutableNode)
  }

  for (const layer of layers.values()) {
    layer.sort((a, b) => a.position.x - b.position.x)
    for (let i = 1; i < layer.length; i++) {
      const prev = layer[i - 1]
      const curr = layer[i]
      const prevRight = prev.position.x + nodeW(prev, nodeWidth) + 8
      if (curr.position.x < prevRight) {
        curr.position.x = prevRight
        positions.set(curr.id, { ...curr.position })
      }
    }
  }

  // ── 6. Anchor: shift everything so the root person is at x = 0 ───────────
  // This is the key to left/right branching: the root person lands at 0,
  // withChildren units (those with placed grandchildren) were already placed
  // to the LEFT of the childless siblings, so after this shift they stay left.
  const allX = [...positions.values()].map(p => p.x)
  if (allX.length > 0) {
    let pivotX: number

    const rootPos  = rootPersonId ? positions.get(rootPersonId) : undefined
    const rootNode = rootPersonId ? nodeById.get(rootPersonId) : undefined
    if (rootPos && rootNode) {
      pivotX = rootPos.x + nodeW(rootNode, nodeWidth) / 2
    } else {
      const minX = Math.min(...allX)
      const maxX = Math.max(...allX) + nodeWidth
      pivotX = (minX + maxX) / 2
    }

    const shift = -pivotX
    if (Math.abs(shift) > 0.5) {
      for (const [id, pos] of positions) {
        positions.set(id, { x: pos.x + shift, y: pos.y })
      }
    }
  }

  return positions
}
