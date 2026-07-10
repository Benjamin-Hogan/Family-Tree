import type { Node, Edge } from '@xyflow/react'
import type { PersonNodeData } from '../hooks/useFilteredTree'
import type { TreeSettings } from '@shared/types/family-tree'
import { DEFAULT_NODE_WIDTH, DEFAULT_NODE_HEIGHT } from '@shared/constants'

/**
 * Build a clean, portable SVG from React Flow node positions.
 * Does NOT use foreignObject — produces widely compatible SVG.
 */
export function buildSvgFromNodes(
  nodes: Node<PersonNodeData>[],
  edges: Edge[],
  settings: TreeSettings
): string {
  const visible = nodes.filter((n) => !n.hidden)
  if (visible.length === 0) return '<svg xmlns="http://www.w3.org/2000/svg"></svg>'

  // Calculate bounding box
  const padding = 40
  const minX = Math.min(...visible.map((n) => n.position.x)) - padding
  const minY = Math.min(...visible.map((n) => n.position.y)) - padding
  const maxX =
    Math.max(...visible.map((n) => n.position.x + (n.width ?? DEFAULT_NODE_WIDTH))) + padding
  const maxY =
    Math.max(...visible.map((n) => n.position.y + (n.height ?? DEFAULT_NODE_HEIGHT))) + padding

  const width = maxX - minX
  const height = maxY - minY

  const nodeW = DEFAULT_NODE_WIDTH
  const nodeH = DEFAULT_NODE_HEIGHT

  // Build node position map for edge rendering
  const posMap = new Map<string, { x: number; y: number; w: number; h: number }>()
  visible.forEach((n) => {
    posMap.set(n.id, {
      x: n.position.x - minX,
      y: n.position.y - minY,
      w: n.width ?? nodeW,
      h: n.height ?? nodeH
    })
  })

  const svgParts: string[] = []
  const visibleIds = new Set(visible.map((n) => n.id))

  // ── Spouse lines (dashed horizontal) ────────────────────────────────────────
  for (const edge of edges) {
    if (edge.hidden || edge.type !== 'spouseEdge') continue
    const src = posMap.get(edge.source)
    const tgt = posMap.get(edge.target)
    if (!src || !tgt || !visibleIds.has(edge.source) || !visibleIds.has(edge.target)) continue
    svgParts.push(
      `<line x1="${src.x + src.w / 2}" y1="${src.y + src.h / 2}" x2="${tgt.x + tgt.w / 2}" y2="${tgt.y + tgt.h / 2}" stroke="#f9a8d4" stroke-width="1.5" stroke-dasharray="4,4" />`
    )
  }

  // ── Parent-child connections grouped as bracket paths ───────────────────────
  // Group: for each parent, collect the children they connect to, then draw a
  // single bracket (stem → horizontal bar → drops) instead of N crossing curves.
  type ChildGroup = { parentCx: number; parentBottom: number; childCxList: number[]; childTop: number }
  const groups = new Map<string, ChildGroup>()

  for (const edge of edges) {
    if (edge.hidden || edge.type !== 'parentChildEdge') continue
    const src = posMap.get(edge.source)
    const tgt = posMap.get(edge.target)
    if (!src || !tgt || !visibleIds.has(edge.source) || !visibleIds.has(edge.target)) continue

    const parentCx = src.x + src.w / 2
    const parentBottom = src.y + src.h
    const childCx = tgt.x + tgt.w / 2
    const childTop = tgt.y

    if (!groups.has(edge.source)) {
      groups.set(edge.source, { parentCx, parentBottom, childCxList: [], childTop })
    }
    groups.get(edge.source)!.childCxList.push(childCx)
  }

  for (const { parentCx, parentBottom, childCxList, childTop } of groups.values()) {
    const midY = Math.round((parentBottom + childTop) / 2)
    const minCx = Math.min(...childCxList)
    const maxCx = Math.max(...childCxList)

    // Vertical stem from parent down to midY
    svgParts.push(
      `<path d="M ${parentCx} ${parentBottom} L ${parentCx} ${midY}" fill="none" stroke="#94a3b8" stroke-width="1.5" />`
    )
    // Horizontal bar spanning all children (only if >1 child or parent not centred)
    if (childCxList.length > 1 || Math.abs(parentCx - minCx) > 4) {
      const barLeft = Math.min(parentCx, minCx)
      const barRight = Math.max(parentCx, maxCx)
      svgParts.push(
        `<line x1="${barLeft}" y1="${midY}" x2="${barRight}" y2="${midY}" stroke="#94a3b8" stroke-width="1.5" />`
      )
    }
    // Vertical drop from midY to each child
    for (const cx of childCxList) {
      svgParts.push(
        `<path d="M ${cx} ${midY} L ${cx} ${childTop}" fill="none" stroke="#94a3b8" stroke-width="1.5" />`
      )
    }
  }

  // Node rectangles
  for (const node of visible) {
    const pos = posMap.get(node.id)!
    const { person, generationColor } = node.data
    const x = pos.x
    const y = pos.y
    const w = pos.w
    const h = pos.h

    const fullName = [person.prefix, person.firstName, person.middleName, person.lastName, person.suffix]
      .filter(Boolean)
      .join(' ')
    const years = [
      person.birthDate?.year ? `b. ${person.birthDate.year}` : null,
      person.deathDate?.year ? `d. ${person.deathDate.year}` : null
    ]
      .filter(Boolean)
      .join(' — ')

    const color = settings.colorByGeneration ? generationColor : '#94a3b8'

    svgParts.push(`
      <g transform="translate(${x}, ${y})">
        <rect width="${w}" height="${h}" rx="8" ry="8" fill="white" stroke="${color}" stroke-width="2" filter="url(#shadow)" />
        <rect width="8" height="${h}" rx="4" ry="4" fill="${color}" />
        <text x="18" y="26" font-family="system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b">${escSvg(fullName)}</text>
        ${years ? `<text x="18" y="44" font-family="system-ui, sans-serif" font-size="11" fill="#64748b">${escSvg(years)}</text>` : ''}
        ${person.occupation ? `<text x="18" y="${years ? 60 : 44}" font-family="system-ui, sans-serif" font-size="10" fill="#94a3b8">${escSvg(person.occupation)}</text>` : ''}
      </g>`)
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="rgba(0,0,0,0.1)" />
    </filter>
  </defs>
  <rect width="${width}" height="${height}" fill="#f8fafc" />
  ${svgParts.join('\n  ')}
</svg>`
}

function escSvg(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
