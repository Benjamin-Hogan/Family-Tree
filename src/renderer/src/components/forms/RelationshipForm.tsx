import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useFamilyTreeStore } from '../../store/family-tree-store'

const schema = z.object({
  type: z.enum(['parentChild', 'spouse']),
  person1Id: z.string().min(1, 'Required'),
  person2Id: z.string().min(1, 'Required'),
  // parentChild specific
  parentChildType: z.enum(['biological', 'adoptive', 'step', 'foster', 'legal']).optional(),
  // spouse specific
  marriageYear: z.string().optional(),
  marriagePlace: z.string().optional(),
  divorced: z.boolean().optional(),
  divorceYear: z.string().optional(),
  notes: z.string().optional()
}).refine((d) => d.person1Id !== d.person2Id, {
  message: 'Cannot create a relationship between the same person',
  path: ['person2Id']
})

type FormValues = z.infer<typeof schema>

interface RelationshipFormProps {
  defaultPerson1Id?: string
  onSubmit: (data: FormValues) => void
  onCancel: () => void
}

export function RelationshipForm({ defaultPerson1Id, onSubmit, onCancel }: RelationshipFormProps) {
  const { document: doc } = useFamilyTreeStore()
  const persons = doc ? Object.values(doc.persons) : []
  const sortedPersons = [...persons].sort((a, b) =>
    `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`)
  )

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: 'parentChild',
      person1Id: defaultPerson1Id ?? '',
      person2Id: '',
      parentChildType: 'biological',
      divorced: false
    }
  })

  const relType = watch('type')
  const divorced = watch('divorced')

  const onFormSubmit = (values: FormValues) => {
    onSubmit(values)
  }

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
      {/* Relationship Type */}
      <div>
        <label className="block text-xs text-gray-500 mb-1 font-semibold uppercase tracking-wide">Relationship Type</label>
        <select {...register('type')} className="input w-full text-sm">
          <option value="parentChild">Parent → Child</option>
          <option value="spouse">Spouse / Partner</option>
        </select>
      </div>

      {/* Person selectors */}
      <div className="space-y-3">
        <div>
          <label className="block text-xs text-gray-500 mb-1">
            {relType === 'parentChild' ? 'Parent' : 'Person 1'}
          </label>
          <select {...register('person1Id')} className={`input w-full text-sm ${errors.person1Id ? 'border-red-400' : ''}`}>
            <option value="">Select person…</option>
            {sortedPersons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.lastName}, {p.firstName} {p.birthDate?.year ? `(b. ${p.birthDate.year})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">
            {relType === 'parentChild' ? 'Child' : 'Person 2'}
          </label>
          <select {...register('person2Id')} className={`input w-full text-sm ${errors.person2Id ? 'border-red-400' : ''}`}>
            <option value="">Select person…</option>
            {sortedPersons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.lastName}, {p.firstName} {p.birthDate?.year ? `(b. ${p.birthDate.year})` : ''}
              </option>
            ))}
          </select>
          {errors.person2Id && <p className="text-xs text-red-500 mt-1">{errors.person2Id.message}</p>}
        </div>
      </div>

      {/* parentChild specific */}
      {relType === 'parentChild' && (
        <div>
          <label className="block text-xs text-gray-500 mb-1">Relationship Kind</label>
          <select {...register('parentChildType')} className="input w-full text-sm">
            <option value="biological">Biological</option>
            <option value="adoptive">Adoptive</option>
            <option value="step">Step</option>
            <option value="foster">Foster</option>
            <option value="legal">Legal</option>
          </select>
        </div>
      )}

      {/* Spouse specific */}
      {relType === 'spouse' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input {...register('marriageYear')} placeholder="Marriage Year" type="number" className="input text-sm" />
            <input {...register('marriagePlace')} placeholder="Marriage Place" className="input text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" {...register('divorced')} className="rounded" />
            Divorced / Separated
          </label>
          {divorced && (
            <input {...register('divorceYear')} placeholder="Divorce Year" type="number" className="input text-sm" />
          )}
        </div>
      )}

      {/* Notes */}
      <div>
        <label className="block text-xs text-gray-500 mb-1">Notes</label>
        <input {...register('notes')} placeholder="Any notes about this relationship…" className="input text-sm w-full" />
      </div>

      {/* Actions */}
      <div className="flex gap-3 justify-end pt-2 border-t border-gray-100">
        <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
        <button type="submit" className="btn-primary">Add Relationship</button>
      </div>
    </form>
  )
}
