import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'
import { PersonForm } from '../forms/PersonForm'
import type { Person } from '@shared/types/person'

export function AddPersonDialog() {
  const { activeDialog, editingPersonId, addPersonContext, closeDialog, setAddPersonContext } = useUIStore()
  const { document: doc, addPerson, updatePerson, selectPerson, addRelationship } = useFamilyTreeStore()

  if (activeDialog !== 'addPerson') return null

  const editingPerson = editingPersonId && doc?.persons[editingPersonId]

  // Smart defaults from context (e.g. "Add Child" from node right-click)
  const relatedPerson = addPersonContext && doc ? doc.persons[addPersonContext.relatedPersonId] : null
  const contextLabel = addPersonContext
    ? addPersonContext.relationType === 'child'
      ? `Adding child of ${relatedPerson?.firstName ?? '…'}`
      : addPersonContext.relationType === 'parent'
      ? `Adding parent of ${relatedPerson?.firstName ?? '…'}`
      : `Adding spouse of ${relatedPerson?.firstName ?? '…'}`
    : null

  // Pre-fill last name from related person based on relationship type
  const smartDefaults: Partial<Person> | undefined = relatedPerson
    ? {
        lastName:
          addPersonContext?.relationType === 'child'
            ? relatedPerson.lastName // children often share last name
            : addPersonContext?.relationType === 'parent'
            ? relatedPerson.lastName
            : undefined // spouse — leave blank, they usually have own name
      }
    : undefined

  const handleSubmit = (personData: Omit<Person, 'id' | 'generation'>) => {
    if (editingPersonId) {
      updatePerson(editingPersonId, personData)
    } else {
      const newId = addPerson(personData)
      selectPerson(newId)

      // Auto-create the relationship if we opened via context
      if (addPersonContext) {
        const { relatedPersonId, relationType } = addPersonContext
        if (relationType === 'child') {
          addRelationship({ type: 'parentChild', person1Id: relatedPersonId, person2Id: newId, parentChildType: 'biological' })
          // Also link to any spouse of the parent — both partners become parents automatically
          if (doc) {
            Object.values(doc.relationships)
              .filter(r => r.type === 'spouse' && (r.person1Id === relatedPersonId || r.person2Id === relatedPersonId))
              .forEach(r => {
                const spouseId = r.person1Id === relatedPersonId ? r.person2Id : r.person1Id
                addRelationship({ type: 'parentChild', person1Id: spouseId, person2Id: newId, parentChildType: 'biological' })
              })
          }
        } else if (relationType === 'parent') {
          addRelationship({ type: 'parentChild', person1Id: newId, person2Id: relatedPersonId, parentChildType: 'biological' })
        } else if (relationType === 'spouse') {
          addRelationship({ type: 'spouse', person1Id: relatedPersonId, person2Id: newId })
        }
      }
    }

    setAddPersonContext(null)
    closeDialog()
  }

  const handleCancel = () => {
    setAddPersonContext(null)
    closeDialog()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {editingPersonId ? 'Edit Person' : 'Add Person'}
            </h2>
            {contextLabel && (
              <p className="text-xs text-blue-600 mt-0.5">✦ {contextLabel} — relationship will be created automatically</p>
            )}
          </div>
          <button onClick={handleCancel} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>
        <div className="px-6 py-4 overflow-y-auto flex-1">
          <PersonForm
            initialValues={editingPerson || smartDefaults || undefined}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            submitLabel={editingPersonId ? 'Save Changes' : contextLabel ? 'Add & Connect' : 'Add Person'}
            existingPersons={doc ? Object.values(doc.persons) : []}
          />
        </div>
      </div>
    </div>
  )
}
