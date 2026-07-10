import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'
import { RelationshipForm } from '../forms/RelationshipForm'

export function AddRelationshipDialog() {
  const { activeDialog, closeDialog } = useUIStore()
  const { addRelationship, selectedPersonId } = useFamilyTreeStore()

  if (activeDialog !== 'addRelationship') return null

  const handleSubmit = (values: {
    type: 'parentChild' | 'spouse'
    person1Id: string
    person2Id: string
    parentChildType?: string
    marriageYear?: string
    marriagePlace?: string
    divorced?: boolean
    divorceYear?: string
    notes?: string
  }) => {
    const parseYear = (s?: string) => {
      const n = parseInt(s ?? '')
      return isNaN(n) ? undefined : n
    }

    addRelationship({
      type: values.type,
      person1Id: values.person1Id,
      person2Id: values.person2Id,
      parentChildType: values.type === 'parentChild'
        ? (values.parentChildType as 'biological' | 'adoptive' | 'step' | 'foster' | 'legal') ?? 'biological'
        : undefined,
      marriageDate: values.type === 'spouse' && values.marriageYear
        ? { year: parseYear(values.marriageYear) }
        : undefined,
      marriagePlace: values.type === 'spouse' ? values.marriagePlace : undefined,
      divorced: values.type === 'spouse' ? values.divorced : undefined,
      divorceDate: values.type === 'spouse' && values.divorceYear
        ? { year: parseYear(values.divorceYear) }
        : undefined,
      notes: values.notes
    })
    closeDialog()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Add Relationship</h2>
          <button onClick={closeDialog} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>
        <div className="px-6 py-4">
          <RelationshipForm
            defaultPerson1Id={selectedPersonId ?? undefined}
            onSubmit={handleSubmit}
            onCancel={closeDialog}
          />
        </div>
      </div>
    </div>
  )
}
