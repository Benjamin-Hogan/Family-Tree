import { useEffect, useRef } from 'react'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'

interface Props {
  personId: string
  x: number
  y: number
  onClose: () => void
}

export function NodeContextMenu({ personId, x, y, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const { document: doc, deletePerson, selectPerson, setRootPerson } = useFamilyTreeStore()
  const { openDialog, setAddPersonContext, setDetailPanelOpen } = useUIStore()
  const person = doc?.persons[personId]

  // Close on outside click or Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mousedown', onDown) }
  }, [onClose])

  // Nudge menu so it doesn't go off screen
  const menuW = 200
  const menuH = 300
  const left = Math.min(x, window.innerWidth - menuW - 8)
  const top = Math.min(y, window.innerHeight - menuH - 8)

  if (!person) return null

  const fullName = [person.firstName, person.middleName, person.lastName].filter(Boolean).join(' ')

  const openAddWith = (relationType: 'child' | 'parent' | 'spouse', full = false) => {
    setAddPersonContext({ relatedPersonId: personId, relationType })
    openDialog(full ? 'addPerson' : 'quickAdd')
    onClose()
  }

  const handleEdit = () => {
    openDialog('addPerson', { editingPersonId: personId })
    onClose()
  }

  const handleDelete = () => {
    if (confirm(`Delete ${fullName}? This will also remove all their relationships.`)) {
      deletePerson(personId)
    }
    onClose()
  }

  const handleViewDetail = () => {
    selectPerson(personId)
    setDetailPanelOpen(true)
    onClose()
  }

  const handleFocusDescendants = () => {
    useFamilyTreeStore.getState().setFilter('branchAncestorId', personId)
    onClose()
  }

  const handleClearFocus = () => {
    useFamilyTreeStore.getState().setFilter('branchAncestorId', null)
    onClose()
  }

  const isCurrentRoot = doc?.meta.rootPersonId === personId

  const handleSetRoot = () => {
    setRootPerson(personId)
    onClose()
  }

  return (
    <div
      ref={ref}
      className="fixed z-[9999] bg-white rounded-xl shadow-2xl border border-gray-200 py-1.5 w-52"
      style={{ left, top }}
    >
      {/* Header */}
      <div className="px-3 py-1.5 border-b border-gray-100 mb-1">
        <p className="text-xs font-semibold text-gray-900 truncate">{fullName}</p>
        <p className="text-xs text-gray-400">
          {person.birthDate?.year ? `b. ${person.birthDate.year}` : 'No birth year'}
        </p>
      </div>

      {/* Quick-add related people */}
      <MenuSection label="Quick Add Related">
        <MenuItem icon="👦" label="Add Child ⚡" onClick={() => openAddWith('child')} />
        <MenuItem icon="💍" label="Add Spouse ⚡" onClick={() => openAddWith('spouse')} />
        <MenuItem icon="👨" label="Add Parent ⚡" onClick={() => openAddWith('parent')} />
      </MenuSection>
      <MenuSection label="Full Form">
        <MenuItem icon="👦" label="Add Child (full form)" onClick={() => openAddWith('child', true)} />
        <MenuItem icon="💍" label="Add Spouse (full form)" onClick={() => openAddWith('spouse', true)} />
      </MenuSection>

      <Divider />

      {/* Focus / filter */}
      <MenuSection label="Focus">
        <MenuItem icon="⬇️" label="Show Descendants" onClick={handleFocusDescendants} />
        <MenuItem icon="↕️" label="Clear Focus" onClick={handleClearFocus} />
      </MenuSection>

      <Divider />

      {/* Tree root */}
      <MenuSection label="Tree Layout">
        <MenuItem
          icon={isCurrentRoot ? '★' : '☆'}
          label={isCurrentRoot ? 'Root of Tree (current)' : 'Set as Root of Tree'}
          onClick={handleSetRoot}
        />
      </MenuSection>

      <Divider />

      {/* Person actions */}
      <MenuItem icon="👁️" label="View Details" onClick={handleViewDetail} />
      <MenuItem icon="✏️" label="Edit Person" onClick={handleEdit} />
      <MenuItem icon="🗑️" label="Delete Person" onClick={handleDelete} danger />
    </div>
  )
}

function MenuSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="px-3 pt-1 pb-0.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
      {children}
    </div>
  )
}

function Divider() {
  return <div className="border-t border-gray-100 my-1" />
}

function MenuItem({ icon, label, onClick, danger = false }: { icon: string; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      className={`w-full text-left flex items-center gap-2.5 px-3 py-1.5 text-sm transition-colors ${
        danger
          ? 'text-red-500 hover:bg-red-50'
          : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
      }`}
      onClick={onClick}
    >
      <span className="text-base w-5 text-center flex-shrink-0">{icon}</span>
      {label}
    </button>
  )
}
