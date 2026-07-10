import { useState, useMemo } from 'react'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'
import { getProfilePhotoUrl } from '../../lib/attachments'

export function PeopleList() {
  const { document: doc, selectedPersonId, selectPerson } = useFamilyTreeStore()
  const { openDialog, setDetailPanelOpen } = useUIStore()
  const [search, setSearch] = useState('')

  const persons = doc ? Object.values(doc.persons) : []

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return persons.sort((a, b) => `${a.lastName}${a.firstName}`.localeCompare(`${b.lastName}${b.firstName}`))
    return persons
      .filter((p) =>
        [p.firstName, p.lastName, p.maidenName, p.nickname, p.occupation]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .sort((a, b) => `${a.lastName}${a.firstName}`.localeCompare(`${b.lastName}${b.firstName}`))
  }, [persons, search])

  if (!doc) {
    return (
      <div className="p-4 text-sm text-gray-400 text-center mt-8">No tree open</div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="p-3 border-b border-gray-200">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search people…"
          className="input text-sm w-full"
        />
      </div>

      {/* Count */}
      <div className="px-3 py-1.5 text-xs text-gray-400">
        {filtered.length} of {persons.length} people
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-4 text-sm text-gray-400 text-center">No matches</div>
        ) : (
          filtered.map((person) => {
            const isSelected = person.id === selectedPersonId
            const photoUrl = getProfilePhotoUrl(person)
            const dateRange =
              person.birthDate?.year || person.deathDate?.year
                ? [person.birthDate?.year, person.deathDate?.year]
                    .filter(Boolean)
                    .join(' – ')
                : null

            return (
              <button
                key={person.id}
                className={`w-full text-left px-3 py-2.5 border-b border-gray-100 hover:bg-white transition-colors flex items-center gap-2.5 ${
                  isSelected ? 'bg-blue-50 border-l-2 border-l-blue-500' : ''
                }`}
                onClick={() => {
                  selectPerson(person.id)
                  setDetailPanelOpen(true)
                }}
              >
                {/* Avatar */}
                <div
                  className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-white text-xs font-semibold"
                  style={{
                    backgroundColor:
                      person.gender === 'male'
                        ? '#3b82f6'
                        : person.gender === 'female'
                          ? '#ec4899'
                          : '#94a3b8'
                  }}
                >
                  {photoUrl ? (
                    <img src={photoUrl} className="w-full h-full rounded-full object-cover" />
                  ) : (
                    person.firstName?.[0]?.toUpperCase() ?? '?'
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-gray-800 truncate">
                    {person.lastName}, {person.firstName}
                    {person.maidenName && <span className="text-gray-400"> ({person.maidenName})</span>}
                  </div>
                  {(dateRange || person.occupation) && (
                    <div className="text-xs text-gray-400 truncate">
                      {[dateRange, person.occupation].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>

                {/* Edit button on hover */}
                <button
                  className="text-gray-300 hover:text-blue-500 text-xs opacity-0 group-hover:opacity-100 flex-shrink-0"
                  onClick={(e) => {
                    e.stopPropagation()
                    selectPerson(person.id)
                    openDialog('addPerson', { editingPersonId: person.id })
                  }}
                  title="Edit"
                >
                  ✏️
                </button>
              </button>
            )
          })
        )}
      </div>

      {/* Add person button */}
      <div className="p-3 border-t border-gray-200">
        <button
          className="w-full btn-primary text-sm"
          onClick={() => openDialog('addPerson')}
        >
          + Add Person
        </button>
      </div>
    </div>
  )
}
