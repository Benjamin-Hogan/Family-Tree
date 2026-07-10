import { useState, useMemo } from 'react'
import { useFamilyTreeStore } from '../store/family-tree-store'
import { useUIStore } from '../store/ui-store'
import type { Person } from '@shared/types/person'
import type { FamilyTreeDocument } from '@shared/types/family-tree'

type TreeDoc = FamilyTreeDocument | null

type SortKey = 'name' | 'birthYear' | 'deathYear' | 'lastName' | 'generation'
type SortDir = 'asc' | 'desc'

function fullName(p: Person) {
  return [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ')
}

function parentNames(personId: string, doc: TreeDoc): string {
  if (!doc) return ''
  return Object.values(doc.relationships)
    .filter((r) => r.type === 'parentChild' && r.person2Id === personId)
    .map((r) => doc.persons[r.person1Id])
    .filter(Boolean)
    .map((p) => fullName(p!))
    .join(' & ')
}

function spouseNames(personId: string, doc: TreeDoc): string {
  if (!doc) return ''
  return Object.values(doc.relationships)
    .filter((r) => r.type === 'spouse' && (r.person1Id === personId || r.person2Id === personId))
    .map((r) => doc.persons[r.person1Id === personId ? r.person2Id : r.person1Id])
    .filter(Boolean)
    .map((p) => fullName(p!))
    .join(', ')
}

export function ListView() {
  const { document: doc, selectedPersonId, selectPerson } = useFamilyTreeStore()
  const { openDialog, setDetailPanelOpen, setAddPersonContext, pushNav } = useUIStore()
  const [sortKey, setSortKey] = useState<SortKey>('lastName')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [search, setSearch] = useState('')

  const persons = useMemo(() => {
    if (!doc) return []
    let list = Object.values(doc.persons)

    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter((p) =>
        fullName(p).toLowerCase().includes(q) ||
        (p.maidenName ?? '').toLowerCase().includes(q) ||
        (p.occupation ?? '').toLowerCase().includes(q)
      )
    }

    list.sort((a, b) => {
      let cmp = 0
      switch (sortKey) {
        case 'name':       cmp = fullName(a).localeCompare(fullName(b)); break
        case 'lastName':   cmp = (a.lastName ?? '').localeCompare(b.lastName ?? ''); break
        case 'birthYear':  cmp = (a.birthDate?.year ?? 9999) - (b.birthDate?.year ?? 9999); break
        case 'deathYear':  cmp = (a.deathDate?.year ?? 9999) - (b.deathDate?.year ?? 9999); break
        case 'generation': cmp = (a.generation ?? 0) - (b.generation ?? 0); break
      }
      return sortDir === 'asc' ? cmp : -cmp
    })

    return list
  }, [doc, search, sortKey, sortDir])

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const SortHeader = ({ k, label }: { k: SortKey; label: string }) => (
    <th
      className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide cursor-pointer hover:text-gray-800 select-none whitespace-nowrap"
      onClick={() => toggleSort(k)}
    >
      {label} {sortKey === k ? (sortDir === 'asc' ? '↑' : '↓') : ''}
    </th>
  )

  if (!doc) return null

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white">
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍  Search people…"
          className="input text-sm flex-1 max-w-sm"
        />
        <span className="text-sm text-gray-400">{persons.length} people</span>
        <button
          className="btn-primary text-sm"
          onClick={() => { setAddPersonContext(null); openDialog('addPerson') }}
        >
          + Add Person
        </button>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 bg-gray-50 z-10">
            <tr className="border-b border-gray-200">
              <th className="px-3 py-2.5 w-8" />
              <SortHeader k="lastName" label="Name" />
              <SortHeader k="birthYear" label="Born" />
              <SortHeader k="deathYear" label="Died" />
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Parents</th>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Spouse(s)</th>
              <SortHeader k="generation" label="Gen" />
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Occupation</th>
              <th className="px-3 py-2.5 w-20" />
            </tr>
          </thead>
          <tbody>
            {persons.map((p, i) => {
              const isSelected = p.id === selectedPersonId
              const parents = parentNames(p.id, doc)
              const spouses = spouseNames(p.id, doc)
              const birthStr = [
                p.birthDate?.day ? String(p.birthDate.day).padStart(2, '0') : '',
                p.birthDate?.month ? String(p.birthDate.month).padStart(2, '0') : '',
                p.birthDate?.year ? String(p.birthDate.year) : ''
              ].filter(Boolean).join('/')
              const deathStr = p.deathDate?.year ? String(p.deathDate.year) : ''

              return (
                <tr
                  key={p.id}
                  className={`border-b border-gray-100 cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-50' : i % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50/50 hover:bg-gray-100/50'
                  }`}
                  onClick={() => { selectPerson(p.id); pushNav(p.id) }}
                  onDoubleClick={() => { selectPerson(p.id); setDetailPanelOpen(true) }}
                >
                  {/* Gender dot */}
                  <td className="px-3 py-2 text-center">
                    <span className={`inline-block w-2.5 h-2.5 rounded-full ${
                      p.gender === 'male' ? 'bg-blue-400' : p.gender === 'female' ? 'bg-pink-400' : 'bg-gray-300'
                    }`} />
                  </td>

                  {/* Name */}
                  <td className="px-3 py-2">
                    <div className="font-medium text-gray-900">{fullName(p)}</div>
                    {p.maidenName && <div className="text-xs text-gray-400 italic">née {p.maidenName}</div>}
                  </td>

                  <td className="px-3 py-2 text-gray-600 whitespace-nowrap">{birthStr || '—'}</td>
                  <td className="px-3 py-2 text-gray-600 whitespace-nowrap">{deathStr || (p.vitalStatus === 'living' ? '(living)' : '—')}</td>
                  <td className="px-3 py-2 text-gray-500 max-w-[180px] truncate" title={parents}>{parents || '—'}</td>
                  <td className="px-3 py-2 text-gray-500 max-w-[160px] truncate" title={spouses}>{spouses || '—'}</td>
                  <td className="px-3 py-2 text-gray-400 text-center">{p.generation ?? '—'}</td>
                  <td className="px-3 py-2 text-gray-500 max-w-[140px] truncate">{p.occupation || '—'}</td>

                  {/* Actions */}
                  <td className="px-3 py-2">
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100">
                      <button
                        className="text-xs px-2 py-1 rounded hover:bg-blue-100 text-blue-600"
                        onClick={(e) => { e.stopPropagation(); openDialog('addPerson', { editingPersonId: p.id }) }}
                      >✏️</button>
                      <button
                        className="text-xs px-2 py-1 rounded hover:bg-green-100 text-green-600"
                        onClick={(e) => {
                          e.stopPropagation()
                          setAddPersonContext({ relatedPersonId: p.id, relationType: 'child' })
                          openDialog('addPerson')
                        }}
                      >+ Child</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {persons.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <span className="text-4xl mb-3">👥</span>
            <p className="text-sm">{search ? `No people match "${search}"` : 'No people in this tree yet'}</p>
          </div>
        )}
      </div>
    </div>
  )
}
