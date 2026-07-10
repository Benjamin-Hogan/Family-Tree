import { useRef, useEffect, useState } from 'react'
import { useUIStore } from '../../store/ui-store'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import type { Gender } from '@shared/types/person'

export function QuickAddDialog() {
  const { activeDialog, addPersonContext, closeDialog, setAddPersonContext, openDialog } = useUIStore()
  const { document: doc, addPerson, addRelationship, selectPerson } = useFamilyTreeStore()

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [birthYear, setBirthYear] = useState('')
  const [gender, setGender] = useState<Gender>('unknown')

  const firstRef = useRef<HTMLInputElement>(null)

  // Reset + smart-default last name when opening
  useEffect(() => {
    if (activeDialog !== 'quickAdd') return
    setFirstName('')
    setBirthYear('')
    setGender('unknown')
    // Pre-fill last name from context
    const related = addPersonContext && doc ? doc.persons[addPersonContext.relatedPersonId] : null
    setLastName(related?.lastName ?? '')
    setTimeout(() => firstRef.current?.focus(), 50)
  }, [activeDialog])

  if (activeDialog !== 'quickAdd') return null

  const relatedPerson = addPersonContext && doc ? doc.persons[addPersonContext.relatedPersonId] : null
  const contextLabel = relatedPerson && addPersonContext
    ? `Adding ${addPersonContext.relationType} of ${relatedPerson.firstName} ${relatedPerson.lastName}`
    : null

  const handleAdd = (andEdit = false) => {
    if (!firstName.trim() && !lastName.trim()) return

    const yr = parseInt(birthYear)
    const id = addPerson({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      gender,
      vitalStatus: 'unknown',
      birthDate: !isNaN(yr) && yr > 0 ? { year: yr } : undefined
    })

    selectPerson(id)

    // Auto-create relationship from context
    if (addPersonContext) {
      const { relatedPersonId, relationType } = addPersonContext

      if (relationType === 'child') {
        addRelationship({ type: 'parentChild', person1Id: relatedPersonId, person2Id: id, parentChildType: 'biological' })
        // Also link to spouse of the parent if any
        if (doc) {
          Object.values(doc.relationships)
            .filter(r => r.type === 'spouse' && (r.person1Id === relatedPersonId || r.person2Id === relatedPersonId))
            .forEach(r => {
              const spouseId = r.person1Id === relatedPersonId ? r.person2Id : r.person1Id
              addRelationship({ type: 'parentChild', person1Id: spouseId, person2Id: id, parentChildType: 'biological' })
            })
        }
      } else if (relationType === 'parent') {
        addRelationship({ type: 'parentChild', person1Id: id, person2Id: relatedPersonId, parentChildType: 'biological' })
      } else if (relationType === 'spouse') {
        addRelationship({ type: 'spouse', person1Id: relatedPersonId, person2Id: id })
      }
    }

    setAddPersonContext(null)
    closeDialog()

    if (andEdit) {
      // Open full edit form for this person
      setTimeout(() => openDialog('addPerson', { editingPersonId: id }), 100)
    }
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleAdd(false)
    if (e.key === 'Escape') closeDialog()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-32 bg-black/30 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) { setAddPersonContext(null); closeDialog() } }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-gray-900">Quick Add Person</h3>
              {contextLabel
                ? <p className="text-xs text-blue-600 mt-0.5">✦ {contextLabel}</p>
                : <p className="text-xs text-gray-400 mt-0.5">Minimal entry — fill details later</p>
              }
            </div>
            <button onClick={() => { setAddPersonContext(null); closeDialog() }} className="text-gray-400 hover:text-gray-600 text-lg">×</button>
          </div>
        </div>

        {/* Form */}
        <div className="px-5 py-4 space-y-3">
          {/* Name row */}
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-xs text-gray-400 mb-1">First Name</label>
              <input
                ref={firstRef}
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                onKeyDown={onKey}
                placeholder="First"
                className="input text-sm w-full"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-gray-400 mb-1">Last Name</label>
              <input
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                onKeyDown={onKey}
                placeholder="Last"
                className="input text-sm w-full"
              />
            </div>
            <div style={{ width: 88 }}>
              <label className="block text-xs text-gray-400 mb-1">Birth Year</label>
              <input
                value={birthYear}
                onChange={e => setBirthYear(e.target.value)}
                onKeyDown={onKey}
                placeholder="YYYY"
                type="number"
                className="input text-sm w-full"
              />
            </div>
          </div>

          {/* Gender quick toggle */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">Gender:</span>
            {(['unknown', 'male', 'female', 'nonbinary'] as const).map(g => (
              <button
                key={g}
                onClick={() => setGender(g)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  gender === g
                    ? g === 'male' ? 'bg-blue-500 text-white border-blue-500'
                      : g === 'female' ? 'bg-pink-500 text-white border-pink-500'
                      : g === 'nonbinary' ? 'bg-purple-500 text-white border-purple-500'
                      : 'bg-gray-400 text-white border-gray-400'
                    : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                }`}
              >
                {g === 'unknown' ? '?' : g.charAt(0).toUpperCase() + g.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 pb-4 flex gap-2 justify-end border-t border-gray-100 pt-3">
          <button
            className="btn-secondary text-sm"
            onClick={() => { setAddPersonContext(null); closeDialog() }}
          >Cancel</button>
          <button
            className="btn-secondary text-sm"
            onClick={() => handleAdd(true)}
            disabled={!firstName.trim() && !lastName.trim()}
          >Add & Edit Details</button>
          <button
            className="btn-primary text-sm"
            onClick={() => handleAdd(false)}
            disabled={!firstName.trim() && !lastName.trim()}
          >Add → Enter</button>
        </div>
      </div>
    </div>
  )
}
