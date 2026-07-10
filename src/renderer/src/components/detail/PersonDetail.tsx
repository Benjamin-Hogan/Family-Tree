import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'
import { formatPartialDate, formatDateRange } from '../../lib/date-utils'
import { getParents, getChildren, getSpouses, getSiblings } from '../../lib/branch-calc'
import { getProfilePhotoUrl } from '../../lib/attachments'
import { AttachmentsSection } from './AttachmentsSection'
import type { Person } from '@shared/types/person'

export function PersonDetail() {
  const {
    document: doc,
    selectedPersonId,
    selectPerson,
    deletePerson
  } = useFamilyTreeStore()
  const { detailPanelOpen, setDetailPanelOpen, openDialog } = useUIStore()

  const person = selectedPersonId && doc ? doc.persons[selectedPersonId] : null

  if (!detailPanelOpen || !person || !doc) return null

  const relationships = doc.relationships
  const parents = getParents(person.id, relationships).map((id) => doc.persons[id]).filter(Boolean)
  const spouses = getSpouses(person.id, relationships).map((id) => doc.persons[id]).filter(Boolean)
  const children = getChildren(person.id, relationships).map((id) => doc.persons[id]).filter(Boolean)
  const siblings = getSiblings(person.id, relationships).map((id) => doc.persons[id]).filter(Boolean)

  const fullName = [person.prefix, person.firstName, person.middleName, person.lastName, person.suffix].filter(Boolean).join(' ')
  const dateRange = formatDateRange(person.birthDate, person.deathDate)
  const photoUrl = getProfilePhotoUrl(person)

  const handleDelete = () => {
    if (confirm(`Are you sure you want to delete ${fullName}? This will also remove all their relationships.`)) {
      window.api.removeAllAttachments(person.id)
      deletePerson(person.id)
      setDetailPanelOpen(false)
    }
  }

  const navigateTo = (id: string) => {
    selectPerson(id)
  }

  return (
    <aside className="w-80 flex-shrink-0 bg-white border-l border-gray-200 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-gray-900 text-base truncate">{fullName}</h2>
          {dateRange && <div className="text-sm text-gray-500 mt-0.5">{dateRange}</div>}
        </div>
        <button
          onClick={() => setDetailPanelOpen(false)}
          className="text-gray-400 hover:text-gray-600 ml-2 text-xl leading-none flex-shrink-0"
        >
          ×
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Photo */}
        {photoUrl && (
          <div className="px-4 pt-4">
            <img
              src={photoUrl}
              alt={fullName}
              className="w-full aspect-square object-cover rounded-lg border border-gray-200"
            />
          </div>
        )}

        {/* Basic info */}
        <div className="px-4 py-3 space-y-2">
          {person.middleName && <InfoRow label="Middle Name" value={person.middleName} />}
          <InfoRow label="Gender" value={person.gender.charAt(0).toUpperCase() + person.gender.slice(1)} />
          <InfoRow label="Status" value={person.vitalStatus.charAt(0).toUpperCase() + person.vitalStatus.slice(1)} />
          {person.maidenName && <InfoRow label="Maiden Name" value={person.maidenName} />}
          {person.nickname && <InfoRow label="Nickname" value={`"${person.nickname}"`} />}
          {person.birthDate && (
            <InfoRow
              label="Born"
              value={[formatPartialDate(person.birthDate), person.birthPlace].filter(Boolean).join(' · ')}
            />
          )}
          {person.deathDate && (
            <InfoRow
              label="Died"
              value={[formatPartialDate(person.deathDate), person.deathPlace].filter(Boolean).join(' · ')}
            />
          )}
          {person.occupation && <InfoRow label="Occupation" value={person.occupation} />}
          {person.nationality && <InfoRow label="Nationality" value={person.nationality} />}
          {person.religion && <InfoRow label="Religion" value={person.religion} />}
          {person.education && <InfoRow label="Education" value={person.education} />}
          {person.generation !== undefined && (
            <InfoRow label="Generation" value={String(person.generation)} />
          )}
        </div>

        {/* Notes */}
        {person.notes && (
          <div className="px-4 pb-3">
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Notes</div>
            <p className="text-sm text-gray-600 whitespace-pre-wrap bg-gray-50 rounded-lg p-3">
              {person.notes}
            </p>
          </div>
        )}

        {/* Attachments */}
        <AttachmentsSection person={person} />

        {/* Relationships */}
        {parents.length > 0 && (
          <RelationshipSection title="Parents" persons={parents} onClick={navigateTo} />
        )}
        {spouses.length > 0 && (
          <RelationshipSection title="Spouses / Partners" persons={spouses} onClick={navigateTo} />
        )}
        {siblings.length > 0 && (
          <RelationshipSection title="Siblings" persons={siblings} onClick={navigateTo} />
        )}
        {children.length > 0 && (
          <RelationshipSection title="Children" persons={children} onClick={navigateTo} />
        )}
      </div>

      {/* Actions */}
      <div className="px-4 py-3 border-t border-gray-100 flex gap-2">
        <button
          className="flex-1 btn-primary text-sm"
          onClick={() => openDialog('addPerson', { editingPersonId: person.id })}
        >
          Edit
        </button>
        <button
          className="px-3 py-2 text-sm text-red-500 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
          onClick={handleDelete}
        >
          Delete
        </button>
      </div>
    </aside>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  if (!value) return null
  return (
    <div className="flex gap-2">
      <span className="text-xs text-gray-400 w-20 flex-shrink-0 mt-0.5">{label}</span>
      <span className="text-sm text-gray-700 flex-1">{value}</span>
    </div>
  )
}

function RelationshipSection({
  title,
  persons,
  onClick
}: {
  title: string
  persons: Person[]
  onClick: (id: string) => void
}) {
  return (
    <div className="px-4 pb-3">
      <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{title}</div>
      <div className="space-y-1">
        {persons.map((p) => (
          <button
            key={p.id}
            className="w-full text-left px-3 py-2 rounded-lg bg-gray-50 hover:bg-blue-50 hover:text-blue-700 transition-colors text-sm flex items-center gap-2"
            onClick={() => onClick(p.id)}
          >
            <span
              className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-white text-xs"
              style={{
                backgroundColor: p.gender === 'male' ? '#3b82f6' : p.gender === 'female' ? '#ec4899' : '#94a3b8'
              }}
            >
              {p.firstName?.[0]?.toUpperCase() ?? '?'}
            </span>
            <span>
              {p.firstName} {p.lastName}
              {p.birthDate?.year && (
                <span className="text-gray-400 text-xs ml-1">b. {p.birthDate.year}</span>
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
