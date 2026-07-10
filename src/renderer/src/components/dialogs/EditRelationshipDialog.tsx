import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useUIStore } from '../../store/ui-store'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import type { ParentChildType } from '@shared/types/relationship'

interface FormValues {
  type: 'parentChild' | 'spouse'
  // parentChild
  parentChildType: ParentChildType
  // spouse
  marriageYear: string
  marriageMonth: string
  marriageDay: string
  marriagePlace: string
  divorced: boolean
  divorceYear: string
  divorceMonth: string
  divorceDay: string
  notes: string
}

export function EditRelationshipDialog() {
  const { activeDialog, editingRelationshipId, closeDialog } = useUIStore()
  const { document: doc, updateRelationship, deleteRelationship } = useFamilyTreeStore()

  const rel = editingRelationshipId && doc ? doc.relationships[editingRelationshipId] : null
  const person1 = rel && doc ? doc.persons[rel.person1Id] : null
  const person2 = rel && doc ? doc.persons[rel.person2Id] : null

  const { register, handleSubmit, watch, reset } = useForm<FormValues>()

  useEffect(() => {
    if (!rel) return
    reset({
      type: rel.type,
      parentChildType: rel.parentChildType ?? 'biological',
      marriageYear: rel.marriageDate?.year ? String(rel.marriageDate.year) : '',
      marriageMonth: rel.marriageDate?.month ? String(rel.marriageDate.month) : '',
      marriageDay: rel.marriageDate?.day ? String(rel.marriageDate.day) : '',
      marriagePlace: rel.marriagePlace ?? '',
      divorced: rel.divorced ?? false,
      divorceYear: rel.divorceDate?.year ? String(rel.divorceDate.year) : '',
      divorceMonth: rel.divorceDate?.month ? String(rel.divorceDate.month) : '',
      divorceDay: rel.divorceDate?.day ? String(rel.divorceDate.day) : '',
      notes: rel.notes ?? ''
    })
  }, [rel, reset])

  if (activeDialog !== 'editRelationship' || !rel || !person1 || !person2) return null

  const relType = watch('type', rel.type)
  const isDivorced = watch('divorced', rel.divorced ?? false)

  const toInt = (s: string) => { const n = parseInt(s); return isNaN(n) ? undefined : n }

  const onSubmit = (values: FormValues) => {
    updateRelationship(rel.id, {
      type: values.type,
      parentChildType: values.type === 'parentChild' ? values.parentChildType : undefined,
      marriageDate: values.type === 'spouse' && (values.marriageYear || values.marriageMonth || values.marriageDay)
        ? { year: toInt(values.marriageYear), month: toInt(values.marriageMonth), day: toInt(values.marriageDay) }
        : undefined,
      marriagePlace: values.type === 'spouse' && values.marriagePlace ? values.marriagePlace : undefined,
      divorced: values.type === 'spouse' ? values.divorced : undefined,
      divorceDate: values.type === 'spouse' && values.divorced && (values.divorceYear || values.divorceMonth)
        ? { year: toInt(values.divorceYear), month: toInt(values.divorceMonth), day: toInt(values.divorceDay) }
        : undefined,
      notes: values.notes || undefined
    })
    closeDialog()
  }

  const nameOf = (p: typeof person1) =>
    [p?.firstName, p?.middleName, p?.lastName].filter(Boolean).join(' ')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Edit Relationship</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {nameOf(person1)} ↔ {nameOf(person2)}
            </p>
          </div>
          <button onClick={closeDialog} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Relationship type */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Relationship Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'parentChild', label: '👨‍👧 Parent → Child', sub: `${nameOf(person1)} is the parent` },
                { value: 'spouse', label: '💍 Spouse / Partner', sub: 'Married or partnered' }
              ].map(({ value, label, sub }) => (
                <label
                  key={value}
                  className={`flex flex-col gap-0.5 p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                    relType === value ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input type="radio" value={value} {...register('type')} className="sr-only" />
                  <span className="text-sm font-medium text-gray-800">{label}</span>
                  <span className="text-xs text-gray-400">{sub}</span>
                </label>
              ))}
            </div>
          </div>

          {/* parentChild details */}
          {relType === 'parentChild' && (
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Relationship Nature
              </label>
              <select {...register('parentChildType')} className="input text-sm w-full">
                <option value="biological">Biological</option>
                <option value="adoptive">Adoptive</option>
                <option value="step">Step</option>
                <option value="foster">Foster</option>
                <option value="legal">Legal / Guardianship</option>
              </select>
            </div>
          )}

          {/* spouse details */}
          {relType === 'spouse' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Marriage
                </label>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {[
                    { name: 'marriageDay' as const, placeholder: 'DD', label: 'Day' },
                    { name: 'marriageMonth' as const, placeholder: 'MM', label: 'Month' },
                    { name: 'marriageYear' as const, placeholder: 'YYYY', label: 'Year' }
                  ].map(({ name, placeholder, label }) => (
                    <div key={name}>
                      <label className="block text-xs text-gray-400 mb-1">{label}</label>
                      <input {...register(name)} type="number" placeholder={placeholder} className="input text-sm w-full" />
                    </div>
                  ))}
                </div>
                <input {...register('marriagePlace')} placeholder="Marriage Place" className="input text-sm w-full" />
              </div>

              {/* Divorced */}
              <div>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" {...register('divorced')} className="w-4 h-4 rounded text-blue-600" />
                  <span className="text-sm text-gray-700 font-medium">Ended in divorce / separation</span>
                </label>
                {isDivorced && (
                  <div className="mt-2 grid grid-cols-3 gap-2 pl-6">
                    {[
                      { name: 'divorceDay' as const, placeholder: 'DD', label: 'Divorce Day' },
                      { name: 'divorceMonth' as const, placeholder: 'MM', label: 'Month' },
                      { name: 'divorceYear' as const, placeholder: 'YYYY', label: 'Year' }
                    ].map(({ name, placeholder, label }) => (
                      <div key={name}>
                        <label className="block text-xs text-gray-400 mb-1">{label}</label>
                        <input {...register(name)} type="number" placeholder={placeholder} className="input text-sm w-full" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Notes</label>
            <textarea {...register('notes')} rows={2} className="input text-sm w-full resize-none" placeholder="Any notes about this relationship…" />
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
          <button
            type="button"
            className="flex items-center gap-1.5 text-sm text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors"
            onClick={() => { deleteRelationship(rel.id); closeDialog() }}
          >
            ✂️ Delete relationship
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={closeDialog} className="btn-secondary">Cancel</button>
            <button type="submit" form="edit-rel-form" onClick={handleSubmit(onSubmit)} className="btn-primary">
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
