import { memo, useCallback } from 'react'
import { getSmoothStepPath, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react'
import type { RelationshipEdgeData } from '../../hooks/useFilteredTree'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'

// ─── Floating action bar shown on the selected edge ──────────────────────────
function EdgeActionBar({
  x, y, relationshipId, onDelete
}: {
  x: number
  y: number
  relationshipId: string
  onDelete: () => void
}) {
  const openDialog = useUIStore((s) => s.openDialog)

  return (
    <EdgeLabelRenderer>
      <div
        className="nodrag nopan absolute flex items-center gap-1 bg-white rounded-lg shadow-lg border border-gray-200 px-1.5 py-1 z-50"
        style={{ transform: `translate(-50%, -50%) translate(${x}px,${y}px)`, pointerEvents: 'all' }}
      >
        <button
          title="Edit relationship"
          className="p-1 rounded hover:bg-blue-50 text-gray-500 hover:text-blue-600 transition-colors text-sm"
          onClick={(e) => {
            e.stopPropagation()
            openDialog('editRelationship', { editingRelationshipId: relationshipId })
          }}
        >
          ✏️
        </button>
        <div className="w-px h-4 bg-gray-200" />
        <button
          title="Delete relationship (Delete key)"
          className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors text-sm"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
        >
          ✂️
        </button>
      </div>
    </EdgeLabelRenderer>
  )
}

// ─── Parent → Child ───────────────────────────────────────────────────────────
function ParentChildEdgeComponent(props: EdgeProps<RelationshipEdgeData>) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd, id, source, target } = props
  const deleteRelationship = useFamilyTreeStore((s) => s.deleteRelationship)
  const selectedPersonId = useFamilyTreeStore((s) => s.selectedPersonId)

  const [edgePath] = getSmoothStepPath({
    sourceX, sourceY, sourcePosition,
    targetX, targetY, targetPosition,
    borderRadius: 8
  })

  const midX = (sourceX + targetX) / 2
  const midY = (sourceY + targetY) / 2
  const selected = data?.isSelected
  const connected = selectedPersonId && (source === selectedPersonId || target === selectedPersonId)
  const hasSelection = !!selectedPersonId

  const opacity = selected ? 1 : connected ? 1 : hasSelection ? 0.08 : 0.2
  const color = selected ? '#3b82f6' : connected ? '#3b82f6' : '#94a3b8'
  const strokeWidth = selected ? 2.5 : connected ? 2 : 1

  const handleDelete = useCallback(() => deleteRelationship(id), [id, deleteRelationship])

  return (
    <>
      <path d={edgePath} fill="none" stroke="transparent" strokeWidth={14} />
      <path
        id={id}
        d={edgePath}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        opacity={opacity}
        markerEnd={markerEnd}
        className="transition-all duration-200"
      />
      {selected && (
        <EdgeActionBar x={midX} y={midY} relationshipId={id} onDelete={handleDelete} />
      )}
    </>
  )
}

// ─── Spouse / Partner ─────────────────────────────────────────────────────────
function SpouseEdgeComponent(props: EdgeProps<RelationshipEdgeData>) {
  const { sourceX, sourceY, targetX, targetY, data, id, source, target } = props
  const deleteRelationship = useFamilyTreeStore((s) => s.deleteRelationship)
  const selectedPersonId = useFamilyTreeStore((s) => s.selectedPersonId)

  const selected = data?.isSelected
  const divorced = data?.relationship?.divorced
  const connected = selectedPersonId && (source === selectedPersonId || target === selectedPersonId)
  const hasSelection = !!selectedPersonId

  const midX = (sourceX + targetX) / 2
  const midY = (sourceY + targetY) / 2
  const color = selected ? '#ec4899' : connected ? '#ec4899' : divorced ? '#f87171' : '#f9a8d4'
  const opacity = selected ? 1 : connected ? 1 : hasSelection ? 0.08 : 0.2

  const dx = targetX - sourceX
  const dy = targetY - sourceY
  const dist = Math.sqrt(dx * dx + dy * dy)
  const cpX = midX
  const cpY = midY - Math.min(dist * 0.15, 30)

  const pathD = `M ${sourceX} ${sourceY} Q ${cpX} ${cpY} ${targetX} ${targetY}`

  const handleDelete = useCallback(() => deleteRelationship(id), [id, deleteRelationship])

  return (
    <>
      <path d={pathD} fill="none" stroke="transparent" strokeWidth={14} />
      <path
        id={id}
        d={pathD}
        fill="none"
        stroke={color}
        strokeWidth={selected ? 2.5 : connected ? 2 : 1}
        strokeDasharray={divorced ? '6,4' : '0'}
        opacity={opacity}
        className="transition-all duration-200"
      />
      {/* Ring symbol */}
      <circle cx={cpX} cy={cpY} r={5} fill="white" stroke={color} strokeWidth={1.5} opacity={opacity} />
      {divorced ? (
        <>
          <line x1={cpX - 3} y1={cpY - 3} x2={cpX + 3} y2={cpY + 3} stroke={color} strokeWidth={1.5} opacity={opacity} />
          <line x1={cpX + 3} y1={cpY - 3} x2={cpX - 3} y2={cpY + 3} stroke={color} strokeWidth={1.5} opacity={opacity} />
        </>
      ) : (
        <circle cx={cpX} cy={cpY} r={2.5} fill={color} opacity={opacity} />
      )}
      {selected && (
        <EdgeActionBar x={cpX} y={cpY - 20} relationshipId={id} onDelete={handleDelete} />
      )}
    </>
  )
}

export const ParentChildEdge = memo(ParentChildEdgeComponent)
export const SpouseEdge = memo(SpouseEdgeComponent)
