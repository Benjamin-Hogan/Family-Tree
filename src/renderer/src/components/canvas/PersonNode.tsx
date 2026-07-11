import { memo, useCallback } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { PersonNodeData } from '../../hooks/useFilteredTree'
import { formatDateRange } from '../../lib/date-utils'
import { getProfilePhotoUrl } from '../../lib/attachments'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'
import { DEFAULT_NODE_WIDTH, DEFAULT_NODE_HEIGHT } from '@shared/constants'

const GENDER_COLORS: Record<string, string> = {
  male: 'bg-blue-500',
  female: 'bg-pink-500',
  nonbinary: 'bg-purple-500',
  unknown: 'bg-gray-400'
}

function QuickAddBtn({
  label, title, position, onClick
}: {
  label: string
  title: string
  position: 'top' | 'bottom' | 'left' | 'right'
  onClick: (e: React.MouseEvent) => void
}) {
  const posClass = {
    top: '-top-5 left-1/2 -translate-x-1/2',
    bottom: '-bottom-5 left-1/2 -translate-x-1/2',
    left: '-left-5 top-1/2 -translate-y-1/2',
    right: '-right-5 top-1/2 -translate-y-1/2'
  }[position]

  return (
    <button
      title={title}
      className={`absolute ${posClass} z-10 w-5 h-5 rounded-full bg-blue-500 text-white text-xs flex items-center justify-center
        opacity-0 group-hover:opacity-100 hover:!opacity-100 hover:scale-125 hover:bg-blue-600
        transition-all duration-150 shadow-md`}
      onMouseDown={(e) => { e.stopPropagation(); e.preventDefault() }}
      onClick={(e) => { e.stopPropagation(); onClick(e) }}
    >
      {label}
    </button>
  )
}

function PersonNodeComponent({ data, selected }: NodeProps<PersonNodeData>) {
  const { person, generationColor, dimmed } = data
  const { selectPerson, document: doc } = useFamilyTreeStore()
  const { setDetailPanelOpen, setAddPersonContext, openDialog } = useUIStore()
  const isRoot = doc?.meta.rootPersonId === person.id
  const showPhotos = doc?.settings.showPhotos ?? true
  const photoUrl = showPhotos ? getProfilePhotoUrl(person) : undefined

  const handleDoubleClick = useCallback(() => {
    selectPerson(person.id)
    setDetailPanelOpen(true)
  }, [person.id, selectPerson, setDetailPanelOpen])

  const openAddWith = useCallback(
    (relationType: 'child' | 'parent' | 'spouse') => (e: React.MouseEvent) => {
      e.stopPropagation()
      setAddPersonContext({ relatedPersonId: person.id, relationType })
      openDialog('addPerson')
    },
    [person.id, setAddPersonContext, openDialog]
  )

  const dateRange = formatDateRange(person.birthDate, person.deathDate)
  const fullName = [person.prefix, person.firstName, person.middleName, person.lastName, person.suffix]
    .filter(Boolean).join(' ')

  return (
    <div
      className={`group relative bg-white rounded-lg border-2 shadow-md transition-all duration-200 cursor-pointer
        hover:shadow-xl hover:scale-[1.02]
        ${selected ? 'ring-2 ring-blue-500 ring-offset-2 shadow-blue-100' : ''}
        ${dimmed ? 'opacity-25' : ''}
      `}
      style={{
        borderColor: generationColor,
        width: DEFAULT_NODE_WIDTH,
        height: DEFAULT_NODE_HEIGHT
      }}
      onDoubleClick={handleDoubleClick}
    >
      {/* Generation color bar */}
      <div className="absolute left-0 top-0 bottom-0 w-1.5 rounded-l-lg" style={{ backgroundColor: generationColor }} />

      {/* Content — clipped to the node's fixed box so text/photo can never
          bleed into neighboring nodes (the layout engine assumes this exact
          size for every node; anything that escapes it causes overlap). */}
      <div className="pl-4 pr-3 py-2.5 h-full overflow-hidden">
        {/* Photo + Name */}
        <div className="flex items-center gap-2">
          {photoUrl ? (
            <img src={photoUrl} alt={fullName}
              className="w-9 h-9 rounded-full object-cover flex-shrink-0 border border-gray-200" />
          ) : (
            <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0
              text-white text-sm font-semibold ${GENDER_COLORS[person.gender] ?? 'bg-gray-400'}`}>
              {person.firstName?.[0]?.toUpperCase() ?? '?'}
            </div>
          )}
          <div className="min-w-0">
            <div className="font-semibold text-gray-900 text-sm leading-tight truncate" title={fullName}>
              {fullName || 'Unknown'}
            </div>
            {person.maidenName && (
              <div className="text-xs text-gray-400 italic truncate">née {person.maidenName}</div>
            )}
          </div>
        </div>

        {dateRange && <div className="mt-1 text-xs text-gray-500 pl-0.5">{dateRange}</div>}
        {person.occupation && (
          <div className="mt-0.5 text-xs text-gray-400 truncate pl-0.5">{person.occupation}</div>
        )}
      </div>

      {/* Badges — deliberately outside the clipped content area so they can
          sit at/beyond the node's edge without being cut off */}
      {person.vitalStatus === 'deceased' && (
        <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-gray-300" title="Deceased" />
      )}
      {isRoot && (
        <div
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-yellow-400 text-yellow-900 text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-sm leading-none"
          title="Root of tree — layout is based on this person"
        >
          ROOT
        </div>
      )}

      {/* Hover quick-add buttons */}
      <QuickAddBtn label="+" title="Add Child" position="bottom" onClick={openAddWith('child')} />
      <QuickAddBtn label="+" title="Add Parent" position="top" onClick={openAddWith('parent')} />
      <QuickAddBtn label="+" title="Add Spouse" position="right" onClick={openAddWith('spouse')} />

      {/* React Flow handles */}
      <Handle type="target" position={Position.Top}
        className="!w-3 !h-3 !bg-blue-400 !border-2 !border-white !shadow" />
      <Handle type="source" position={Position.Bottom}
        className="!w-3 !h-3 !bg-blue-400 !border-2 !border-white !shadow" />
      <Handle type="source" position={Position.Left} id="left"
        className="!w-3 !h-3 !bg-pink-400 !border-2 !border-white !shadow" />
      <Handle type="target" position={Position.Right} id="right"
        className="!w-3 !h-3 !bg-pink-400 !border-2 !border-white !shadow" />
    </div>
  )
}

export const PersonNode = memo(PersonNodeComponent)
